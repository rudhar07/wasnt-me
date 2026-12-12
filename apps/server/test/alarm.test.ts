import { describe, expect, it } from 'vitest';
import { ALARM_RETRY_MAX_MS, alarmRetryDelay, runAlarm, type AlarmDeps } from '../src/alarm';

function deps(run: () => Promise<void>, now = 10_000) {
  const alarms: number[] = [];
  const reported: unknown[] = [];
  const d: AlarmDeps = {
    run,
    setAlarm: async (at) => {
      alarms.push(at);
    },
    report: (e) => reported.push(e),
    now: () => now,
  };
  return { d, alarms, reported };
}

describe('room alarm', () => {
  it('re-arms itself when the tick throws, so timers and bots keep going', async () => {
    const { d, alarms, reported } = deps(async () => {
      throw new Error('tick blew up');
    });
    const failures = await runAlarm(d, 0);
    expect(failures).toBe(1);
    expect(reported).toHaveLength(1);
    expect(alarms).toEqual([10_000 + 1_000]);
  });

  it('backs off on repeated failures instead of looping hot, capped at a minute', async () => {
    const { d, alarms } = deps(async () => {
      throw new Error('still broken');
    });
    let f = 0;
    for (let i = 0; i < 12; i++) f = await runAlarm(d, f);
    const delays = alarms.map((a) => a - 10_000);
    expect(delays.slice(0, 5)).toEqual([1_000, 2_000, 4_000, 8_000, 16_000]);
    expect(Math.max(...delays)).toBe(ALARM_RETRY_MAX_MS);
    expect(alarmRetryDelay(1e9)).toBe(ALARM_RETRY_MAX_MS);
  });

  it('resets the backoff after a good run and leaves the alarm to the save', async () => {
    let fail = true;
    const { d, alarms } = deps(async () => {
      if (fail) throw new Error('once');
    });
    let f = await runAlarm(d, 3);
    expect(f).toBe(4);
    fail = false;
    f = await runAlarm(d, f);
    expect(f).toBe(0);
    expect(alarms).toHaveLength(1);
  });

  it('survives the retry alarm itself failing to set', async () => {
    const reported: unknown[] = [];
    const f = await runAlarm(
      {
        run: async () => {
          throw new Error('a');
        },
        setAlarm: async () => {
          throw new Error('storage down');
        },
        report: (e) => reported.push(e),
        now: () => 0,
      },
      0,
    );
    expect(f).toBe(1);
    expect(reported).toHaveLength(2);
  });
});
