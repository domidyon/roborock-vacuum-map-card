import { ChevronLeft, Droplets, RotateCcw, Trash2, Waves, Wind, Wrench } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { DOCK_SETTING_DEFAULTS, DOCK_SETTING_ENTITIES, DOCK_SETTING_OPTIONS } from '../dock-settings';
import { dockOptionText, t, type TranslationKey } from '../i18n';
import type { ConsumableStatus } from '../maintenance';
import { clockText, elapsedSecondsNow, remainingSecondsNow } from './card/format';
import { levelText, remainingText } from './notices';
import { useDialog } from './useDialog';
import type {
  DockAction,
  DockSettingKey,
  HomeAssistant,
  Language,
  RoborockVacuumMapCardConfig,
} from '../types';

interface DockSheetProps {
  hass: HomeAssistant;
  config: RoborockVacuumMapCardConfig;
  language?: Language;
  washing: boolean;
  emptying: boolean;
  drying: boolean;
  pending?: string;
  onClose: () => void;
  onAction: (action: DockAction, active: boolean) => void;
  onSetting: (setting: DockSettingKey, value: string | boolean) => void;
  onChildLock: (enabled: boolean) => void;
  maintenance?: ConsumableStatus[];
  onResetConsumable?: (consumable: ConsumableStatus) => void;
}

function currentSetting(
  hass: HomeAssistant,
  config: RoborockVacuumMapCardConfig,
  setting: DockSettingKey,
): string | boolean {
  const entityId = config.entities?.[DOCK_SETTING_ENTITIES[setting]];
  const state = entityId ? hass.states[entityId]?.state : undefined;
  if (!state || ['unknown', 'unavailable'].includes(state)) return DOCK_SETTING_DEFAULTS[setting];
  if (setting === 'auto_empty' || setting === 'auto_dry') return state === 'on';
  return state;
}

function optionLabel(language: Language | undefined, value: string): string {
  if (value.endsWith('_min')) {
    return `${value.replace('_min', '')} ${t(language, 'minuteShort')}`;
  }
  return dockOptionText(language, value);
}

function SettingSelect({
  label,
  setting,
  value,
  language,
  disabled,
  onChange,
}: {
  label: string;
  setting: Exclude<DockSettingKey, 'auto_empty' | 'auto_dry'>;
  value: string;
  language?: Language;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <label className="dock-setting-row select-row">
      <span>{label}</span>
      <select aria-label={label} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
        {DOCK_SETTING_OPTIONS[setting].map((option) => <option key={option} value={option}>{optionLabel(language, option)}</option>)}
      </select>
    </label>
  );
}

/** The list on its own, for a heading line that already names the setting. */
function InlineSelect({ label, setting, value, language, disabled, onChange }: { label: string; setting: Exclude<DockSettingKey, 'auto_empty' | 'auto_dry'>; value: string; language?: Language; disabled: boolean; onChange: (value: string) => void }) {
  return (
    <select className="heading-select" aria-label={label} title={label} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
      {DOCK_SETTING_OPTIONS[setting].map((option) => <option key={option} value={option}>{optionLabel(language, option)}</option>)}
    </select>
  );
}

function SettingToggle({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="dock-setting-row">
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-label={label}
        aria-checked={checked}
        className={`dock-toggle ${checked ? 'active' : ''}`}
        disabled={disabled}
        onClick={() => onChange(!checked)}
      >
        <span />
      </button>
    </div>
  );
}

/**
 * A heading that carries the group's list and its on/off switch. `checked` is the switch's
 * state; it is only left undefined when the group has no on/off control at all.
 */
function SwitchHeading({ icon, title, label, checked, disabled, onChange, children }: { icon: ReactNode; title: string; label: string; checked?: boolean; disabled: boolean; onChange: (checked: boolean) => void; children?: ReactNode }) {
  return (
    <h3 className={children ? 'heading-with-control' : undefined}>
      {icon}
      <span>{title}</span>
      {children}
      {checked !== undefined && (
        <button
          type="button"
          role="switch"
          aria-label={label}
          aria-checked={checked}
          className={`dock-toggle group-switch ${checked ? 'active' : ''}`}
          disabled={disabled}
          onClick={() => onChange(!checked)}
        >
          <span />
        </button>
      )}
    </h3>
  );
}

export function DockSheet({
  hass,
  config,
  language,
  washing,
  emptying,
  drying,
  pending,
  onClose,
  onAction,
  onSetting,
  onChildLock,
  maintenance = [],
  onResetConsumable,
}: DockSheetProps) {
  const dialogRef = useDialog<HTMLElement>(onClose);
  const disabled = Boolean(pending);
  const childLockEntity = config.entities?.dock_child_lock;
  const childLock = childLockEntity ? hass.states[childLockEntity]?.state === 'on' : false;
  const mopWashFrequency = String(currentSetting(hass, config, 'mop_wash_frequency'));
  const washMode = String(currentSetting(hass, config, 'wash_mode'));
  const washTemperature = String(currentSetting(hass, config, 'wash_temperature'));
  // Auto-empty and auto-drying always toggle (the dock command works through send_command). When
  // an entity reports the state, the switch follows it; otherwise it shows the last value set here.
  const autoEmptyEntity = config.entities?.dock_auto_empty;
  const autoDryEntity = config.entities?.dock_auto_dry;
  const [autoOverride, setAutoOverride] = useState<{ auto_empty?: boolean; auto_dry?: boolean }>({});
  const autoEmpty = autoEmptyEntity
    ? Boolean(currentSetting(hass, config, 'auto_empty'))
    : autoOverride.auto_empty ?? Boolean(DOCK_SETTING_DEFAULTS.auto_empty);
  const autoDry = autoDryEntity
    ? Boolean(currentSetting(hass, config, 'auto_dry'))
    : autoOverride.auto_dry ?? Boolean(DOCK_SETTING_DEFAULTS.auto_dry);
  const toggleAuto = (setting: 'auto_empty' | 'auto_dry', value: boolean) => {
    if (!(setting === 'auto_empty' ? autoEmptyEntity : autoDryEntity)) {
      setAutoOverride((prev) => ({ ...prev, [setting]: value }));
    }
    onSetting(setting, value);
  };
  const emptyMode = String(currentSetting(hass, config, 'empty_mode'));
  const dryDuration = String(currentSetting(hass, config, 'dry_duration'));

  // While a dock action runs its tile shows a live timer: drying counts down from the dock's
  // remaining-time sensor; emptying and washing report no end time, so they count up.
  const anyRunning = emptying || washing || drying;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!anyRunning) return undefined;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [anyRunning]);
  const entities = config.entities ?? {};
  const emptyingEntity = entities.status && hass.states[entities.status]?.state === 'emptying_the_bin' ? entities.status : config.entity;
  const timer = (seconds: number | undefined) => (seconds === undefined ? undefined : clockText(seconds));
  const running: Partial<Record<DockAction, string | undefined>> = {
    empty: emptying ? timer(elapsedSecondsNow(hass, emptyingEntity, now)) : undefined,
    wash: washing ? timer(elapsedSecondsNow(hass, entities.status, now)) : undefined,
    dry: drying ? timer(remainingSecondsNow(hass, entities.dock_mop_drying_remaining_time, now) ?? elapsedSecondsNow(hass, entities.dock_mop_drying, now)) : undefined,
  };

  const actions: Array<{ action: DockAction; label: string; active: boolean; icon: ReactNode; detail?: string }> = [
    { action: 'empty', label: t(language, 'empty'), active: emptying, icon: <Trash2 />, detail: optionLabel(language, emptyMode) },
    { action: 'wash', label: t(language, 'wash'), active: washing, icon: <Waves />, detail: `${optionLabel(language, washMode)} · ${optionLabel(language, washTemperature)}` },
    { action: 'dry', label: t(language, 'dry'), active: drying, icon: <Wind />, detail: optionLabel(language, dryDuration) },
  ];

  return (
    <div className="sheet-layer" role="presentation">
      <button type="button" className="sheet-backdrop" aria-label={t(language, 'close')} onClick={onClose} />
      <section className="job-sheet dock-sheet" role="dialog" aria-modal="true" aria-labelledby="dock-sheet-title" ref={dialogRef} tabIndex={-1}>
        <div className="sheet-handle" />
        <header>
          <button type="button" className="sheet-back" aria-label={t(language, 'back')} onClick={onClose}><ChevronLeft /><span>{t(language, 'back')}</span></button>
          <div>
            <h2 id="dock-sheet-title">{t(language, 'dockStation')}</h2>
            <p>{t(language, 'dockOverview')}</p>
          </div>
        </header>

        <div className="sheet-body dock-sheet-body">
          <div className="dock-actions">
            {actions.map((item) => (
              <button
                type="button"
                key={item.action}
                className={item.active ? 'active' : ''}
                disabled={disabled}
                onClick={() => onAction(item.action, item.active)}
              >
                <span className="dock-action-icon">{item.icon}</span>
                <strong>{item.active ? t(language, 'stop') : item.label}</strong>
                {item.active
                  ? <small className={running[item.action] ? 'dock-timer' : undefined}>{running[item.action] ?? t(language, 'active')}</small>
                  : <small>{item.detail}</small>}
              </button>
            ))}
          </div>

          <section className="dock-settings-group">
            <h3><Waves />{t(language, 'dockSettings')}</h3>
            <SettingSelect label={t(language, 'mopWashFrequency')} setting="mop_wash_frequency" value={mopWashFrequency} language={language} disabled={disabled} onChange={(value) => onSetting('mop_wash_frequency', value)} />
            <SettingSelect label={t(language, 'washingMode')} setting="wash_mode" value={washMode} language={language} disabled={disabled} onChange={(value) => onSetting('wash_mode', value)} />
            <SettingSelect label={t(language, 'washTemperature')} setting="wash_temperature" value={washTemperature} language={language} disabled={disabled} onChange={(value) => onSetting('wash_temperature', value)} />
            {childLockEntity && <SettingToggle label={t(language, 'childLock')} checked={childLock} disabled={disabled} onChange={onChildLock} />}
            <button type="button" className="drain-button" disabled title={t(language, 'drainWarning')}>
              <Droplets />
              <span><strong>{t(language, 'drainWaterTank')}</strong><small>{t(language, 'drainWarning')}</small></span>
            </button>
          </section>

          <section className="dock-settings-group">
            <SwitchHeading icon={<Trash2 />} title={t(language, 'autoEmpty')} label={t(language, 'autoEmpty')} checked={autoEmpty} disabled={disabled} onChange={(value) => toggleAuto('auto_empty', value)}>
              <InlineSelect label={t(language, 'emptyMode')} setting="empty_mode" value={emptyMode} language={language} disabled={disabled} onChange={(value) => onSetting('empty_mode', value)} />
            </SwitchHeading>
            <SwitchHeading icon={<Wind />} title={t(language, 'autoDry')} label={t(language, 'autoDry')} checked={autoDry} disabled={disabled} onChange={(value) => toggleAuto('auto_dry', value)}>
              <InlineSelect label={t(language, 'dryDuration')} setting="dry_duration" value={dryDuration} language={language} disabled={disabled} onChange={(value) => onSetting('dry_duration', value)} />
            </SwitchHeading>
          </section>

          {maintenance.length > 0 && (
            <section className="dock-settings-group maintenance-group">
              <h3><Wrench />{t(language, 'maintenance')}</h3>
              <div className="maintenance-grid">
              {maintenance.map((item) => (
                <div className={`maintenance-row level-${item.level}`} key={item.kind}>
                  <span>{t(language, `consumable_${item.kind}` as TranslationKey)}</span>
                  <span className="maintenance-value">
                    <strong>{remainingText(language, item)}</strong>
                    <small>{levelText(language, item)}</small>
                  </span>
                  {item.can_reset && onResetConsumable && (
                    <button type="button" className="secondary maintenance-reset" aria-label={t(language, 'resetConsumable')} title={t(language, 'resetConsumable')} disabled={disabled} onClick={() => onResetConsumable(item)}>
                      <RotateCcw />
                    </button>
                  )}
                </div>
              ))}
              </div>
              {maintenance.some((item) => !item.can_reset) && <p className="maintenance-hint">{t(language, 'enableResetHint')}</p>}
            </section>
          )}

        </div>
      </section>
    </div>
  );
}
