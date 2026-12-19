import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { configFixture, createHass } from '../test/fixtures';
import type { HomeAssistant, RoborockVacuumMapCardConfig } from '../types';
import { VacuumCard } from './VacuumCard';

const robotEntities = {
  robot_volume: 'number.robot_volume',
  do_not_disturb: 'switch.robot_dnd',
  do_not_disturb_start: 'time.robot_dnd_start',
  do_not_disturb_end: 'time.robot_dnd_end',
  off_peak_charging: 'switch.robot_off_peak',
  off_peak_start: 'time.robot_off_peak_start',
  off_peak_end: 'time.robot_off_peak_end',
  total_cleaning_time: 'sensor.robot_total_time',
  total_cleaning_area: 'sensor.robot_total_area',
  total_cleaning_count: 'sensor.robot_total_count',
  last_clean_start: 'sensor.robot_last_clean_start',
};

function robotHass(): HomeAssistant {
  const hass = createHass();
  const add = (entity_id: string, state: string, attributes: Record<string, unknown> = {}) => {
    hass.states[entity_id] = { entity_id, state, attributes } as HomeAssistant['states'][string];
  };
  add('number.robot_volume', '40', { min: 0, max: 100, step: 1, unit_of_measurement: '%' });
  add('switch.robot_dnd', 'on');
  add('time.robot_dnd_start', '22:00:00');
  add('time.robot_dnd_end', '08:00:00');
  add('switch.robot_off_peak', 'off');
  add('time.robot_off_peak_start', '00:00:00');
  add('time.robot_off_peak_end', '06:30:00');
  add('sensor.robot_total_time', '55.4875', { unit_of_measurement: 'h', device_class: 'duration' });
  add('sensor.robot_total_area', '2769.6', { unit_of_measurement: 'm²' });
  add('sensor.robot_total_count', '85');
  add('sensor.robot_last_clean_start', new Date(Date.now() - 2 * 3_600_000).toISOString(), { device_class: 'timestamp' });
  return hass;
}

function robotConfig(): RoborockVacuumMapCardConfig {
  return { ...configFixture, entities: { ...configFixture.entities, ...robotEntities } };
}

describe('robot panel', () => {
  it('is not offered when no robot setting entity is configured', () => {
    const config = { ...configFixture, entities: { ...configFixture.entities, do_not_disturb: undefined } };
    render(<VacuumCard hass={createHass()} config={config} />);
    expect(screen.queryByRole('button', { name: /^Robot/ })).not.toBeInTheDocument();
  });

  it('shows volume, quiet hours, off-peak charging and cleaning totals', async () => {
    render(<VacuumCard hass={robotHass()} config={robotConfig()} />);
    await userEvent.click(screen.getByRole('button', { name: /^Robot/ }));
    const dialog = screen.getByRole('dialog', { name: 'Robot settings' });
    expect(within(dialog).getByRole('slider', { name: 'Volume' })).toHaveValue('40');
    expect(dialog).toHaveTextContent('40%');
    expect(within(dialog).getByRole('switch', { name: 'Do not disturb' })).toBeChecked();
    expect(within(dialog).getByRole('switch', { name: 'Off-peak charging' })).not.toBeChecked();
    expect(within(dialog).getAllByLabelText('From').map((input) => (input as HTMLInputElement).value)).toEqual(['22:00', '00:00']);
    expect(within(dialog).getAllByLabelText('Until').map((input) => (input as HTMLInputElement).value)).toEqual(['08:00', '06:30']);
    expect(dialog).toHaveTextContent('55.5 h');
    expect(dialog).toHaveTextContent('2769.6 m²');
    expect(dialog).toHaveTextContent('85');
    expect(dialog).toHaveTextContent('2 h ago');
  });

  it('writes each change to the robot through its own entity', async () => {
    const hass = robotHass();
    hass.callService = vi.fn(async () => undefined);
    render(<VacuumCard hass={hass} config={robotConfig()} />);
    await userEvent.click(screen.getByRole('button', { name: /^Robot/ }));
    const dialog = screen.getByRole('dialog', { name: 'Robot settings' });

    await userEvent.click(within(dialog).getByRole('switch', { name: 'Off-peak charging' }));
    await waitFor(() => expect(hass.callService).toHaveBeenCalledWith('switch', 'turn_on', {}, { entity_id: 'switch.robot_off_peak' }));
    // One change at a time: wait for the panel to finish saving (its controls come back).
    await waitFor(() => expect(within(dialog).getByRole('switch', { name: 'Off-peak charging' })).not.toBeDisabled());

    const fromInput = within(dialog).getAllByLabelText('From')[0] as HTMLInputElement;
    fireEvent.change(fromInput, { target: { value: '23:15' } });
    await waitFor(() => expect(hass.callService).toHaveBeenCalledWith('time', 'set_value', { time: '23:15:00' }, { entity_id: 'time.robot_dnd_start' }));
    await waitFor(() => expect(within(dialog).getByRole('switch', { name: 'Off-peak charging' })).not.toBeDisabled());

    fireEvent.change(within(dialog).getByRole('slider', { name: 'Volume' }), { target: { value: '70' } });
    await waitFor(() => expect(hass.callService).toHaveBeenCalledWith('number', 'set_value', { value: 70 }, { entity_id: 'number.robot_volume' }));
  });

  it('keeps saving a time field after Home Assistant reports the first change', async () => {
    const hass = robotHass();
    hass.callService = vi.fn(async () => undefined);
    const config = robotConfig();
    const { rerender } = render(<VacuumCard hass={hass} config={config} />);
    await userEvent.click(screen.getByRole('button', { name: /^Robot/ }));
    const from = () => within(screen.getByRole('dialog', { name: 'Robot settings' })).getAllByLabelText('From')[0] as HTMLInputElement;

    fireEvent.change(from(), { target: { value: '23:15' } });
    await waitFor(() => expect(hass.callService).toHaveBeenCalledWith('time', 'set_value', { time: '23:15:00' }, { entity_id: 'time.robot_dnd_start' }));

    // Home Assistant now reports the saved value, which replaces the keyed <input>. The commit
    // listener must follow the new element, or every later edit would be dropped.
    hass.states['time.robot_dnd_start'] = { ...hass.states['time.robot_dnd_start'], state: '23:15:00' };
    rerender(<VacuumCard hass={{ ...hass }} config={config} />);
    await waitFor(() => expect(from().value).toBe('23:15'));

    fireEvent.change(from(), { target: { value: '07:45' } });
    await waitFor(() => expect(hass.callService).toHaveBeenCalledWith('time', 'set_value', { time: '07:45:00' }, { entity_id: 'time.robot_dnd_start' }));
  });

  it('hides the parts of the panel the robot does not have', async () => {
    const config = { ...configFixture, entities: { ...configFixture.entities, do_not_disturb: undefined, total_cleaning_count: 'sensor.robot_total_count' } };
    render(<VacuumCard hass={robotHass()} config={config} />);
    await userEvent.click(screen.getByRole('button', { name: /^Robot/ }));
    const dialog = screen.getByRole('dialog', { name: 'Robot settings' });
    expect(within(dialog).queryByRole('slider')).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('switch')).not.toBeInTheDocument();
    expect(dialog).toHaveTextContent('Cleanings');
  });

  it('lists system health with problems first', async () => {
    const hass = robotHass();
    const add = (entity_id: string, state: string) => {
      hass.states[entity_id] = { entity_id, state, attributes: {} } as HomeAssistant['states'][string];
    };
    add('sensor.robot_error', 'none');
    add('sensor.dock_error', 'water_empty');
    add('binary_sensor.robot_mop', 'on');
    add('binary_sensor.robot_water_box', 'off');
    add('binary_sensor.robot_water_shortage', 'off');
    add('binary_sensor.dock_dirty_full', 'off');
    const config = robotConfig();
    config.entities = {
      ...config.entities,
      error: 'sensor.robot_error',
      dock_error: 'sensor.dock_error',
      mop_attached: 'binary_sensor.robot_mop',
      water_box_attached: 'binary_sensor.robot_water_box',
      water_shortage: 'binary_sensor.robot_water_shortage',
      dock_dirty_water_full: 'binary_sensor.dock_dirty_full',
      dock_clean_water_empty: 'binary_sensor.missing',
    };
    render(<VacuumCard hass={hass} config={config} />);
    await userEvent.click(screen.getByRole('button', { name: /^Robot/ }));
    const dialog = screen.getByRole('dialog', { name: 'Robot settings' });
    const group = within(dialog).getByRole('heading', { name: 'System health' }).closest('section') as HTMLElement;
    const rows = [...group.querySelectorAll('.robot-stat-row')].map((row) => row.textContent);
    expect(rows).toEqual(['DockWater empty', 'Water tankNot attached', 'RobotOK', 'MopAttached', 'Robot waterOK', 'Dirty water tankOK']);
    expect(group.querySelectorAll('.is-problem')).toHaveLength(2);
  });

  it('shows how many system-health items need attention on the Robot button', () => {
    const hass = robotHass();
    hass.states['sensor.dock_error'] = { entity_id: 'sensor.dock_error', state: 'water_empty', attributes: {} } as HomeAssistant['states'][string];
    hass.states['binary_sensor.dock_clean_empty'] = { entity_id: 'binary_sensor.dock_clean_empty', state: 'on', attributes: {} } as HomeAssistant['states'][string];
    hass.states['binary_sensor.robot_mop'] = { entity_id: 'binary_sensor.robot_mop', state: 'on', attributes: {} } as HomeAssistant['states'][string];
    const config = robotConfig();
    config.entities = { ...config.entities, dock_error: 'sensor.dock_error', dock_clean_water_empty: 'binary_sensor.dock_clean_empty', mop_attached: 'binary_sensor.robot_mop' };
    const { unmount } = render(<VacuumCard hass={hass} config={config} />);
    const robot = screen.getByRole('button', { name: /^Robot/ });
    expect(robot.querySelector('.robot-badge')?.textContent).toBe('2');
    expect(robot).toHaveAccessibleName('RobotNeeds attention');
    unmount();
    hass.states['sensor.dock_error'].state = 'none';
    hass.states['binary_sensor.dock_clean_empty'].state = 'off';
    render(<VacuumCard hass={hass} config={config} />);
    expect(screen.getByRole('button', { name: /^Robot/ }).querySelector('.robot-badge')).toBeNull();
  });

  describe('schedules', () => {
    it('has its own button, only with the Scheduler integration', async () => {
      const { hass, config } = scheduleSetup();
      const { unmount } = render(<VacuumCard hass={hass} config={config} />);
      expect(screen.getByRole('button', { name: 'Schedule' })).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: /^Robot/ }));
      expect(within(screen.getByRole('dialog', { name: 'Robot settings' })).queryByText('Vac & Mop')).not.toBeInTheDocument();
      unmount();
      delete hass.services?.scheduler;
      render(<VacuumCard hass={hass} config={config} />);
      expect(screen.queryByRole('button', { name: 'Schedule' })).not.toBeInTheDocument();
    });

    const schedule = {
      schedule_id: 'abc',
      entity_id: 'switch.schedule_abc',
      weekdays: ['daily'],
      timeslots: [{ start: '03:00:00', stop: null, actions: [{ service: 'script.clean', service_data: { cleaning_mode: 'vac_and_mop', kitchen: 'clean' } }] }],
      repeat_type: 'repeat',
      enabled: true,
      timestamps: ['2026-11-27T03:00:00+02:00'],
      next_entries: [0],
    };

    function scheduleSetup() {
      const hass = robotHass();
      hass.services = {
        scheduler: { add: {}, edit: {}, remove: {} },
        script: {
          clean: {
            fields: {
              cleaning_mode: {},
              kitchen: { name: 'Kitchen', default: 'skip', selector: { select: { options: [{ value: 'skip', label: 'Skip' }, { value: 'clean', label: 'Clean' }] } } },
              suction: { name: 'Suction power', default: 'balanced', selector: { select: { options: [{ value: 'quiet', label: 'Quiet' }, { value: 'balanced', label: 'Balanced' }, { value: 'max', label: 'Max' }] } } },
            },
          },
        },
      };
      hass.states['switch.schedule_abc'] = { entity_id: 'switch.schedule_abc', state: 'on', attributes: {} } as HomeAssistant['states'][string];
      hass.callWS = vi.fn(async () => [schedule]) as HomeAssistant['callWS'];
      hass.callService = vi.fn(async () => undefined);
      const config = robotConfig();
      config.schedule_actions = [
        { name: 'Vacuum', script: 'script.clean', icon: 'mdi:vacuum', data: { cleaning_mode: 'vacuum' }, option_icons: { suction: { max: 'mdi:fan' } }, options: { suction: ['max', 'quiet'] } },
        { name: 'Vac & Mop', script: 'script.clean', data: { cleaning_mode: 'vac_and_mop' } },
      ];
      return { hass, config };
    }

    async function openSchedules(hass: HomeAssistant, config: RoborockVacuumMapCardConfig) {
      render(<VacuumCard hass={hass} config={config} />);
      await userEvent.click(screen.getByRole('button', { name: 'Schedule' }));
      const dialog = screen.getByRole('dialog', { name: 'Schedules' });
      await within(dialog).findByText('Vac & Mop');
      return dialog;
    }

    it('lists the robot schedules and switches them on and off', async () => {
      const { hass, config } = scheduleSetup();
      const group = await openSchedules(hass, config);
      expect(group).toHaveTextContent('03:00 · Every day');
      expect(group).toHaveTextContent('Kitchen');
      await userEvent.click(within(group).getByRole('switch', { name: 'Vac & Mop' }));
      await waitFor(() => expect(hass.callService).toHaveBeenCalledWith('switch', 'turn_off', {}, { entity_id: 'switch.schedule_abc' }));
    });

    it('creates a schedule with the chosen job, time, days and fields', async () => {
      const { hass, config } = scheduleSetup();
      const group = await openSchedules(hass, config);
      await userEvent.click(within(group).getByRole('button', { name: 'Add schedule' }));
      await userEvent.click(within(group).getByRole('tab', { name: 'Vacuum' }));
      for (const day of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) {
        expect(within(group).getByRole('button', { name: day })).toHaveAttribute('aria-pressed', 'false');
      }
      await userEvent.click(within(group).getByRole('button', { name: 'Start' }));
      await userEvent.click(within(within(group).getByRole('listbox', { name: 'Hour' })).getByRole('option', { name: '07' }));
      await userEvent.click(within(within(group).getByRole('listbox', { name: 'Minute' })).getByRole('option', { name: '30' }));
      for (const day of ['Sat', 'Sun']) await userEvent.click(within(group).getByRole('button', { name: day }));
      fireEvent.change(within(group).getByLabelText('Kitchen'), { target: { value: 'clean' } });
      expect(within(group).getAllByRole('radio').map((radio) => radio.getAttribute('aria-label'))).toEqual(['Max', 'Quiet']);
      await userEvent.click(within(group).getByRole('radio', { name: 'Max' }));
      expect(within(group).getByRole('radio', { name: 'Max' })).toHaveAttribute('aria-checked', 'true');
      await userEvent.click(within(group).getByRole('button', { name: 'Save' }));
      await waitFor(() =>
        expect(hass.callService).toHaveBeenCalledWith('scheduler', 'add', {
          weekdays: ['sat', 'sun'],
          timeslots: [{ start: '07:30:00', actions: [{ service: 'script.clean', service_data: { cleaning_mode: 'vacuum', kitchen: 'clean', suction: 'max' } }] }],
          repeat_type: 'repeat',
        }),
      );
    });

    it('creates a single start-only schedule with the 12h wheel and no days', async () => {
      const { hass, config } = scheduleSetup();
      config.time_format = '12h';
      const group = await openSchedules(hass, config);
      expect(group).toHaveTextContent('03:00 AM · Every day');
      await userEvent.click(within(group).getByRole('button', { name: 'Add schedule' }));
      const start = within(group).getByRole('button', { name: 'Start' });
      await userEvent.click(start);
      await userEvent.click(within(within(group).getByRole('listbox', { name: 'Hour' })).getByRole('option', { name: '12' }));
      await userEvent.click(within(within(group).getByRole('listbox', { name: 'AM/PM' })).getByRole('option', { name: 'PM' }));
      expect(start).toHaveTextContent('12:00 PM');
      await userEvent.click(within(group).getByRole('button', { name: 'Done' }));
      expect(start).toHaveAttribute('aria-expanded', 'false');
      expect(within(group).queryByRole('listbox', { name: 'Hour' })).not.toBeInTheDocument();
      await userEvent.click(within(group).getByRole('button', { name: 'Save' }));
      await waitFor(() => expect(hass.callService).toHaveBeenCalledWith('scheduler', 'add', expect.objectContaining({
        repeat_type: 'single', weekdays: ['daily'], start_date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        timeslots: [{ start: '12:00:00', actions: expect.any(Array) }],
      })));
    });

    it('edits and deletes a schedule', async () => {
      const { hass, config } = scheduleSetup();
      const group = await openSchedules(hass, config);
      await userEvent.click(within(group).getByRole('button', { name: 'Edit schedule: Vac & Mop' }));
      expect(within(group).getByLabelText('Kitchen')).toHaveValue('clean');
      expect(within(group).getByRole('tab', { name: 'Vac & Mop' })).toHaveAttribute('aria-selected', 'true');
      await userEvent.click(within(group).getByRole('button', { name: 'Start' }));
      await userEvent.click(within(within(group).getByRole('listbox', { name: 'Hour' })).getByRole('option', { name: '04' }));
      await userEvent.click(within(within(group).getByRole('listbox', { name: 'Minute' })).getByRole('option', { name: '15' }));
      await userEvent.click(within(group).getByRole('button', { name: 'Save' }));
      await waitFor(() =>
        expect(hass.callService).toHaveBeenCalledWith('scheduler', 'edit', expect.objectContaining({ entity_id: 'switch.schedule_abc', weekdays: ['daily'], timeslots: [expect.objectContaining({ start: '04:15:00' })] })),
      );
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      await userEvent.click(await within(group).findByRole('button', { name: 'Delete schedule: Vac & Mop' }));
      await waitFor(() => expect(hass.callService).toHaveBeenCalledWith('scheduler', 'remove', { entity_id: 'switch.schedule_abc' }));
    });
  });
});

