import { t, type TranslationKey } from './i18n';
import type { HomeAssistant, Language, RoborockVacuumMapCardConfig } from './types';

function liveState(hass: HomeAssistant, entityId?: string): string | undefined {
  const state = entityId ? hass.states[entityId]?.state : undefined;
  return !state || ['unknown', 'unavailable'].includes(state) ? undefined : state;
}

export type HealthRow = { label: string; value?: string; problem?: boolean };

/** Binary sensors and error sensors shown as a live status list, worst first. */
export function healthRows(hass: HomeAssistant, entities: NonNullable<RoborockVacuumMapCardConfig['entities']>, language: Language | undefined): HealthRow[] {
  const ok = t(language, 'healthOk');
  const binary = (entityId: string | undefined, label: TranslationKey, problemWhen: 'on' | 'off', problemText: TranslationKey, okText = ok): HealthRow => {
    const state = liveState(hass, entityId);
    if (state !== 'on' && state !== 'off') return { label: t(language, label) };
    const problem = state === problemWhen;
    return { label: t(language, label), value: problem ? t(language, problemText) : okText, problem };
  };
  const errorRow = (entityId: string | undefined, label: TranslationKey): HealthRow => {
    const state = liveState(hass, entityId);
    if (!state) return { label: t(language, label) };
    const fine = ['none', 'ok', 'no_error', '0'].includes(state.toLowerCase());
    const text = state.replaceAll('_', ' ');
    return { label: t(language, label), value: fine ? ok : text.charAt(0).toUpperCase() + text.slice(1), problem: !fine };
  };
  const attached = t(language, 'healthAttached');
  const rows = [
    errorRow(entities.error, 'healthRobotError'),
    errorRow(entities.dock_error, 'healthDockError'),
    binary(entities.mop_attached, 'healthMop', 'off', 'healthDetached', attached),
    binary(entities.water_box_attached, 'healthWaterTank', 'off', 'healthDetached', attached),
    binary(entities.water_shortage, 'healthWaterLevel', 'on', 'healthLow'),
    binary(entities.dock_clean_water_empty, 'healthCleanTank', 'on', 'healthEmpty'),
    binary(entities.dock_dirty_water_full, 'healthDirtyTank', 'on', 'healthFull'),
    binary(entities.dock_clean_fluid_empty, 'healthCleaningFluid', 'on', 'healthEmpty'),
  ].filter((row) => row.value);
  return [...rows.filter((row) => row.problem), ...rows.filter((row) => !row.problem)];
}

/** How many system-health items need attention; shown as a badge on the Robot button. */
export function healthProblemCount(hass: HomeAssistant, config: RoborockVacuumMapCardConfig): number {
  return healthRows(hass, config.entities ?? {}, undefined).filter((row) => row.problem).length;
}

/** Robot-level settings (volume, do not disturb, off-peak charging) and cleaning totals. */
