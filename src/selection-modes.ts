import type { FloorConfig, RoborockVacuumMapCardConfig, SelectionMode } from './types';

const ALL_MODES: SelectionMode[] = ['rooms', 'zone'];

type ModeConfig = Pick<RoborockVacuumMapCardConfig, 'default_selection_mode' | 'available_selection_modes'>;

/** Selection modes the card offers, in display order. Unset or empty means both. */
export function availableSelectionModes(config: ModeConfig): SelectionMode[] {
  const wanted = config.available_selection_modes;
  const modes = wanted ? ALL_MODES.filter((mode) => wanted.includes(mode)) : [];
  return modes.length ? modes : ALL_MODES;
}

/** The mode the card opens in: default_selection_mode when it is offered, else the first offered mode. */
export function defaultSelectionMode(config: ModeConfig): SelectionMode {
  const modes = availableSelectionModes(config);
  const wanted = config.default_selection_mode;
  return wanted && modes.includes(wanted) ? wanted : modes[0];
}

/**
 * The mode the card actually uses on a floor. Assisted carry is a room workflow, so its floors
 * always select rooms; otherwise a mode the config no longer offers falls back to the default.
 */
export function effectiveSelectionMode(config: ModeConfig, floor: Pick<FloorConfig, 'assisted_carry'>, current: SelectionMode): SelectionMode {
  if (floor.assisted_carry) return 'rooms';
  return availableSelectionModes(config).includes(current) ? current : defaultSelectionMode(config);
}
