/** 同源視窗之間的同步頻道（編輯器 ↔ 戰鬥視窗）。不支援時回傳 null。 */
let ch: BroadcastChannel | null | undefined;

export function channel(): BroadcastChannel | null {
  if (ch === undefined) {
    ch = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('ff14-raid-planner') : null;
    // Node（測試環境）中避免頻道讓程序無法結束
    (ch as unknown as { unref?: () => void } | null)?.unref?.();
  }
  return ch;
}

export type ChannelMessage = { type: 'prefs'; prefs: unknown } | { type: 'plan-saved'; planId: string };
