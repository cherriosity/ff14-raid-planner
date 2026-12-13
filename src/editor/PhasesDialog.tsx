/** 戰鬥階段管理：每個階段各自從 0 秒計時。 */
import { DEFAULT_PHASE_ID, pagePhaseId, phasesOf } from '../engine/timeline';
import { newId } from '../model/factory';
import { moveItem } from '../model/ops';
import { Dialog } from '../shared/Dialog';
import { useEditor } from '../store/editorStore';

export function PhasesDialog({ onClose }: { onClose: () => void }) {
  const plan = useEditor((s) => s.plan);
  if (!plan) return null;
  const update = useEditor.getState().update;
  const phases = phasesOf(plan);
  const explicit = !!plan.phases?.length;

  function addPhase() {
    update((p) => {
      if (!p.phases?.length) {
        // 從單一階段轉為多階段：既有頁面歸入第一階段
        const first = { id: newId(), name: '第一階段' };
        p.phases = [first];
        for (const page of p.pages) page.phaseId = first.id;
      }
      p.phases.push({ id: newId(), name: `第${['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'][p.phases.length] ?? p.phases.length + 1}階段` });
    });
  }

  function removePhase(i: number) {
    const ph = phases[i];
    const count = plan!.pages.filter((pg) => pagePhaseId(plan!, pg) === ph.id).length;
    const target = phases[i === 0 ? 1 : 0];
    if (count && !confirm(`「${ph.name}」中有 ${count} 頁，刪除後這些頁面會移到「${target.name}」。確定刪除？`)) return;
    update((p) => {
      for (const page of p.pages) if (pagePhaseId(p, page) === ph.id) page.phaseId = target.id;
      p.phases!.splice(i, 1);
      if (p.phases!.length === 1) {
        // 只剩一個階段時回到單一階段模式
        delete p.phases;
        for (const page of p.pages) delete page.phaseId;
      }
    });
  }

  return (
    <Dialog title="戰鬥階段" onClose={onClose}>
      <p className="hint">每個階段的頁面時間都從該階段開始時的 0 秒計算。轉階段時可在戰鬥模式手動切換，或由 ACT 事件切換。</p>
      <ol className="option-list">
        {phases.map((ph, i) => (
          <li key={ph.id}>
            <span className="muted">{i + 1}.</span>
            {explicit ? (
              <input value={ph.name} onChange={(e) => update((p) => void (p.phases![i].name = e.target.value), `phase-${ph.id}`)} />
            ) : (
              <span>{ph.name}（單一階段）</span>
            )}
            <span className="muted">{plan.pages.filter((pg) => pagePhaseId(plan, pg) === ph.id).length} 頁</span>
            {explicit && (
              <>
                <button className="small" disabled={i === 0} onClick={() => update((p) => moveItem(p.phases!, i, i - 1))}>
                  ↑
                </button>
                <button className="small" disabled={i === phases.length - 1} onClick={() => update((p) => moveItem(p.phases!, i, i + 1))}>
                  ↓
                </button>
                <button className="small danger" onClick={() => removePhase(i)}>
                  ✕
                </button>
              </>
            )}
          </li>
        ))}
      </ol>
      <div className="form-actions">
        <button className="primary" onClick={addPhase}>
          ＋ 新增階段
        </button>
      </div>
      {phases[0].id === DEFAULT_PHASE_ID && <p className="hint">目前為單一階段。新增階段後，現有頁面會歸入第一階段。</p>}
    </Dialog>
  );
}
