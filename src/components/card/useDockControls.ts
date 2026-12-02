import { useState, type RefObject } from 'react';
import { DockExecutionError, executeDockAction, executeDockSetting } from '../../dock-executor';
import { t } from '../../i18n';
import type { ConsumableStatus } from '../../maintenance';
import type { DockAction, DockSettingKey, HomeAssistant, Language, RoborockVacuumMapCardConfig } from '../../types';

/** Dock settings, actions, child lock and consumable resets, one at a time. */
export function useDockControls(
  hassRef: RefObject<HomeAssistant>,
  config: RoborockVacuumMapCardConfig,
  language: Language | undefined,
  setToast: (message: string) => void,
) {
  const [dockPending, setDockPending] = useState<string>();
  // Without a helper nothing reports auto-empty / auto-drying, so the card remembers the last
  // value the dock accepted for as long as the card is shown (not only while the sheet is open).
  const [autoAccepted, setAutoAccepted] = useState<{ auto_empty?: boolean; auto_dry?: boolean }>({});

  const changeDockSetting = async (setting: DockSettingKey, value: string | boolean) => {
    if (dockPending) return;
    setDockPending(t(language, 'settingSaved'));
    try {
      // A setting applies at once: no "saved" message, only an error if it fails.
      await executeDockSetting(hassRef.current, config, setting, value);
      if ((setting === 'auto_empty' || setting === 'auto_dry') && typeof value === 'boolean') {
        setAutoAccepted((prev) => ({ ...prev, [setting]: value }));
      }
    } catch (error) {
      const message = error instanceof DockExecutionError ? `${error.operation}: ${error.message}` : String(error);
      setToast(message);
    } finally {
      setDockPending(undefined);
    }
  };

  const resetConsumable = async (consumable: ConsumableStatus) => {
    if (dockPending || !consumable.reset_button) return;
    if (!window.confirm(t(language, 'confirmResetConsumable'))) return;
    setDockPending(t(language, 'dockActionSent'));
    try {
      await hassRef.current.callService('button', 'press', {}, { entity_id: consumable.reset_button });
      setToast(t(language, 'dockActionSent'));
    } catch (error) {
      setToast(`reset_${consumable.kind}: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setDockPending(undefined);
    }
  };

  const runDockAction = async (action: DockAction, active: boolean) => {
    if (dockPending) return;
    if (!active) {
      const prompt = action === 'empty'
        ? t(language, 'confirmEmpty')
        : action === 'wash'
          ? t(language, 'confirmWash')
          : action === 'dry'
            ? t(language, 'confirmDry')
            : t(language, 'confirmDrain');
      if (!window.confirm(prompt)) return;
    }
    setDockPending(t(language, 'dockActionSent'));
    try {
      await executeDockAction(hassRef.current, config, action, active);
      setToast(t(language, 'dockActionSent'));
    } catch (error) {
      const message = action === 'drain'
        ? t(language, 'drainRejected')
        : error instanceof DockExecutionError
          ? `${error.operation}: ${error.message}`
          : String(error);
      setToast(message);
    } finally {
      setDockPending(undefined);
    }
  };

  const changeChildLock = async (enabled: boolean) => {
    const entityId = config.entities?.dock_child_lock;
    if (!entityId || dockPending) return;
    setDockPending(t(language, 'settingSaved'));
    try {
      await hassRef.current.callService('switch', enabled ? 'turn_on' : 'turn_off', {}, { entity_id: entityId });
    } catch (error) {
      setToast(`child_lock: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setDockPending(undefined);
    }
  };

  return { dockPending, autoAccepted, changeDockSetting, resetConsumable, runDockAction, changeChildLock };
}
