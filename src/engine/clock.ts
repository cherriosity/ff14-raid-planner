/**
 * 戰鬥計時器（不可變資料＋純函式，時間由呼叫端傳入，方便測試）。
 * elapsed = base + (running ? (now - startedAt) : 0)
 */
export interface ClockState {
  running: boolean;
  /** 已累積秒數（暫停時的值，或開始計時時的起點） */
  base: number;
  /** 開始/繼續時的時間戳（毫秒） */
  startedAt: number;
}

export const initialClock: ClockState = { running: false, base: 0, startedAt: 0 };

export function elapsed(c: ClockState, now: number): number {
  return c.base + (c.running ? (now - c.startedAt) / 1000 : 0);
}

export function startClock(c: ClockState, now: number): ClockState {
  return c.running ? c : { running: true, base: c.base, startedAt: now };
}

export function pauseClock(c: ClockState, now: number): ClockState {
  return c.running ? { running: false, base: elapsed(c, now), startedAt: 0 } : c;
}

export function resetClock(): ClockState {
  return initialClock;
}

/** 校正：設為指定秒數，保持原本的執行狀態 */
export function setClock(c: ClockState, seconds: number, now: number): ClockState {
  return { running: c.running, base: seconds, startedAt: now };
}

/** 偏移：加減秒數 */
export function shiftClock(c: ClockState, delta: number, now: number): ClockState {
  return setClock(c, elapsed(c, now) + delta, now);
}
