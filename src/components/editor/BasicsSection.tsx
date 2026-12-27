import { detectCapabilities } from '../../capabilities';
import { compatibility, findCatalogModel } from '../../catalog';
import type { EditorKey } from '../../i18n/editor';
import { availableSelectionModes, defaultSelectionMode } from '../../selection-modes';
import type { Language, RoborockVacuumMapCardConfig } from '../../types';
import { EntityPicker } from '../fields';
import type { SectionProps } from './shared';

const MODEL_REPORT_URL = 'https://github.com/domidyon/roborock-vacuum-map-card/issues/new?template=model_report.yml';
const LANGUAGES: Array<[Language, string]> = [['en', 'English'], ['nl', 'Nederlands'], ['pl', 'Polski'], ['tr', 'Türkçe'], ['es', 'Español'], ['fr', 'Français'], ['de', 'Deutsch'], ['eu', 'Euskara'], ['it', 'Italiano'], ['sv', 'Svenska']];

type ModeChoice = 'both_rooms' | 'both_zone' | 'rooms' | 'zone';
const MODE_CHOICES: Array<[ModeChoice, EditorKey]> = [
  ['both_rooms', 'selectionModesBothRooms'],
  ['both_zone', 'selectionModesBothZone'],
  ['rooms', 'selectionModesRooms'],
  ['zone', 'selectionModesZone'],
];

function modeChoice(config: RoborockVacuumMapCardConfig): ModeChoice {
  const modes = availableSelectionModes(config);
  if (modes.length === 1) return modes[0];
  return defaultSelectionMode(config) === 'zone' ? 'both_zone' : 'both_rooms';
}

/** Writes a choice back as default_selection_mode / available_selection_modes, leaving defaults unset. */
function withModeChoice(config: RoborockVacuumMapCardConfig, choice: ModeChoice): RoborockVacuumMapCardConfig {
  const next = { ...config, default_selection_mode: undefined, available_selection_modes: undefined } as RoborockVacuumMapCardConfig;
  if (choice === 'both_zone') next.default_selection_mode = 'zone';
  if (choice === 'rooms' || choice === 'zone') next.available_selection_modes = [choice];
  return next;
}

function ModelNote({ hass, config, t }: SectionProps) {
  const { profile, model } = detectCapabilities(hass, config);
  if (profile) return <p className="editor-hint">{t('profileNote', { label: profile.label, status: t(`status_${profile.status}` as EditorKey) })}</p>;
  if (!model) return null;
  const { verdict, name, protocol } = compatibility({ model });
  const label = name ?? model;
  if (verdict === 'unsupported') return <p className="editor-hint">{protocol ? t('unsupportedProtocol', { name: label, protocol }) : t('unsupportedModel', { name: label })}</p>;
  if (findCatalogModel(model)?.features) return <p className="editor-hint">{t('recognisedModel', { name: label })}</p>;
  return <p className="editor-hint">{t('unknownModel', { name: label })} <a href={MODEL_REPORT_URL} target="_blank" rel="noreferrer">{t('reportModel')}</a></p>;
}

export function BasicsSection(props: SectionProps) {
  const { hass, config, t, onChange } = props;
  return (
    <>
      <label>{t('name')}<input value={config.name ?? ''} placeholder={t('namePlaceholder')} onChange={(event) => onChange({ ...config, name: event.target.value || undefined })} /></label>
      <label>{t('cardLanguage')}
        <select value={config.language ?? 'en'} onChange={(event) => onChange({ ...config, language: event.target.value as Language })}>
          {LANGUAGES.map(([code, label]) => <option key={code} value={code}>{label}</option>)}
        </select>
      </label>
      <label>{t('scheduleTimeFormat')}
        <select value={config.time_format ?? '24h'} onChange={(event) => onChange({ ...config, time_format: event.target.value === '12h' ? '12h' : '24h' })}>
          <option value="24h">24h</option>
          <option value="12h">12h (AM/PM)</option>
        </select>
      </label>
      <label>{t('vacuum')}<EntityPicker hass={hass} domains={['vacuum']} value={config.entity} onChange={(entity) => entity && onChange({ ...config, entity })} /></label>
      <ModelNote {...props} />
      <label>{t('selectionModes')}
        <select value={modeChoice(config)} onChange={(event) => onChange(withModeChoice(config, event.target.value as ModeChoice))}>
          {MODE_CHOICES.map(([value, key]) => <option key={value} value={value}>{t(key)}</option>)}
        </select>
      </label>
      <label className="checkbox"><input type="checkbox" checked={config.enable_mop_only === true} onChange={(event) => onChange({ ...config, enable_mop_only: event.target.checked || undefined })} /> {t('mopOnly')}</label>
      <label className="checkbox"><input type="checkbox" checked={config.map_transparent === true} onChange={(event) => onChange({ ...config, map_transparent: event.target.checked || undefined })} /> {t('mapTransparent')}</label>
      <label className="checkbox"><input type="checkbox" checked={config.map_fit === true} onChange={(event) => onChange({ ...config, map_fit: event.target.checked || undefined })} /> {t('mapFit')}</label>
      {config.vacuum_mode_fallback && (
        <label className="checkbox">
          <input type="checkbox" checked={config.vacuum_mode_fallback === 'set_clean_motor_mode'} onChange={(event) => onChange({ ...config, vacuum_mode_fallback: event.target.checked ? 'set_clean_motor_mode' : undefined })} /> {t('vacuumModeFallback')}
        </label>
      )}
    </>
  );
}
