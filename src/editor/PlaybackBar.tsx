/** 下方：時間軸預覽與播放控制（模擬戰鬥）。 */
import { useEffect } from 'react';
import { formatTime } from '../engine/time';
import { phasesOf, slotLabel } from '../engine/timeline';
import { useBattle, useBattleTicker, useBattleView } from '../store/battleStore';
import { useEditor } from '../store/editorStore';
import { useUi } from '../store/uiStore';
import { ChoiceBar } from '../shared/ChoiceBar';

export function PlaybackBar() {
  const plan = useEditor((s) => s.plan);
  const pageId = useEditor((s) => s.pageId);
  const follow = useUi((s) => s.follow);
  const view = useBattleView(plan);
  const b = useBattle();
  useBattleTicker();

  const shownPageId = view?.resolution.page?.id ?? null;
  // 跟隨播放：編輯器切到時間軸目前的頁面
  useEffect(() => {
    if (follow && shownPageId && shownPageId !== useEditor.getState().pageId) {
      useEditor.getState().selectPage(shownPageId);
    }
  }, [follow, shownPageId]);

  if (!plan || !view) return null;
  const phases = phasesOf(plan);
  const vars = plan.variables ?? [];
  const running = b.clock.running;
  const started = running || view.t > 0;

  const statusText = {
    ok: '',
    pending: '尚未選擇條件，無法決定此機制的頁面',
    nomatch: '目前的條件選擇沒有對應的頁面',
    conflict: '多個頁面同時符合條件（規則衝突）',
    empty: '此階段沒有頁面',
  }[view.resolution.status];

  return (
    <footer className="playback">
      <div className="playback-row">
        <span className="pb-label">模擬戰鬥</span>
        {phases.length > 1 && (
          <select value={view.phaseId} onChange={(e) => b.setPhase(e.target.value)} title="切換戰鬥階段（該階段從 0 秒開始）">
            {phases.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
        {running ? (
          <button onClick={b.pause}>⏸ 暫停</button>
        ) : (
          <button className="primary" onClick={b.start}>
            ▶ {started ? '繼續' : '開始'}
          </button>
        )}
        <button onClick={b.reset} title="計時歸零、清除條件選擇、回到第一階段">
          ⟲ 重置
        </button>
        <span className="pb-time">{formatTime(view.t, true)}</span>
        <button className="small" onClick={() => b.shift(-5)}>−5s</button>
        <button className="small" onClick={() => b.shift(-1)}>−1s</button>
        <button className="small" onClick={() => b.shift(1)}>+1s</button>
        <button className="small" onClick={() => b.shift(5)}>+5s</button>
        <span className="sep" />
        <button onClick={() => b.step(plan, -1)} disabled={view.displayIndex <= 0}>
          ◀ 上一頁
        </button>
        <button onClick={() => b.step(plan, 1)} disabled={view.displayIndex >= view.slots.length - 1}>
          下一頁 ▶
        </button>
        <select
          value=""
          onChange={(e) => e.target.value !== '' && b.jumpTo(plan, Number(e.target.value))}
          title="跳轉到指定機制"
        >
          <option value="">跳轉到機制…</option>
          {view.slots.map((s) => (
            <option key={s.index} value={s.index}>
              {s.time !== null ? formatTime(s.time) : '手動'}　{slotLabel(s, b.choices)}
              {s.pages.length > 1 ? `（${s.pages.length} 個版本）` : ''}
            </option>
          ))}
        </select>
        <span className="spacer" />
        <label className="inline-check" title="播放時編輯器跟著切換到時間軸上的頁面，畫布以目前條件預覽">
          <input type="checkbox" checked={follow} onChange={(e) => useUi.getState().setFollow(e.target.checked)} />
          跟隨播放
        </label>
      </div>
      <div className="playback-row info">
        <span>
          目前：<b>{view.slot ? slotLabel(view.slot, b.choices) : '—'}</b>
          {view.manual && <span className="tag">手動翻頁</span>}
        </span>
        <span>
          下一個：<b>{view.next ? slotLabel(view.next, b.choices) : '—'}</b>
          {view.remaining !== null && <span className="muted">（{Math.max(0, view.remaining).toFixed(1)} 秒後）</span>}
        </span>
        {statusText && <span className="warn-text">{statusText}</span>}
        {shownPageId && shownPageId !== pageId && !follow && (
          <button className="small" onClick={() => useEditor.getState().selectPage(shownPageId)}>
            檢視目前頁面
          </button>
        )}
        <span className="spacer" />
        <span className="muted">模擬事件：</span>
        <button className="small" onClick={() => b.applyEvent({ type: 'combatStart' })}>開戰</button>
        <button className="small" onClick={() => b.applyEvent({ type: 'wipe' })}>滅團</button>
        <button className="small" onClick={() => b.applyEvent({ type: 'combatEnd' })}>戰鬥結束</button>
      </div>
      {vars.length > 0 && (
        <div className="playback-row">
          <ChoiceBar plan={plan} prompts={view.prompts} compact={false} />
        </div>
      )}
    </footer>
  );
}
