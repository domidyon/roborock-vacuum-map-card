export type Language = 'en' | 'nl' | 'pl' | 'tr' | 'es' | 'fr' | 'de' | 'eu' | 'it' | 'sv';
export type CleaningStrategy = 'custom' | 'smartplan';
export type CleaningType = 'vacuum' | 'mop' | 'vacuum_and_mop' | 'vacuum_then_mop';
export type MopRouteMode = 'vacuum_and_mop' | 'mop';
export type RepeatStrategy = 'set_clean_repeat_times' | 'app_segment_clean';
export type CleaningCount = 1 | 2;
export type SelectionMode = 'rooms' | 'zone';
export type DockSettingKey =
  | 'mop_wash_frequency'
  | 'wash_mode'
  | 'wash_temperature'
  | 'auto_empty'
  | 'empty_mode'
  | 'auto_dry'
  | 'dry_duration';
export type DockAction = 'empty' | 'wash' | 'dry' | 'drain';
export type AssistedCarryStage =
  | 'idle'
  | 'preparing'
  | 'carry_upstairs'
  | 'cleaning_upstairs'
  | 'carry_downstairs'
  | 'finishing'
  | 'complete'
  | 'error';

export interface HassEntity {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown> & {
    friendly_name?: string;
    entity_picture?: string;
    options?: string[];
    fan_speed_list?: string[];
    fan_speed?: string;
    supported_features?: number;
    unit_of_measurement?: string;
    rooms?: unknown;
    calibration_points?: unknown;
  };
  last_changed?: string;
  last_updated?: string;
}

export interface HassArea {
  area_id: string;
  name: string;
  icon?: string | null;
}

/** Entry of the frontend's `hass.entities` (entity registry display data). */
export interface HassEntityRegistryDisplayEntry {
  entity_id: string;
  name?: string;
  device_id?: string;
  area_id?: string;
  platform?: string;
  translation_key?: string;
  entity_category?: 'config' | 'diagnostic';
  hidden?: boolean;
}

/** Entry of the frontend's `hass.devices` (device registry). */
export interface HassDevice {
  id: string;
  name?: string | null;
  name_by_user?: string | null;
  model?: string | null;
  model_id?: string | null;
  manufacturer?: string | null;
  sw_version?: string | null;
  via_device_id?: string | null;
  area_id?: string | null;
  identifiers?: Array<[string, string]>;
  config_entries?: string[];
}

export interface HomeAssistant {
  states: Record<string, HassEntity>;
  areas?: Record<string, HassArea>;
  entities?: Record<string, HassEntityRegistryDisplayEntry>;
  devices?: Record<string, HassDevice>;
  config?: { version: string; time_zone?: string };
  user?: { is_admin: boolean };
  callWS?: <T>(message: Record<string, unknown>) => Promise<T>;
  /** Registered services, with script fields. */
  services?: Record<string, Record<string, { name?: string; description?: string; fields?: Record<string, unknown> }>>;
  callApi?: <T>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, parameters?: Record<string, unknown>) => Promise<T>;
  connected?: boolean;
  locale?: { language?: string };
  callService: (
    domain: string,
    service: string,
    serviceData?: Record<string, unknown>,
    target?: Record<string, unknown>,
  ) => Promise<unknown>;
  hassUrl: (path: string) => string;
}

export interface RoborockEntityConfig {
  map_select?: string;
  cleaning_mode?: string;
  vacuum_then_mop_script?: string;
  mop_mode?: string;
  mop_intensity?: string;
  dock_mop_drying?: string;
  dock_mop_drying_remaining_time?: string;
  dock_child_lock?: string;
  dock_mop_wash_frequency?: string;
  dock_wash_mode?: string;
  dock_wash_temperature?: string;
  dock_auto_empty?: string;
  dock_empty_mode?: string;
  dock_auto_dry?: string;
  dock_dry_duration?: string;
  assisted_carry_stage?: string;
  assisted_carry_job?: string;
  assisted_carry_prepare_script?: string;
  assisted_carry_start_script?: string;
  assisted_carry_finish_script?: string;
  water_shortage?: string;
  mop_attached?: string;
  water_box_attached?: string;
  do_not_disturb?: string;
  do_not_disturb_start?: string;
  do_not_disturb_end?: string;
  robot_volume?: string;
  off_peak_charging?: string;
  off_peak_start?: string;
  off_peak_end?: string;
  total_cleaning_time?: string;
  total_cleaning_area?: string;
  total_cleaning_count?: string;
  last_clean_start?: string;
  battery?: string;
  current_room?: string;
  cleaning_area?: string;
  cleaning_time?: string;
  cleaning_progress?: string;
  status?: string;
  error?: string;
  last_clean_end?: string;
  dock_clean_water_empty?: string;
  dock_dirty_water_full?: string;
  dock_error?: string;
  dock_clean_fluid_empty?: string;
  /** Ignored: Home Assistant's detergent sensor belongs to washing machines. Kept so old configs load. */
  dock_detergent_empty?: string;
}

export type ConsumableKind = 'main_brush' | 'side_brush' | 'filter' | 'sensors' | 'strainer' | 'mop' | 'roller' | 'cleaning_brush';

export interface ConsumableConfig {
  kind: ConsumableKind;
  /** Remaining-time (h/min/s/d) or remaining-life (%) sensor. */
  sensor: string;
  /** Home Assistant's reset button; disabled by default in HA. */
  reset_button?: string;
}

export interface RoomConfig {
  segment_id: number;
  area_id?: string;
  name: string;
  icon?: string;
  include_in_floor_clean?: boolean;
  /** Not drawn on the card (for example a segment without an area). */
  hidden?: boolean;
  [key: string]: unknown;
}

export interface FloorConfig {
  id: string;
  name: string;
  map_entity: string;
  map_select_option?: string;
  vacuum_then_mop_routine?: string;
  rooms: RoomConfig[];
  assisted_carry?: boolean;
  [key: string]: unknown;
}

export interface AssistedCarryJob {
  segment_ids: number[];
  floor_id?: string;
  map_select_option?: string;
  area_ids?: string[];
  whole_floor?: boolean;
  vacuum_then_mop_routine?: string;
  strategy: CleaningStrategy;
  cleaning_type: CleaningType;
  fan_speed?: string;
  mop_mode?: string;
  mop_intensity?: string;
  cleaning_count: CleaningCount;
}

export interface PresetConfig {
  id: string;
  name: string;
  icon?: string;
  strategy: CleaningStrategy;
  cleaning_type?: CleaningType;
  fan_speed?: string;
  mop_mode?: string;
  mop_intensity?: string;
  cleaning_count?: CleaningCount;
  [key: string]: unknown;
}

export interface RoborockVacuumMapCardConfig {
  type?: 'custom:roborock-vacuum-map-card' | 'custom:roborock-vacuum-map-card-beta';
  entity: string;
  name?: string;
  language?: Language;
  /** Display format for cleaning schedules; scheduler data remains 24-hour. */
  time_format?: '24h' | '12h';
  entities?: RoborockEntityConfig;
  floors: FloorConfig[];
  presets?: PresetConfig[];
  default_preset?: string;
  vacuum_mode_fallback?: 'set_clean_motor_mode';
  enable_mop_only?: boolean;
  /** Make the map image's own background transparent, so the map sits on the card. */
  map_transparent?: boolean;
  /** Zoom the map onto the house (the map image is mostly empty margin). */
  map_fit?: boolean;
  /** Selection mode the card opens in (must be one of available_selection_modes). Defaults to rooms. */
  default_selection_mode?: SelectionMode;
  /** Selection modes the card offers; with one mode the Rooms/Zone switch is hidden. Defaults to both. */
  available_selection_modes?: SelectionMode[];
  mop_routes?: Partial<Record<MopRouteMode, string[]>>;
  consumables?: ConsumableConfig[];
  /** Overrides the model profile: whether the app offers AI SmartPlan. */
  enable_smartplan?: boolean;
  /** Overrides the model profile: how room jobs apply the cleaning count. */
  cleaning_count_command?: RepeatStrategy;
  /** Jobs offered when scheduling cleanings with the Scheduler integration. */
  schedule_actions?: Array<{ name: string; script: string; icon?: string; data?: Record<string, unknown>; fields?: string[]; option_icons?: Record<string, Record<string, string>>; options?: Record<string, string[]> }>;
  [key: string]: unknown;
}

export interface JobDraft {
  preset_id: string;
  strategy: CleaningStrategy;
  cleaning_type: CleaningType;
  fan_speed?: string;
  mop_mode?: string;
  mop_intensity?: string;
  cleaning_count: CleaningCount;
}

export interface RoborockCapabilities {
  fanSpeeds: string[];
  mapOptions: string[];
  cleaningModes: string[];
  mopModes: string[];
  mopIntensities: string[];
  canStart: boolean;
  canPause: boolean;
  canStop: boolean;
  canDock: boolean;
  hasMapSelect: boolean;
  hasCleaningMode: boolean;
  hasMopMode: boolean;
  hasMopIntensity: boolean;
  hasSmartPlan: boolean;
  roomRepeatStrategy: RepeatStrategy;
  /** Effective per-mode route allow-list: config, then model profile. */
  mopRoutes?: Partial<Record<MopRouteMode, string[]>>;
  /** Matched model profile, if any. */
  profile?: { label: string; status: 'tested' | 'community' | 'experimental' };
  model?: string;
}

export type JobExecutionPhase = 'idle' | 'submitting' | 'starting' | 'active' | 'failed';

export interface JobExecutionState {
  phase: JobExecutionPhase;
  floor_id?: string;
  segment_ids?: number[];
  selection_mode?: SelectionMode;
  zone?: MapZone;
  error?: string;
}

export interface CalibrationPoint {
  vacuum: { x: number; y: number };
  map: { x: number; y: number };
}

export interface MapZone {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface VacuumZone {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface DiscoveredRoom {
  segment_id: number;
  source_name: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

declare global {
  interface Window {
    customCards?: Array<{
      type: string;
      name: string;
      description: string;
      preview?: boolean;
      documentationURL?: string;
    }>;
  }
}
