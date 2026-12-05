import { describe, expect, it, vi } from 'vitest';
import { BUILT_IN_PRESETS } from './presets';
import { presetScript, PresetExportError, saveScript } from './presets-export';
import { configFixture, createHass, createS7Hass } from './test/fixtures';
import { toYaml } from './yaml';

const preset = (id: string) => BUILT_IN_PRESETS.find((item) => item.id === id)!;

describe('preset scripts', () => {
  it.each(['smartplan', 'vacuum_and_mop', 'vacuum_only', 'vacuum_then_mop'])('exports the %s preset', (id) => {
    const script = presetScript(createHass(), configFixture, preset(id));
    expect(script.id).toBe(`rvmc_roborock_${id}`);
    const aliases = (script.config.sequence as Array<{ alias?: string }>).map((step) => step.alias);
    expect(aliases[0]).toBe('Select the floor map');
    expect(aliases.at(-1)).toMatch(/^(Start cleaning|Run the saved Roborock routine)$/);
    expect(() => toYaml(script.config)).not.toThrow();
  });

  it('exports Mop only when it is enabled', () => {
    expect(() => presetScript(createHass(), configFixture, preset('mop_only'))).toThrow(PresetExportError);
    const script = presetScript(createHass(), { ...configFixture, enable_mop_only: true }, preset('mop_only'));
    const steps = JSON.stringify(script.config.sequence);
    expect(steps).toContain('"option":"mop"');
    expect(steps).not.toContain('set_fan_speed');
  });

  it('mirrors the card: map first, settings, cleaning count, then whole floor or areas', () => {
    const script = presetScript(createHass(), configFixture, { id: 'evening', name: 'Evening', strategy: 'custom', cleaning_type: 'vacuum', fan_speed: 'quiet', cleaning_count: 2 });
    const aliases = (script.config.sequence as Array<{ alias?: string }>).map((step) => step.alias);
    expect(aliases).toEqual(['Select the floor map', 'Cleaning mode', 'Suction', 'Cleaning count', 'Start cleaning']);
    expect(JSON.stringify(script.config.sequence)).toContain('"params":{"repeat":2}');
    expect(script.config.fields).toMatchObject({ floor: { default: configFixture.floors[0].id }, areas: { selector: { area: { multiple: true } } } });
  });

  it('uses the per-segment repeat on models without a cleaning-count setting', () => {
    const script = presetScript(createS7Hass(), configFixture, { id: 'twice', name: 'Twice', strategy: 'custom', cleaning_type: 'vacuum', fan_speed: 'balanced', cleaning_count: 2 });
    const steps = JSON.stringify(script.config.sequence);
    expect(steps).not.toContain('set_clean_repeat_times');
    expect(steps).toContain('app_segment_clean');
  });

  it('picks the water flow name the entity lists when the script runs (#27)', () => {
    const hass = createHass();
    hass.states['select.mop_intensity'].attributes.options = ['off', 'slight', 'pure_water_flow_small', 'gentle', 'pure_water_flow_middle', 'moderate', 'pure_water_super_begin', 'pure_water_flow_end'];
    const water = (mop_intensity: string) => {
      const script = presetScript(hass, configFixture, { ...preset('vacuum_and_mop'), mop_intensity });
      return (script.config.sequence as Array<{ alias?: string; data?: { option?: string } }>).find((step) => step.alias === 'Water flow')?.data?.option;
    };
    expect(water('medium')).toBe("{{ 'pure_water_flow_middle' if 'pure_water_flow_middle' in (state_attr('select.mop_intensity', 'options') or []) else 'medium' }}");
    expect(water('moderate')).toBe('moderate');
    expect(() => toYaml(presetScript(hass, configFixture, preset('vacuum_and_mop')).config)).not.toThrow();
  });

  it('refuses presets the robot cannot run', () => {
    expect(() => presetScript(createS7Hass(), configFixture, preset('smartplan'))).toThrow('SmartPlan');
  });

  it('saves through the script config API for administrators only', async () => {
    const hass = createHass();
    hass.user = { is_admin: true };
    hass.callApi = vi.fn(async () => ({ result: 'ok' })) as never;
    const script = presetScript(hass, configFixture, preset('vacuum_only'));
    await expect(saveScript(hass, script)).resolves.toBe('script.rvmc_roborock_vacuum_only');
    expect(hass.callApi).toHaveBeenCalledWith('POST', 'config/script/config/rvmc_roborock_vacuum_only', script.config);
    hass.user = { is_admin: false };
    await expect(saveScript(hass, script)).rejects.toBeInstanceOf(PresetExportError);
  });
});
