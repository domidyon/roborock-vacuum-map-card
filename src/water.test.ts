import { describe, expect, it } from 'vitest';
import { optionText } from './i18n';
import { isWaterFlow } from './schedules';
import { matchWaterOption, waterLevel, waterOptions } from './water';

// select.*_mop_intensity on a water-slider robot (Qrevo Edge 2 Pro, Qrevo Curv 2 Flow) in HA 2026.12.0.
const HA_2026_12_0 = ['off', 'slight', 'pure_water_flow_small', 'gentle', 'pure_water_flow_middle', 'moderate', 'pure_water_super_begin', 'pure_water_flow_end'];
// The same robot on versions that use display names (HA core #191300).
const DISPLAY_NAMES = ['off', 'slight', 'low', 'gentle', 'medium', 'moderate', 'high', 'extreme'];
// Before python-roborock #975 there was no gentle and the upper ranges sat higher.
const SIX_STEP = ['off', 'slight', 'low', 'medium', 'moderate', 'high', 'extreme'];

describe('water flow options', () => {
  it('keeps every slider option, in order, under either set of names', () => {
    expect(waterOptions(HA_2026_12_0)).toEqual(HA_2026_12_0.slice(1));
    expect(waterOptions(DISPLAY_NAMES)).toEqual(DISPLAY_NAMES.slice(1));
  });

  it('matches a saved name to the name HA lists now, both ways', () => {
    expect(matchWaterOption('medium', HA_2026_12_0)).toBe('pure_water_flow_middle');
    expect(matchWaterOption('pure_water_super_begin', DISPLAY_NAMES)).toBe('high');
    expect(matchWaterOption('moderate', HA_2026_12_0)).toBe('moderate');
    expect(matchWaterOption('intense', HA_2026_12_0)).toBeUndefined();
    expect(matchWaterOption(undefined, HA_2026_12_0)).toBeUndefined();
  });

  it('numbers the slider as the Roborock app does', () => {
    expect(waterOptions(HA_2026_12_0).map((option) => waterLevel(option, HA_2026_12_0))).toEqual([1, 5, 10, 15, 20, 25, 30]);
    expect(waterOptions(DISPLAY_NAMES).map((option) => waterLevel(option, DISPLAY_NAMES))).toEqual([1, 5, 10, 15, 20, 25, 30]);
    expect(waterOptions(SIX_STEP).map((option) => waterLevel(option, SIX_STEP))).toEqual([1, 5, 15, 25, 28, 30]);
    expect(waterLevel('standard', ['mild', 'standard', 'intense'])).toBeUndefined();
  });

  it('labels raw names like their display names', () => {
    expect(optionText('en', 'pure_water_flow_middle')).toBe('Medium');
    expect(optionText('en', 'pure_water_flow_end')).toBe('Extreme');
    expect(optionText('pl', 'pure_water_super_begin')).toBe('Wysoki');
    expect(optionText('pl', 'gentle')).toBe('Łagodny');
  });

  it('shows a schedule water field with raw names as a slider', () => {
    expect(isWaterFlow({ selector: { select: { options: HA_2026_12_0.slice(1) } } })).toBe(true);
  });
});
