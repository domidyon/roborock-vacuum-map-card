/**
 * Water flow (mop intensity) options, across the names Home Assistant has used for them.
 *
 * Water-slider models (Qrevo Curv, Qrevo Edge, Saros...) take a slider position from 1 to 30.
 * python-roborock names the app's ranges of that slider. HA 2026.12.0 shows its raw names for
 * four of them (`pure_water_flow_small`...); other versions show `low`/`medium`/`high`/`extreme`.
 * Older models (S7) use mild/standard/intense.
 */

/** Raw python-roborock names and the names other HA versions use for the same slider range. */
export const WATER_ALIASES: Record<string, string> = {
  pure_water_flow_small: 'low',
  pure_water_flow_middle: 'medium',
  pure_water_super_begin: 'high',
  pure_water_flow_end: 'extreme',
};

const REVERSE_ALIASES: Record<string, string> = Object.fromEntries(
  Object.entries(WATER_ALIASES).map(([raw, name]) => [name, raw]),
);

/** Water flow options from least to most water. */
export const WATER_FLOW_ORDER = [
  'mild', 'standard', 'intense',
  'slight', 'low', 'pure_water_flow_small', 'gentle', 'medium', 'pure_water_flow_middle',
  'moderate', 'high', 'pure_water_super_begin', 'extreme', 'pure_water_flow_end',
];

/** The name a value has outside HA 2026.12.0, for labels and comparisons. */
export function waterName(value: string): string {
  return WATER_ALIASES[value] ?? value;
}

/**
 * The option of `options` that means `wanted`: itself, or its other name. A preset saved
 * as `medium` still works where HA lists `pure_water_flow_middle`, and the other way round.
 */
export function matchWaterOption(wanted: string | undefined, options: readonly string[]): string | undefined {
  if (wanted === undefined) return undefined;
  if (options.includes(wanted)) return wanted;
  const other = WATER_ALIASES[wanted] ?? REVERSE_ALIASES[wanted];
  return other && options.includes(other) ? other : undefined;
}

// The app's slider positions. Newer python-roborock (Oct 2026, #975) maps seven ranges,
// including `gentle`; before that it had six, with `moderate` at 25 and `high` at 28.
const SEVEN_STEP_LEVEL: Record<string, number> = { slight: 1, low: 5, gentle: 10, medium: 15, moderate: 20, high: 25, extreme: 30 };
const SIX_STEP_LEVEL: Record<string, number> = { slight: 1, low: 5, medium: 15, moderate: 25, high: 28, extreme: 30 };

/** The number the Roborock app shows for a water-slider option, if it is one. */
export function waterLevel(value: string, options: readonly string[]): number | undefined {
  const levels = options.includes('gentle') ? SEVEN_STEP_LEVEL : SIX_STEP_LEVEL;
  return levels[waterName(value)];
}

/** The water flow options of `options`, in slider order; others (`off`, `custom`...) are left out. */
export function waterOptions(options: readonly string[]): string[] {
  return WATER_FLOW_ORDER.filter((option) => options.includes(option));
}
