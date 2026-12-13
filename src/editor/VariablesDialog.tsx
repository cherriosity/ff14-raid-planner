/** 條件變數管理：建立變數與選項（選項文字＝戰鬥模式按鈕文字）。 */
import { referencedVars } from '../engine/conditions';
import { newId } from '../model/factory';
import { moveItem } from '../model/ops';
import type { Plan } from '../model/types';
import { Dialog } from '../shared/Dialog';
import { useEditor } from '../store/editorStore';

function countUsage(plan: Plan, varId: string): number {
  let n = 0;
  for (const p of plan.pages) {
    if (referencedVars(p.when).has(varId) || p.asks?.includes(varId)) n++;
    for (const e of p.elements) if (referencedVars(e.when).has(varId)) n++;
  }
  return n;
}

export function VariablesDialog({ onClose }: { onClose: () => void }) {
  const plan = useEditor((s) => s.plan);
  if (!plan) return null;
  const vars = plan.variables ?? [];
  const update = useEditor.getState().update;

  const addVar = () =>
    update((p) => {
      p.variables = [
        ...(p.variables ?? []),
        {
          id: newId(),
          name: `條件 ${(p.variables?.length ?? 0) + 1}`,
          options: [
            { id: newId(), label: '選項 1' },
            { id: newId(), label: '選項 2' },
          ],
        },
      ];
    });

  return (
    <Dialog title="條件變數" onClose={onClose} wide>
      <p className="hint">
        條件變數代表戰鬥中由玩家判斷的隨機機制（例如某機制的出現順序）。每個選項的文字會成為戰鬥模式中的按鈕文字。
        選擇會在整場戰鬥中保留，重置戰鬥時清除。
      </p>
      {vars.length === 0 && <p className="muted empty">尚未建立任何條件變數。</p>}
      <div className="var-list">
        {vars.map((v, vi) => {
          const usage = countUsage(plan, v.id);
          return (
            <div key={v.id} className="var-card">
              <div className="var-head">
                <input
                  className="var-name"
                  value={v.name}
                  placeholder="變數名稱"
                  onChange={(e) => update((p) => void (p.variables![vi].name = e.target.value), `var-name-${v.id}`)}
                />
                <span className="muted">使用於 {usage} 處</span>
                <button
                  className="small danger"
                  onClick={() => {
                    const msg = usage
                      ? `「${v.name}」正被 ${usage} 處使用，刪除後這些條件會失效（可用復原還原）。確定刪除？`
                      : `確定刪除「${v.name}」？`;
                    if (confirm(msg)) update((p) => void p.variables!.splice(vi, 1));
                  }}
                >
                  刪除變數
                </button>
              </div>
              <ol className="option-list">
                {v.options.map((o, oi) => (
                  <li key={o.id}>
                    <input
                      value={o.label}
                      placeholder="按鈕文字"
                      onChange={(e) =>
                        update((p) => void (p.variables![vi].options[oi].label = e.target.value), `opt-${o.id}`)
                      }
                    />
                    <button className="small" disabled={oi === 0} onClick={() => update((p) => moveItem(p.variables![vi].options, oi, oi - 1))}>
                      ↑
                    </button>
                    <button
                      className="small"
                      disabled={oi === v.options.length - 1}
                      onClick={() => update((p) => moveItem(p.variables![vi].options, oi, oi + 1))}
                    >
                      ↓
                    </button>
                    <button
                      className="small danger"
                      disabled={v.options.length <= 1}
                      title={v.options.length <= 1 ? '至少需要一個選項' : '刪除選項'}
                      onClick={() => update((p) => void p.variables![vi].options.splice(oi, 1))}
                    >
                      ✕
                    </button>
                  </li>
                ))}
              </ol>
              <button
                className="small"
                onClick={() => update((p) => void p.variables![vi].options.push({ id: newId(), label: `選項 ${v.options.length + 1}` }))}
              >
                ＋ 新增選項
              </button>
            </div>
          );
        })}
      </div>
      <div className="form-actions">
        <button className="primary" onClick={addVar}>
          ＋ 新增條件變數
        </button>
      </div>
    </Dialog>
  );
}
