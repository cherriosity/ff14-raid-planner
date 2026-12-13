/** ACT 時間校正規則：當 ACT 記錄行包含指定文字時，把時間設為指定秒數（可同時切換階段）。 */
import { useState } from 'react';
import { regexError, ruleMatches } from '../events/syncRules';
import { phasesOf } from '../engine/timeline';
import { newId } from '../model/factory';
import { Dialog } from '../shared/Dialog';
import { useEditor } from '../store/editorStore';
import { TimeField } from './TimeField';

export function SyncRulesDialog({ onClose }: { onClose: () => void }) {
  const plan = useEditor((s) => s.plan);
  const [sample, setSample] = useState('');
  if (!plan) return null;
  const update = useEditor.getState().update;
  const rules = plan.syncRules ?? [];
  const phases = phasesOf(plan);
  const multiPhase = !!plan.phases?.length;

  return (
    <Dialog title="ACT 時間校正規則" onClose={onClose} wide>
      <p className="hint">
        連上 ACT 後，戰鬥開始、滅團、戰鬥結束會自動處理。若要在特定事件發生時校正時間或切換階段，在此設定比對文字：
        當 ACT 的記錄行（network log 格式，以 | 分隔）包含此文字時，把時間設為指定秒數。比對文字請從你自己的 ACT 記錄中複製，本程式不內建任何技能 ID。
      </p>
      {rules.length === 0 && <p className="muted empty">尚未設定校正規則（不影響自動開始／滅團／結束）。</p>}
      {rules.map((r, i) => {
        const err = regexError(r);
        return (
          <div key={r.id} className="var-card">
            <div className="var-head">
              <input
                className="var-name"
                value={r.name}
                placeholder="規則名稱"
                onChange={(e) => update((p) => void (p.syncRules![i].name = e.target.value), `sync-name-${r.id}`)}
              />
              <button className="small danger" onClick={() => update((p) => void p.syncRules!.splice(i, 1))}>
                刪除
              </button>
            </div>
            <label className="field">
              <span>比對文字</span>
              <input
                className={err ? 'invalid' : undefined}
                value={r.match}
                placeholder="例：從 ACT 記錄複製的一段文字"
                onChange={(e) => update((p) => void (p.syncRules![i].match = e.target.value), `sync-match-${r.id}`)}
              />
            </label>
            {err && <small className="warn-text">正規表示式錯誤：{err}</small>}
            <div className="field-row">
              <label className="field check">
                <input type="checkbox" checked={r.regex} onChange={(e) => update((p) => void (p.syncRules![i].regex = e.target.checked))} />
                <span>正規表示式</span>
              </label>
              <label className="field check">
                <input type="checkbox" checked={r.once} onChange={(e) => update((p) => void (p.syncRules![i].once = e.target.checked))} />
                <span>每場只觸發一次</span>
              </label>
            </div>
            <TimeField label="設為時間" value={r.time} onChange={(v) => update((p) => void (p.syncRules![i].time = v ?? 0))} />
            {multiPhase && (
              <label className="field">
                <span>切換階段</span>
                <select
                  value={r.phaseId ?? ''}
                  onChange={(e) => update((p) => void (p.syncRules![i].phaseId = e.target.value || null))}
                >
                  <option value="">不切換</option>
                  {phases.map((ph) => (
                    <option key={ph.id} value={ph.id}>
                      {ph.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {sample && <small className={ruleMatches(r, sample) ? 'ok-text' : 'muted'}>{ruleMatches(r, sample) ? '✓ 符合測試文字' : '✗ 不符合測試文字'}</small>}
          </div>
        );
      })}
      <div className="form-actions">
        <button
          className="primary"
          onClick={() =>
            update((p) => {
              p.syncRules = [
                ...(p.syncRules ?? []),
                { id: newId(), name: `校正 ${(p.syncRules?.length ?? 0) + 1}`, match: '', regex: false, time: 0, phaseId: null, once: true },
              ];
            })
          }
        >
          ＋ 新增校正規則
        </button>
      </div>
      <label className="field">
        <span>測試文字</span>
        <input value={sample} placeholder="貼上一行 ACT 記錄，檢查規則是否符合" onChange={(e) => setSample(e.target.value)} />
      </label>
    </Dialog>
  );
}
