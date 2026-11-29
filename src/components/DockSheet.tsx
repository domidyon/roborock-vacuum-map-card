import { ChevronLeft, Droplets, RotateCcw, Trash2, Waves, Wind, Wrench } from 'lucide-react';
import type { ReactNode } from 'react';
import { DOCK_SETTING_DEFAULTS, DOCK_SETTING_ENTITIES, DOCK_SETTING_OPTIONS } from '../dock-settings';
import { dockOptionText, t, type TranslationKey } from '../i18n';
import type { ConsumableStatus } from '../maintenance';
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
  dryingRemaining?: string;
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

/** A group heading that carries the group's on/off switch on the right. */
/**
 * A heading that carries the group's list and, when Home Assistant has an entity for it, the
 * group's on/off switch. Without that entity the card cannot know whether the setting is on, so
 * it shows no switch at all, only the list.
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
  dryingRemaining,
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
  // Auto-empty and auto-drying have an on/off switch only with an entity that reports them.
  const hasAutoEmpty = Boolean(config.entities?.dock_auto_empty);
  const hasAutoDry = Boolean(config.entities?.dock_auto_dry);
  const autoEmpty = Boolean(currentSetting(hass, config, 'auto_empty'));
  const emptyMode = String(currentSetting(hass, config, 'empty_mode'));
  const autoDry = Boolean(currentSetting(hass, config, 'auto_dry'));
  const dryDuration = String(currentSetting(hass, config, 'dry_duration'));

  const actions: Array<{ action: DockAction; label: string; active: boolean; icon: ReactNode; detail?: string }> = [
    { action: 'empty', label: t(language, 'empty'), active: emptying, icon: <Trash2 />, detail: optionLabel(language, emptyMode) },
    { action: 'wash', label: t(language, 'wash'), active: washing, icon: <Waves />, detail: `${optionLabel(language, washMode)} · ${optionLabel(language, washTemperature)}` },
    { action: 'dry', label: t(language, 'dry'), active: drying, icon: <Wind />, detail: drying ? dryingRemaining : optionLabel(language, dryDuration) },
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
                <small>{item.active ? t(language, 'active') : item.detail}</small>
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
            <SwitchHeading icon={<Trash2 />} title={t(language, hasAutoEmpty ? 'autoEmpty' : 'emptyMode')} label={t(language, 'autoEmpty')} checked={hasAutoEmpty ? autoEmpty : undefined} disabled={disabled} onChange={(value) => onSetting('auto_empty', value)}>
              <InlineSelect label={t(language, 'emptyMode')} setting="empty_mode" value={emptyMode} language={language} disabled={disabled} onChange={(value) => onSetting('empty_mode', value)} />
            </SwitchHeading>
            <SwitchHeading icon={<Wind />} title={t(language, hasAutoDry ? 'autoDry' : 'drying')} label={t(language, 'autoDry')} checked={hasAutoDry ? autoDry : undefined} disabled={disabled} onChange={(value) => onSetting('auto_dry', value)}>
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
