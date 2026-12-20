import type { HomeAssistant, RoborockVacuumMapCardConfig } from './types';
import { WATER_FLOW_ORDER, waterName } from './water';

/**
 * Cleaning schedules through the Scheduler integration (`scheduler` custom component).
 * The card does not run anything itself at the scheduled time: each schedule calls a
 * Home Assistant script, so it runs whether or not a dashboard is open.
 */

/** A kind of job the card can schedule: a script, optional fixed data, and which of the script's fields to ask for. */
export interface ScheduleActionConfig {
  name: string;
  script: string;
  icon?: string;
  data?: Record<string, unknown>;
  fields?: string[];
  /** Icons for select options, by field and value. */
  option_icons?: Record<string, Record<string, string>>;
  /** Which values of a select field to offer, by field, in the app's order. */
  options?: Record<string, string[]>;
}

export interface ScriptField {
  name?: string;
  description?: string;
  required?: boolean;
  default?: unknown;
  selector?: Record<string, Record<string, unknown> | null | undefined>;
}

export interface SchedulerAction {
  service: string;
  entity_id?: string | null;
  service_data?: Record<string, unknown>;
}

export interface SchedulerTimeslot {
  start: string;
  stop?: string | null;
  actions: SchedulerAction[];
  [key: string]: unknown;
}

export interface SchedulerItem {
  schedule_id: string;
  entity_id: string;
  weekdays: string[];
  timeslots: SchedulerTimeslot[];
  repeat_type?: string;
  start_date?: string | null;
  end_date?: string | null;
  name?: string | null;
  enabled?: boolean;
  timestamps?: string[];
  next_entries?: number[];
  [key: string]: unknown;
}

export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export function hasScheduler(hass: HomeAssistant): boolean {
  return Boolean(hass.services?.scheduler?.add && hass.callWS);
}

/**
 * The jobs offered in the schedule editor: `schedule_actions` from the config, or else the
 * preset scripts the card's editor created (`script.rvmc_<vacuum>_<preset>`) that exist.
 */
export function scheduleActions(config: RoborockVacuumMapCardConfig, hass: HomeAssistant): ScheduleActionConfig[] {
  const configured = config.schedule_actions;
  if (Array.isArray(configured) && configured.length > 0) {
    return configured.filter((action): action is ScheduleActionConfig =>
      Boolean(action && typeof action === 'object' && typeof action.name === 'string' && typeof action.script === 'string' && action.script.startsWith('script.')),
    );
  }
  const vacuum = config.entity.split('.')[1];
  return (config.presets ?? [])
    .map((preset) => ({ name: preset.name, script: `script.rvmc_${vacuum}_${preset.id}` }))
    .filter((action) => Boolean(hass.states[action.script]));
}

/** The script's fields the editor asks for: fixed data and fields outside `fields` are left out. */
export function scriptFields(hass: HomeAssistant, action: ScheduleActionConfig): Array<[string, ScriptField]> {
  const objectId = action.script.split('.')[1];
  const fields = (hass.services?.script?.[objectId]?.fields ?? {}) as Record<string, ScriptField>;
  return Object.entries(fields).filter(([key]) => !(action.data && key in action.data) && (!action.fields || action.fields.includes(key)));
}

function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b) || String(a) === String(b);
}

/** The configured job a scheduler action runs, if its script and fixed data match. */
export function actionFor(action: SchedulerAction | undefined, actions: ScheduleActionConfig[]): ScheduleActionConfig | undefined {
  if (!action) return undefined;
  const data = action.service_data ?? {};
  const matches = actions.filter((candidate) => candidate.script === action.service);
  return (
    matches.find((candidate) => Object.entries(candidate.data ?? {}).every(([key, value]) => sameValue(data[key], value)) && candidate.data) ??
    matches.find((candidate) => !candidate.data || Object.keys(candidate.data).length === 0) ??
    matches[0]
  );
}

/** Schedules that run one of this card's jobs. */
export function cardSchedules(items: SchedulerItem[], actions: ScheduleActionConfig[]): SchedulerItem[] {
  const scripts = new Set(actions.map((action) => action.script));
  return items.filter((item) => item.timeslots.some((slot) => slot.actions.some((action) => scripts.has(action.service))));
}

/** One time and one action: anything more stays with the Scheduler card. */
export function isSimpleSchedule(item: SchedulerItem): boolean {
  return item.timeslots.length === 1 && item.timeslots[0].actions.length === 1 && !item.timeslots[0].stop;
}

export function weekdaySet(weekdays: string[]): Set<Weekday> {
  const days = new Set<Weekday>();
  for (const day of weekdays) {
    if (day === 'daily') WEEKDAYS.forEach((value) => days.add(value));
    else if (day === 'workday') WEEKDAYS.slice(0, 5).forEach((value) => days.add(value));
    else if (day === 'weekend') ['sat', 'sun'].forEach((value) => days.add(value as Weekday));
    else if ((WEEKDAYS as readonly string[]).includes(day)) days.add(day as Weekday);
  }
  return days;
}

export function weekdayList(days: Set<Weekday>): string[] {
  return days.size === WEEKDAYS.length ? ['daily'] : WEEKDAYS.filter((day) => days.has(day));
}

export interface ScheduleDraft {
  action: number;
  time: string;
  /** Unset while the days of an existing schedule are untouched, so `workday` stays `workday`. */
  days?: Set<Weekday>;
  values: Record<string, unknown>;
}

/** Field values to start the editor with: the schedule's own data, then each field's default. */
export function initialValues(fields: Array<[string, ScriptField]>, data: Record<string, unknown> = {}): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const [key, field] of fields) {
    if (key in data) values[key] = data[key];
    else if (field.default !== undefined) values[key] = field.default;
  }
  return values;
}

/** Clock display is independent of the canonical HH:mm value sent to Scheduler. */
export type ScheduleTimeFormat = '24h' | '12h';
export const validScheduleTime = (time: string): boolean => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);
export const padTime = (value: number): string => String(value).padStart(2, '0');
export function formatScheduleTime(time: string, format: ScheduleTimeFormat = '24h'): string {
  const value = time.slice(0, 5);
  if (format === '24h' || !validScheduleTime(value)) return value;
  const hour = Number(value.slice(0, 2));
  return `${padTime(hour % 12 || 12)}:${value.slice(3)} ${hour < 12 ? 'AM' : 'PM'}`;
}

export function scheduleDays(existing?: SchedulerItem): Set<Weekday> {
  return existing?.repeat_type === 'single' ? new Set() : weekdaySet(existing?.weekdays ?? []);
}

/** Next occurrence in HA's local calendar, independent of the browser timezone. */
export function nextScheduleDate(time: string, now = new Date(), timeZone?: string): string {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).map((part) => [part.type, part.value]));
  const date = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)));
  if (time <= `${parts.hour}:${parts.minute}`) date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

/** Service data for `scheduler.add` or, with `existing`, `scheduler.edit`. Unknown keys of the existing schedule are kept. */
export function schedulePayload(draft: ScheduleDraft, action: ScheduleActionConfig, existing?: SchedulerItem, now = new Date(), timeZone?: string): Record<string, unknown> {
  const slot = existing?.timeslots[0];
  const previous = slot?.actions[0]?.service === action.script ? slot.actions[0].service_data ?? {} : {};
  const values = Object.fromEntries(Object.entries(draft.values).filter(([, value]) => value !== undefined && value !== ''));
  // Keep what the editor doesn't show (conditions, an end time), but not the empty or null
  // values the scheduler reports: its services reject `stop: null` and `conditions: []`.
  const slotRest = Object.fromEntries(Object.entries(slot ?? {}).filter(([key, value]) => !['start', 'actions'].includes(key) && value !== null && value !== undefined));
  if (!Array.isArray(slotRest.conditions) || slotRest.conditions.length === 0) {
    delete slotRest.conditions;
    delete slotRest.condition_type;
    delete slotRest.track_conditions;
  }
  const days = draft.days ?? scheduleDays(existing);
  const once = days.size === 0;
  const nextDate = once ? nextScheduleDate(draft.time, now, timeZone) : null;
  const previousDate = existing?.repeat_type === 'single' ? existing.start_date : null;
  const payload: Record<string, unknown> = {
    weekdays: once ? ['daily'] : draft.days ? weekdayList(days) : existing?.weekdays ?? weekdayList(days),
    timeslots: [{ ...slotRest, start: `${draft.time}:00`, actions: [{ service: action.script, service_data: { ...previous, ...action.data, ...values } }] }],
    // Keep `pause` (and any other recurring type) when a recurring schedule stays recurring.
    repeat_type: once ? 'single' : existing?.repeat_type && existing.repeat_type !== 'single' ? existing.repeat_type : 'repeat',
  };
  if (once) {
    payload.start_date = previousDate && nextDate && previousDate > nextDate ? previousDate : nextDate;
    payload.end_date = null;
  } else if (existing?.repeat_type === 'single') {
    payload.start_date = null;
    payload.end_date = null;
  }
  if (existing) payload.entity_id = existing.entity_id;
  if (existing?.name) payload.name = existing.name;
  return payload;
}

/** Options of a select selector as `{value, label}`. */
export function selectOptions(field: ScriptField): Array<{ value: string; label: string }> {
  const options = (field.selector?.select?.options ?? []) as Array<string | { value: string; label?: string }>;
  return options.map((option) => (typeof option === 'string' ? { value: option, label: option } : { value: String(option.value), label: option.label ?? String(option.value) }));
}

export function selectorType(field: ScriptField): string {
  return Object.keys(field.selector ?? {})[0] ?? 'text';
}

const OFF_VALUES = ['skip', 'off', 'no', 'false', 'none', 'exclude'];

/** A two-option select such as `skip`/`clean`: shown as a room chip that is on or off. */
export function roomToggle(field: ScriptField): { on: string; off: string } | undefined {
  if (selectorType(field) !== 'select') return undefined;
  const options = selectOptions(field);
  if (options.length !== 2) return undefined;
  const off = options.find((option) => OFF_VALUES.includes(option.value.toLowerCase()));
  const on = options.find((option) => option !== off);
  return off && on ? { on: on.value, off: off.value } : undefined;
}

/** A select of water flow levels (see water.ts) is shown as a slider. */
export function isWaterFlow(field: ScriptField): boolean {
  const values = selectOptions(field).map((option) => option.value);
  return values.length > 2 && values.every((value) => WATER_FLOW_ORDER.includes(value)) && values.some((value) => waterName(value) === 'medium');
}

/** Short text of what a schedule cleans: the rooms that are on, then each other choice. */
export function scheduleSummary(fields: Array<[string, ScriptField]>, data: Record<string, unknown> = {}): string[] {
  const rooms: string[] = [];
  const choices: string[] = [];
  for (const [key, field] of fields) {
    const value = data[key];
    if (value === undefined || value === '') continue;
    const toggle = roomToggle(field);
    if (toggle) {
      if (String(value) === toggle.on) rooms.push(field.name ?? key);
      continue;
    }
    if (selectorType(field) === 'select') choices.push(selectOptions(field).find((option) => option.value === String(value))?.label ?? String(value));
  }
  return [...(rooms.length > 0 ? [rooms.join(', ')] : []), ...choices];
}

/** Option values the card draws with its own Roborock-app style icons (components/AppIcon). */
export const APP_ICON_VALUES = ['quiet', 'balanced', 'turbo', 'max', 'max_plus', 'fast', 'standard', 'deep', 'deep_plus', 'smart_mode'];

/** Mop routes that take noticeably longer, highlighted as in the Roborock app. */
export const SLOW_OPTIONS = ['deep', 'deep_plus'];

/** The Roborock app's order for job settings: suction, water flow, cleaning count, route. */
export function appFieldRank(field: ScriptField): number {
  if (selectorType(field) !== 'select') return 5;
  const values = selectOptions(field).map((option) => option.value);
  if (values.some((value) => ['quiet', 'balanced', 'turbo', 'max'].includes(value))) return 0;
  if (isWaterFlow(field)) return 1;
  if (values.length > 0 && values.every((value) => /^\d+$/.test(value))) return 2;
  if (values.some((value) => ['fast', 'deep', 'deep_plus'].includes(value))) return 3;
  return 4;
}
