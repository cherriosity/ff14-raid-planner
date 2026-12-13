/**
 * 內部戰鬥事件。引擎只認得這些事件；模擬器與未來的 ACT Adapter 都轉譯成這組事件。
 * 這些名稱是本程式自訂的，不是 ACT / OverlayPlugin 的事件名稱。
 */
export type BattleEvent =
  /** 戰鬥開始：清除條件、從 0 秒開始計時 */
  | { type: 'combatStart' }
  /** 滅團：重置戰術板（清除條件、計時歸零並停止） */
  | { type: 'wipe' }
  /** 戰鬥結束：停止計時 */
  | { type: 'combatEnd' }
  /** 時間校正：把目前階段時間設為 time 秒（可同時切換階段） */
  | { type: 'sync'; time: number; phaseId?: string }
  /** 轉階段：切換到指定階段並從 0 秒開始 */
  | { type: 'phase'; phaseId: string };

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'unavailable';

/** 事件來源介面（模擬器、ACT 等） */
export interface BattleEventSource {
  readonly name: string;
  connect(emit: (e: BattleEvent) => void, onStatus: (s: ConnectionStatus, detail?: string) => void): void;
  disconnect(): void;
}
