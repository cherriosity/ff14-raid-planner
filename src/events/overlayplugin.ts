/**
 * ACT OverlayPlugin 事件來源。
 *
 * 依據的官方資料（詳見 docs/ACT_INTEGRATION.md）：
 * - 連線方式與訊息格式：OverlayPlugin 的 common.js
 *   https://raw.githubusercontent.com/OverlayPlugin/OverlayPlugin/main/docs/assets/shared/common.js
 *   - 在 ACT overlay 內：等待 window.OverlayPluginApi.ready，設定 window.__OverlayCallback，
 *     以 OverlayPluginApi.callHandler(JSON 字串, callback) 呼叫。
 *   - 在一般瀏覽器：WebSocket（網址可用 ?OVERLAY_WS=ws://127.0.0.1:10501/ws 指定），
 *     傳送 {"call":"subscribe","events":[...]}，收到帶 type 欄位的事件物件。
 * - 事件：https://overlayplugin.github.io/OverlayPlugin/devs/event_types
 *   - LogLine：line（以 | 分割的陣列）、rawLine
 * - 記錄行格式：cactbot LogGuide https://github.com/OverlayPlugin/cactbot/blob/main/docs/LogGuide.md
 *   - 260 InCombat：260|timestamp|inACTCombat|inGameCombat|isACTChanged|isGameChanged
 *   - 33 ActorControl（Director）：33|timestamp|instance|command|data0..3
 *     40000005 = fade out (wipe)；4000000F = fade in（6.2 後的滅團判斷）；40000010 = 6.2 前的滅團；
 *     40000003 / 40000002 = victory
 *
 * 這裡不使用任何技能 ID；時間校正的觸發條件由使用者在戰術板中自行設定。
 */
import type { BattleEvent, BattleEventSource, ConnectionStatus } from './types';

interface OverlayPluginApi {
  ready: boolean;
  callHandler(msg: string, cb?: (data: string | null) => void): void;
}

declare global {
  interface Window {
    OverlayPluginApi?: OverlayPluginApi;
    __OverlayCallback?: (msg: unknown) => void;
  }
}

export function isInsideOverlayPlugin(): boolean {
  return typeof window !== 'undefined' && 'OverlayPluginApi' in window;
}

/** 與 common.js 相同的網址參數規則 */
export function wsUrlFromLocation(): string | null {
  const m = /[?&]OVERLAY_WS=([^&]+)/.exec(location.href);
  return m ? decodeURIComponent(m[1]) : null;
}

export interface LogLineHandler {
  (line: string[], rawLine: string): void;
}

const WIPE_COMMANDS = new Set(['40000005', '4000000F', '40000010']);
const VICTORY_COMMANDS = new Set(['40000003', '40000002']);

/** 把 LogLine 轉成內部戰鬥事件（純函式，可測試）。inGameCombat 狀態由呼叫端保存。 */
export function translateLogLine(
  line: string[],
  state: { inGameCombat: boolean | null },
): BattleEvent | null {
  const type = line[0];
  if (type === '260') {
    const inGame = line[3] === '1';
    const prev = state.inGameCombat;
    state.inGameCombat = inGame;
    if (prev === null) return null; // 第一次只記錄狀態
    if (inGame && !prev) return { type: 'combatStart' };
    if (!inGame && prev) return { type: 'combatEnd' };
    return null;
  }
  if (type === '33') {
    const command = (line[3] ?? '').toUpperCase();
    if (WIPE_COMMANDS.has(command)) return { type: 'wipe' };
    if (VICTORY_COMMANDS.has(command)) return { type: 'combatEnd' };
  }
  return null;
}

export class OverlayPluginSource implements BattleEventSource {
  readonly name = 'ACT OverlayPlugin';
  private ws: WebSocket | null = null;
  private stopped = false;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private readyPoll: ReturnType<typeof setInterval> | null = null;
  private combat = { inGameCombat: null as boolean | null };

  /**
   * @param wsUrl 一般瀏覽器時使用的 WebSocket 網址；在 ACT overlay 內忽略
   * @param onLogLine 每一行記錄（供使用者自訂的時間校正規則比對）
   */
  constructor(
    private wsUrl: string | null,
    private onLogLine?: LogLineHandler,
  ) {}

  private handle(msg: unknown, emit: (e: BattleEvent) => void) {
    const m = (typeof msg === 'string' ? safeParse(msg) : msg) as { type?: string; line?: unknown; rawLine?: unknown } | null;
    if (!m || m.type !== 'LogLine' || !Array.isArray(m.line)) return;
    const line = m.line as string[];
    const ev = translateLogLine(line, this.combat);
    if (ev) emit(ev);
    this.onLogLine?.(line, typeof m.rawLine === 'string' ? m.rawLine : line.join('|'));
  }

  connect(emit: (e: BattleEvent) => void, onStatus: (s: ConnectionStatus, detail?: string) => void): void {
    this.stopped = false;
    const subscribe = JSON.stringify({ call: 'subscribe', events: ['LogLine'] });

    if (isInsideOverlayPlugin()) {
      onStatus('connecting', '等待 OverlayPlugin');
      const tryReady = () => {
        const api = window.OverlayPluginApi;
        if (!api?.ready) return false;
        window.__OverlayCallback = (msg) => this.handle(msg, emit);
        api.callHandler(subscribe, () => undefined);
        onStatus('connected', 'ACT overlay');
        return true;
      };
      if (!tryReady()) {
        this.readyPoll = setInterval(() => {
          if (tryReady() && this.readyPoll) clearInterval(this.readyPoll);
        }, 300);
      }
      return;
    }

    const url = wsUrlFromLocation() ?? this.wsUrl;
    if (!url) {
      onStatus('unavailable', '未設定 WebSocket 網址');
      return;
    }
    const open = () => {
      if (this.stopped) return;
      onStatus('connecting', url);
      let ws: WebSocket;
      try {
        ws = new WebSocket(url);
      } catch (e) {
        onStatus('disconnected', (e as Error).message);
        return;
      }
      this.ws = ws;
      ws.onopen = () => {
        ws.send(subscribe);
        onStatus('connected', url);
      };
      ws.onmessage = (e) => this.handle(e.data, emit);
      ws.onclose = () => {
        this.ws = null;
        if (this.stopped) return;
        onStatus('disconnected', `${url}（每 3 秒重試）`);
        this.retry = setTimeout(open, 3000);
      };
    };
    open();
  }

  disconnect(): void {
    this.stopped = true;
    if (this.retry) clearTimeout(this.retry);
    if (this.readyPoll) clearInterval(this.readyPoll);
    this.ws?.close();
    this.ws = null;
    if (isInsideOverlayPlugin()) window.__OverlayCallback = undefined;
  }
}

function safeParse(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}
