/**
 * 使用者偏好（不屬於戰術板）：個人職位、視角、戰鬥模式顯示設定、快捷鍵、視窗大小位置。
 * 存於 IndexedDB，並透過 BroadcastChannel 在編輯器與戰鬥視窗之間同步。
 */
import { create } from 'zustand';
import type { Role } from '../model/types';
import type { DpsKind } from '../model/roles';
import { getPref, setPref } from '../storage/db';
import { channel } from './channel';

export const HOTKEY_ACTIONS = {
  prev: '上一頁',
  next: '下一頁',
  startPause: '開始／暫停計時',
  reset: '重置戰鬥',
  back1: '時間 −1 秒',
  fwd1: '時間 +1 秒',
  choose1: '選擇條件選項 1',
  choose2: '選擇條件選項 2',
  choose3: '選擇條件選項 3',
  choose4: '選擇條件選項 4',
  fixChoice: '開啟條件修正',
} as const;
export type HotkeyAction = keyof typeof HOTKEY_ACTIONS;

export const DEFAULT_HOTKEYS: Record<HotkeyAction, string> = {
  prev: 'Ctrl+Alt+ArrowLeft',
  next: 'Ctrl+Alt+ArrowRight',
  startPause: 'Ctrl+Alt+Space',
  reset: 'Ctrl+Alt+R',
  back1: 'Ctrl+Alt+ArrowDown',
  fwd1: 'Ctrl+Alt+ArrowUp',
  choose1: 'Ctrl+Alt+1',
  choose2: 'Ctrl+Alt+2',
  choose3: 'Ctrl+Alt+3',
  choose4: 'Ctrl+Alt+4',
  fixChoice: 'Ctrl+Alt+C',
};

export interface OverlayPrefs {
  planId: string | null;
  showTime: boolean;
  showPage: boolean;
  showMechanic: boolean;
  showNext: boolean;
  /** 上一個機制時間過後幾秒就切到下一張圖；null＝只依各頁的提前秒數 */
  switchAfterPrev: number | null;
  /** 背景不透明度 0～1（只影響背景色，不影響戰術圖與文字） */
  bgOpacity: number;
  /** 視窗位置與大小（瀏覽器彈出視窗用；OverlayPlugin 下由 ACT 管理） */
  width: number;
  height: number;
  left: number | null;
  top: number | null;
  /** 鎖定操作：隱藏所有非必要控制項，只保留條件按鈕與上／下頁 */
  locked: boolean;
  hotkeys: Record<HotkeyAction, string>;
  /** 一般瀏覽器中是否以 WebSocket 連線 ACT（在 ACT overlay 內一律連線） */
  actEnabled: boolean;
  actWsUrl: string;
}

export interface UserPrefs {
  myRole: Role | null;
  /** 近戰／遠程 DPS；null＝依慣例（D1/D2 近戰、D3/D4 遠程） */
  myDpsKind: DpsKind | null;
  personal: boolean;
  othersOpacity: number;
  overlay: OverlayPrefs;
}

export const DEFAULT_PREFS: UserPrefs = {
  myRole: null,
  myDpsKind: null,
  personal: false,
  othersOpacity: 0.35,
  overlay: {
    planId: null,
    showTime: true,
    showPage: true,
    showMechanic: true,
    showNext: false,
    switchAfterPrev: 1,
    bgOpacity: 0.85,
    width: 240,
    height: 280,
    left: null,
    top: null,
    locked: false,
    hotkeys: DEFAULT_HOTKEYS,
    actEnabled: false,
    actWsUrl: 'ws://127.0.0.1:10501/ws',
  },
};

const KEY = 'userPrefs';

function merge(p: Partial<UserPrefs> | undefined): UserPrefs {
  return {
    ...DEFAULT_PREFS,
    ...p,
    overlay: {
      ...DEFAULT_PREFS.overlay,
      ...p?.overlay,
      hotkeys: { ...DEFAULT_HOTKEYS, ...p?.overlay?.hotkeys },
    },
  };
}

interface PrefsState extends UserPrefs {
  loaded: boolean;
  load(): Promise<void>;
  set(patch: Partial<Omit<UserPrefs, 'overlay'>>): void;
  setOverlay(patch: Partial<OverlayPrefs>): void;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;

export const usePrefs = create<PrefsState>()((set, get) => {
  function persist() {
    const { myRole, myDpsKind, personal, othersOpacity, overlay } = get();
    const prefs: UserPrefs = { myRole, myDpsKind, personal, othersOpacity, overlay };
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => void setPref(KEY, prefs), 300);
    channel()?.postMessage({ type: 'prefs', prefs });
  }

  channel()?.addEventListener('message', (e: MessageEvent) => {
    if (e.data?.type === 'prefs') set({ ...merge(e.data.prefs) });
  });

  return {
    ...DEFAULT_PREFS,
    loaded: false,
    async load() {
      const p = await getPref<Partial<UserPrefs>>(KEY);
      set({ ...merge(p), loaded: true });
    },
    set(patch) {
      set(patch);
      persist();
    },
    setOverlay(patch) {
      set((s) => ({ overlay: { ...s.overlay, ...patch } }));
      persist();
    },
  };
});

/** 把 KeyboardEvent 轉成「Ctrl+Alt+Shift+Key」格式 */
export function keyComboOf(e: KeyboardEvent): string | null {
  if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return null;
  const parts: string[] = [];
  if (e.ctrlKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  // 以 code 判斷數字與字母，避免 Shift/Alt 改變 key 值
  let key = e.key;
  if (/^Digit\d$/.test(e.code)) key = e.code.slice(5);
  else if (/^Key[A-Z]$/.test(e.code)) key = e.code.slice(3);
  else if (key === ' ') key = 'Space';
  parts.push(key.length === 1 ? key.toUpperCase() : key);
  return parts.join('+');
}

/** 可能與遊戲操作衝突的快捷鍵（沒有 Ctrl/Alt 修飾鍵的單鍵，遊戲中多半已被使用） */
export function hotkeyWarning(combo: string): string | null {
  if (!combo) return null;
  if (!/(^|\+)(Ctrl|Alt)\+/.test(combo)) return '沒有 Ctrl 或 Alt 的按鍵很可能與遊戲操作衝突';
  return null;
}
