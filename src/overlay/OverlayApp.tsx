/**
 * 極簡戰鬥模式（Compact Overlay）。
 * 核心原則：只在玩家需要資訊時提供資訊，只在玩家需要操作時提供按鈕。
 *
 * 版面規則：戰術圖固定填滿整個視窗（等比例、不裁切）；所有文字、按鈕、條件選擇
 * 都是絕對定位的覆蓋層，出現或消失都不會改變戰術圖的大小與位置。
 */
import './overlay.css';
import { useEffect, useState } from 'react';
import type { DEFAULT_VIEW } from '../render/ElementView';
import { PageSvg, VIEWBOX } from '../render/PageView';
import { formatTime } from '../engine/time';
import { phasesOf, slotLabel } from '../engine/timeline';
import { describeChoice } from '../engine/describe';
import { useBattle, useBattleTicker, useBattleView } from '../store/battleStore';
import { usePrefs } from '../store/prefsStore';
import { useOverlayPlan } from './useOverlayPlan';
import { useOverlayHotkeys } from './useOverlayHotkeys';
import { useRememberWindow } from './useRememberWindow';
import { OverlaySettings } from './OverlaySettings';
import { ChoicePrompt, FixChoicesPanel } from './ChoicePanels';
import { useActConnection } from './useActConnection';
import { isInsideOverlayPlugin } from '../events/overlayplugin';

function Message({ text, sub }: { text: string; sub?: string }) {
  return (
    <svg viewBox={VIEWBOX} preserveAspectRatio="xMidYMid meet" width="100%" height="100%">
      <text x={500} y={sub ? 470 : 500} textAnchor="middle" dominantBaseline="central" fill="#dfe4ec" fontSize={64} fontWeight={700}>
        {text}
      </text>
      {sub && (
        <text x={500} y={560} textAnchor="middle" dominantBaseline="central" fill="#8a94a6" fontSize={44}>
          {sub}
        </text>
      )}
    </svg>
  );
}

export function OverlayApp() {
  const prefs = usePrefs();
  const o = prefs.overlay;
  const { plan, library, loaded, reload } = useOverlayPlan();
  const view = useBattleView(plan);
  const choices = useBattle((s) => s.choices);
  const running = useBattle((s) => s.clock.running);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [fixOpen, setFixOpen] = useState(false);
  const actOn = isInsideOverlayPlugin() || o.actEnabled;
  const act = useActConnection(actOn, o.actWsUrl, plan);

  useBattleTicker();
  useRememberWindow();
  useOverlayHotkeys(plan, view, fixOpen, setFixOpen);

  useEffect(() => {
    void usePrefs.getState().load();
    document.title = '戰鬥模式 - FF14 Raid Planner';
  }, []);

  // 切換戰術板時重置戰鬥狀態
  useEffect(() => {
    useBattle.getState().reset();
  }, [plan?.id]);

  const b = useBattle.getState();
  const bg = `rgba(18, 20, 24, ${o.bgOpacity})`;
  const vars = plan?.variables ?? [];
  const chosen = vars.filter((v) => choices[v.id] !== undefined);

  let board: React.ReactNode;
  if (!loaded) board = null;
  else if (!plan) board = <Message text="尚無戰術板" sub="請在設定中匯入" />;
  else if (!view || view.resolution.status === 'empty') board = <Message text="此階段沒有頁面" />;
  else if (view.resolution.status === 'pending') {
    board = <Message text="請選擇條件" sub={view.resolution.pendingVars.map((v) => vars.find((x) => x.id === v)?.name ?? '').join('、')} />;
  } else if (view.resolution.status === 'nomatch') board = <Message text="無對應頁面" sub="請確認條件選擇" />;
  else {
    const viewOpts: typeof DEFAULT_VIEW = {
      mode: 'battle',
      choices,
      myRole: prefs.myRole,
      dpsKind: prefs.myDpsKind,
      personal: prefs.personal,
      othersOpacity: prefs.othersOpacity,
    };
    board = <PageSvg page={view.resolution.page!} view={viewOpts} transparent />;
  }

  const phases = plan ? phasesOf(plan) : [];
  const showPrompt = !!view && view.prompts.length > 0 && !fixOpen && !settingsOpen;

  return (
    <div className={'ov-root' + (o.locked ? ' locked' : '')} style={{ background: bg }}>
      <div className="ov-board">{board}</div>

      {/* 資訊（可各自隱藏） */}
      {view && (o.showTime || o.showPage || o.showMechanic || o.showNext) && (
        <div className="ov-info">
          {(o.showTime || o.showPage) && (
            <div>
              {o.showTime && <span className={running ? 'ov-time' : 'ov-time paused'}>{formatTime(view.t)}</span>}
              {o.showPage && view.slots.length > 0 && (
                <span className="ov-page">
                  {view.displayIndex + 1}/{view.slots.length}
                  {view.manual && '＊'}
                </span>
              )}
            </div>
          )}
          {o.showMechanic && view.slot && <div className="ov-mech">{slotLabel(view.slot, choices)}</div>}
          {o.showNext && view.next && (
            <div className="ov-next">
              → {slotLabel(view.next, choices)}
              {view.remaining !== null && ` ${Math.max(0, Math.ceil(view.remaining))}s`}
            </div>
          )}
        </div>
      )}

      {/* 連線狀態：只在異常時顯示 */}
      {actOn && act.status !== 'connected' && act.status !== 'unavailable' && (
        <div className="ov-act-warn" title={act.detail}>
          ACT {act.status === 'connecting' ? '連線中' : '未連線'}
        </div>
      )}
      {view?.resolution.status === 'conflict' && <div className="ov-act-warn">條件衝突</div>}

      {/* 上／下一頁：常駐但很小 */}
      {plan && (
        <>
          <button className="ov-nav prev" onClick={() => b.step(plan, -1)} aria-label="上一頁">
            ◀
          </button>
          <button className="ov-nav next" onClick={() => b.step(plan, 1)} aria-label="下一頁">
            ▶
          </button>
        </>
      )}

      {/* 已選條件：小標籤，點擊可修正 */}
      {chosen.length > 0 && !showPrompt && !fixOpen && (
        <button className="ov-chip" onClick={() => setFixOpen(true)} title="點擊修正條件">
          {chosen.map((v) => describeChoice(vars, v.id, choices[v.id]).split('：')[1]).join('・')}
        </button>
      )}

      {/* 滑鼠移入才顯示的控制項 */}
      {!o.locked && plan && (
        <div className="ov-hover">
          {running ? (
            <button onClick={b.pause} title="暫停">⏸</button>
          ) : (
            <button onClick={b.start} title="開始／繼續">▶</button>
          )}
          <button onClick={b.reset} title="重置（清除條件）">⟲</button>
          <button onClick={() => b.shift(-1)} title="時間 −1 秒">−1</button>
          <button onClick={() => b.shift(1)} title="時間 +1 秒">+1</button>
          {phases.length > 1 && view && (
            // ACT overlay 內無法展開下拉選單，改為點一下切到下一個階段
            <button
              onClick={() => {
                const i = phases.findIndex((p) => p.id === view.phaseId);
                b.setPhase(phases[(i + 1) % phases.length].id);
              }}
              title="切換到下一個戰鬥階段"
            >
              {phases.find((p) => p.id === view.phaseId)?.name ?? '階段'} ▸
            </button>
          )}
          {vars.length > 0 && <button onClick={() => setFixOpen(true)} title="條件">⚑</button>}
          <button onClick={() => setSettingsOpen(true)} title="設定">⚙</button>
        </div>
      )}
      {(o.locked || !plan) && (
        <button className="ov-gear-min" onClick={() => setSettingsOpen(true)} title="設定">
          ⚙
        </button>
      )}

      {showPrompt && plan && <ChoicePrompt plan={plan} varIds={view!.prompts} />}
      {fixOpen && plan && <FixChoicesPanel plan={plan} onClose={() => setFixOpen(false)} />}
      {settingsOpen && (
        <OverlaySettings plan={plan} library={library} act={act} onReload={reload} onClose={() => setSettingsOpen(false)} />
      )}
    </div>
  );
}
