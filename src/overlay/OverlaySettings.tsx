/** 戰鬥視窗設定（覆蓋層）。 */
import { useEffect, useState } from 'react';
import { isInsideOverlayPlugin } from '../events/overlayplugin';
import { ROLES } from '../model/schema';
import type { Plan, PlanSummary, Role } from '../model/types';
import { pickFiles } from '../storage/assets';
import { importAsNewPlan } from '../storage/io';
import {
  DEFAULT_HOTKEYS,
  HOTKEY_ACTIONS,
  hotkeyWarning,
  keyComboOf,
  usePrefs,
  type HotkeyAction,
} from '../store/prefsStore';
import { selectOverlayPlan } from './useOverlayPlan';
import type { ActState } from './useActConnection';
import { DpsKindSelect } from '../shared/DpsKindSelect';

const STATUS_LABEL = { connected: '已連線', connecting: '連線中', disconnected: '未連線', unavailable: '未啟用' } as const;

function HotkeyRow({ action }: { action: HotkeyAction }) {
  const combo = usePrefs((s) => s.overlay.hotkeys[action]);
  const [recording, setRecording] = useState(false);
  useEffect(() => {
    if (!recording) return;
    const on = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') return setRecording(false);
      const c = keyComboOf(e);
      if (!c) return;
      const hk = usePrefs.getState().overlay.hotkeys;
      usePrefs.getState().setOverlay({ hotkeys: { ...hk, [action]: c } });
      setRecording(false);
    };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  }, [recording, action]);
  const warn = hotkeyWarning(combo);
  const hk = usePrefs.getState().overlay.hotkeys;
  const dup = combo && (Object.keys(hk) as HotkeyAction[]).some((k) => k !== action && hk[k] === combo);
  return (
    <div className="ov-hk-row">
      <span>{HOTKEY_ACTIONS[action]}</span>
      <button data-recording-hotkey={recording ? '' : undefined} onClick={() => setRecording(!recording)}>
        {recording ? '請按下按鍵…' : combo || '（未設定）'}
      </button>
      <button
        title="清除"
        onClick={() => usePrefs.getState().setOverlay({ hotkeys: { ...usePrefs.getState().overlay.hotkeys, [action]: '' } })}
      >
        ✕
      </button>
      {(warn || dup) && <small className="ov-warn">{dup ? '與其他動作重複' : warn}</small>}
    </div>
  );
}

export function OverlaySettings(props: {
  plan: Plan | null;
  library: PlanSummary[];
  act: ActState;
  onReload: () => Promise<void>;
  onClose: () => void;
}) {
  const p = usePrefs();
  const o = p.overlay;
  const [msg, setMsg] = useState('');
  const inOverlay = isInsideOverlayPlugin();

  async function importJson() {
    const files = await pickFiles('.json,application/json', false);
    if (!files[0]) return;
    try {
      const plan = await importAsNewPlan(await files[0].text());
      selectOverlayPlan(plan.id);
      await props.onReload();
      setMsg(`已匯入「${plan.name}」`);
    } catch (e) {
      setMsg('匯入失敗：' + (e as Error).message);
    }
  }

  return (
    <div className="ov-sheet ov-settings" role="dialog" aria-label="設定">
      <div className="ov-sheet-head">
        <span>戰鬥模式設定</span>
        <button onClick={props.onClose}>✕</button>
      </div>

      <section>
        <label>
          戰術板
          <select
            value={props.plan?.id ?? ''}
            onChange={(e) => {
              selectOverlayPlan(e.target.value);
              void props.onReload();
            }}
          >
            {props.library.length === 0 && <option value="">（尚無）</option>}
            {props.library.map((x) => (
              <option key={x.id} value={x.id}>
                {[x.duty, x.name, x.strategy].filter(Boolean).join('｜')}
              </option>
            ))}
          </select>
        </label>
        <button onClick={() => void importJson()}>匯入 JSON</button>
        {msg && <small>{msg}</small>}
      </section>

      <section>
        <label>
          我的職位
          <select value={p.myRole ?? ''} onChange={(e) => p.set({ myRole: (e.target.value || null) as Role | null })}>
            <option value="">未設定</option>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
        <DpsKindSelect />
        <label className="ov-check">
          <input type="checkbox" checked={p.personal} disabled={!p.myRole} onChange={(e) => p.set({ personal: e.target.checked })} />
          個人視角（高亮自己、淡化其他職位）
        </label>
        {p.personal && (
          <label>
            其他職位透明度 {Math.round(p.othersOpacity * 100)}%
            <input type="range" min={0} max={100} value={Math.round(p.othersOpacity * 100)} onChange={(e) => p.set({ othersOpacity: Number(e.target.value) / 100 })} />
          </label>
        )}
      </section>

      <section>
        <div className="ov-sec-title">顯示</div>
        {(
          [
            ['showTime', '戰鬥時間'],
            ['showPage', '頁碼'],
            ['showMechanic', '機制名稱'],
            ['showNext', '下一個機制與倒數'],
          ] as const
        ).map(([k, label]) => (
          <label key={k} className="ov-check">
            <input type="checkbox" checked={o[k]} onChange={(e) => p.setOverlay({ [k]: e.target.checked })} />
            {label}
          </label>
        ))}
        <label>
          背景不透明度 {Math.round(o.bgOpacity * 100)}%
          <input type="range" min={0} max={100} value={Math.round(o.bgOpacity * 100)} onChange={(e) => p.setOverlay({ bgOpacity: Number(e.target.value) / 100 })} />
        </label>
        <label className="ov-check">
          <input type="checkbox" checked={o.locked} onChange={(e) => p.setOverlay({ locked: e.target.checked })} />
          鎖定操作（只保留上／下頁與條件按鈕，避免誤觸）
        </label>
      </section>

      <section>
        <div className="ov-sec-title">快捷鍵</div>
        <small className="ov-muted">點擊按鈕後按下新按鍵（Esc 取消）。建議搭配 Ctrl 或 Alt，避免與遊戲衝突。網頁只有在此視窗取得焦點時才收得到按鍵。</small>
        {(Object.keys(HOTKEY_ACTIONS) as HotkeyAction[]).map((a) => (
          <HotkeyRow key={a} action={a} />
        ))}
        <button onClick={() => p.setOverlay({ hotkeys: DEFAULT_HOTKEYS })}>恢復預設快捷鍵</button>
      </section>

      <section>
        <div className="ov-sec-title">ACT 連線</div>
        {inOverlay ? (
          <small className="ov-muted">正在 ACT OverlayPlugin 中執行，會自動連線。</small>
        ) : (
          <>
            <label className="ov-check">
              <input type="checkbox" checked={o.actEnabled} onChange={(e) => p.setOverlay({ actEnabled: e.target.checked })} />
              以 WebSocket 連線 ACT（需在 ACT 啟動 OverlayPlugin WSServer）
            </label>
            <label>
              WebSocket 網址
              <input value={o.actWsUrl} onChange={(e) => p.setOverlay({ actWsUrl: e.target.value.trim() })} />
            </label>
          </>
        )}
        <div>
          狀態：<b>{STATUS_LABEL[props.act.status]}</b> {props.act.detail && <small className="ov-muted">{props.act.detail}</small>}
        </div>
        {props.act.lastEvent && <small className="ov-muted">最近事件：{props.act.lastEvent}</small>}
        <small className="ov-muted">連線中斷時，所有手動操作（計時、翻頁、條件、校正）照常可用。</small>
      </section>

      <section>
        <div className="ov-sec-title">視窗</div>
        <small className="ov-muted">
          {inOverlay
            ? '視窗大小、位置、置頂、滑鼠穿透與鎖定位置請在 ACT 的 OverlayPlugin 設定中調整。'
            : `目前大小 ${o.width}×${o.height}，會自動記住大小與位置。無邊框、置頂與滑鼠穿透需在 ACT OverlayPlugin 中使用。`}
        </small>
      </section>
    </div>
  );
}
