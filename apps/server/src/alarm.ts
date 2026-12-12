// Alarm handling for the room Durable Object, kept free of Workers imports so it can be unit-tested.

export const ALARM_RETRY_MIN_MS = 1_000;
export const ALARM_RETRY_MAX_MS = 60_000;

/** Wait before retry number `failures` (1, 2, 3...): 1s, 2s, 4s... capped at a minute. */
export function alarmRetryDelay(failures: number): number {
  const n = Math.max(1, Math.floor(failures));
  return Math.min(ALARM_RETRY_MAX_MS, ALARM_RETRY_MIN_MS * 2 ** Math.min(n - 1, 16));
}

export interface AlarmDeps {
  /** Run the room's timers and persist (which also sets the next alarm). */
  run(): Promise<void>;
  setAlarm(at: number): Promise<void>;
  report(err: unknown): void;
  now(): number;
}

/**
 * One alarm firing. The alarm that woke us is used up, and normally the save after the tick sets
 * the next one. If the tick or the save throws, nothing would set it, and turn timers and bots
 * would stop until someone sent a message. So a failure re-arms with a growing delay: retried, but
 * never in a tight loop when the same error keeps happening. Returns the new failure count.
 */
export async function runAlarm(deps: AlarmDeps, failures: number): Promise<number> {
  try {
    await deps.run();
    return 0;
  } catch (err) {
    deps.report(err);
    const next = failures + 1;
    try {
      await deps.setAlarm(deps.now() + alarmRetryDelay(next));
    } catch (e) {
      deps.report(e);
    }
    return next;
  }
}
