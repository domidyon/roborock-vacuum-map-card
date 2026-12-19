import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { HaIcon } from './HaIcon';
import { t } from '../i18n';
import { formatScheduleTime, padTime, type ScheduleTimeFormat } from '../schedules';
import type { Language } from '../types';

const ITEM_HEIGHT = 36;

function WheelColumn({ label, options, selected, onChange }: {
  label: string;
  options: string[];
  selected: number;
  onChange: (index: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (ref.current) ref.current.scrollTop = selected * ITEM_HEIGHT;
    // Initialize the wheel once; scrolling itself updates the selected value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const pick = (index: number) => {
    const next = Math.max(0, Math.min(options.length - 1, index));
    if (ref.current) ref.current.scrollTop = next * ITEM_HEIGHT;
    onChange(next);
  };
  const keyboard = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = event.key === 'ArrowUp' ? selected - 1
      : event.key === 'ArrowDown' ? selected + 1
        : event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : undefined;
    if (index === undefined) return;
    event.preventDefault();
    pick(index);
  };
  return (
    <div ref={ref} className="schedule-wheel-column" role="listbox" aria-label={label}
      tabIndex={0} onKeyDown={keyboard}
      onScroll={(event) => {
        const index = Math.max(0, Math.min(options.length - 1, Math.round(event.currentTarget.scrollTop / ITEM_HEIGHT)));
        onChange(index);
      }}>
      <div className="schedule-wheel-pad" aria-hidden="true" />
      {options.map((option, index) => (
        <div key={option} role="option" aria-selected={selected === index}
          className={`schedule-wheel-item${selected === index ? ' active' : ''}`}
          onClick={() => pick(index)}>{option}</div>
      ))}
      <div className="schedule-wheel-pad" aria-hidden="true" />
    </div>
  );
}

export function ScheduleTimePicker({ value, format, language, onChange }: {
  value: string;
  format: ScheduleTimeFormat;
  language?: Language;
  onChange: (update: (time: string) => string) => void;
}) {
  const [open, setOpen] = useState(false);
  const fieldRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (fieldRef.current && !event.composedPath().includes(fieldRef.current)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside, true);
    return () => document.removeEventListener('pointerdown', outside, true);
  }, [open]);
  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };
  const hour = Number(value.slice(0, 2));
  const minute = Number(value.slice(3, 5));
  const twelveHour = format === '12h';
  const hourIndex = twelveHour ? (hour % 12 || 12) - 1 : hour;
  const changeHour = (index: number) => onChange((time) => {
    const h = Number(time.slice(0, 2));
    return `${padTime(twelveHour ? (index + 1) % 12 + (h >= 12 ? 12 : 0) : index)}:${time.slice(3)}`;
  });
  const changeMinute = (index: number) => onChange((time) => `${time.slice(0, 2)}:${padTime(index)}`);
  const changePeriod = (index: number) => onChange((time) => `${padTime(Number(time.slice(0, 2)) % 12 + index * 12)}:${time.slice(3)}`);
  return (
    <div ref={fieldRef} className="field app-field schedule-time" onKeyDown={(event) => {
      if (event.key === 'Escape' && open) {
        event.stopPropagation();
        close();
      }
    }}>
      <span>{t(language, 'scheduleTime')}</span>
      <button ref={triggerRef} type="button" className={`schedule-time-control${open ? ' active' : ''}`}
        dir="ltr" aria-label={t(language, 'scheduleTime')} aria-expanded={open}
        onClick={() => setOpen((current) => !current)}>
        <span>{formatScheduleTime(value, format)}</span>
        <HaIcon icon="mdi:clock-outline" />
      </button>
      {open && (
        <div className={`schedule-wheel-pop${twelveHour ? ' twelve-hour' : ''}`} role="dialog" aria-label={t(language, 'scheduleTime')} dir="ltr" key={format}>
          <div className="schedule-wheel">
            <div className="schedule-wheel-band" aria-hidden="true" />
            <WheelColumn label={t(language, 'scheduleHour')} selected={hourIndex}
              options={Array.from({ length: twelveHour ? 12 : 24 }, (_, index) => padTime(twelveHour ? index + 1 : index))}
              onChange={changeHour} />
            <span className="schedule-wheel-unit">{t(language, 'scheduleHoursUnit')}</span>
            <WheelColumn label={t(language, 'scheduleMinute')} selected={minute}
              options={Array.from({ length: 60 }, (_, index) => padTime(index))}
              onChange={changeMinute} />
            <span className="schedule-wheel-unit">{t(language, 'scheduleMinutesUnit')}</span>
            {twelveHour && <WheelColumn label={t(language, 'schedulePeriod')} selected={hour >= 12 ? 1 : 0}
              options={['AM', 'PM']} onChange={changePeriod} />}
          </div>
          <div className="schedule-wheel-actions">
            <button type="button" className="schedule-wheel-done" onClick={close}>{t(language, 'scheduleWheelDone')}</button>
          </div>
        </div>
      )}
    </div>
  );
}
