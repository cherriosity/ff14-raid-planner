/** 戰術板管理：依副本／版本／打法分類瀏覽，新增、複製、重新命名、刪除、匯入、匯出。 */
import { useMemo, useState } from 'react';
import type { PlanSummary } from '../model/types';
import { Dialog } from '../shared/Dialog';
import { pickFiles } from '../storage/assets';
import { useEditor } from '../store/editorStore';
import { PlanMetaDialog } from './PlanMetaDialog';

export async function importPlanFromPicker() {
  const files = await pickFiles('.json,application/json', true);
  for (const f of files) await useEditor.getState().importFile(f);
}

export function PlanManagerDialog({ onClose }: { onClose: () => void }) {
  const library = useEditor((s) => s.library);
  const currentId = useEditor((s) => s.plan?.id);
  const [duty, setDuty] = useState('');
  const [patch, setPatch] = useState('');
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<PlanSummary | null>(null);
  const store = useEditor.getState();

  const duties = useMemo(() => [...new Set(library.map((p) => p.duty))], [library]);
  const patches = useMemo(
    () => [...new Set(library.filter((p) => !duty || p.duty === duty).map((p) => p.patch))],
    [library, duty],
  );
  const q = query.trim().toLowerCase();
  const filtered = library.filter(
    (p) =>
      (!duty || p.duty === duty) &&
      (!patch || p.patch === patch) &&
      (!q || [p.name, p.strategy, p.duty].some((s) => s.toLowerCase().includes(q))),
  );

  return (
    <Dialog title="戰術板管理" onClose={onClose} wide>
      <div className="manager-bar">
        <button className="primary" onClick={() => setCreating(true)}>
          ＋ 新增戰術板
        </button>
        <button onClick={() => void importPlanFromPicker()}>匯入 JSON</button>
        <span className="spacer" />
        <select value={duty} onChange={(e) => (setDuty(e.target.value), setPatch(''))}>
          <option value="">全部副本</option>
          {duties.map((d) => (
            <option key={d} value={d}>
              {d || '（未分類）'}
            </option>
          ))}
        </select>
        <select value={patch} onChange={(e) => setPatch(e.target.value)}>
          <option value="">全部版本</option>
          {patches.map((p) => (
            <option key={p} value={p}>
              {p || '（未填）'}
            </option>
          ))}
        </select>
        <input placeholder="搜尋名稱／打法" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {filtered.length === 0 ? (
        <p className="muted empty">{library.length === 0 ? '尚無戰術板，請新增或匯入。' : '沒有符合篩選條件的戰術板。'}</p>
      ) : (
        <table className="plan-table">
          <thead>
            <tr>
              <th>副本</th>
              <th>版本</th>
              <th>名稱</th>
              <th>攻略打法</th>
              <th>頁數</th>
              <th>最後修改</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => (
              <tr key={p.id} className={p.id === currentId ? 'current' : undefined}>
                <td>{p.duty || <span className="muted">（未分類）</span>}</td>
                <td>{p.patch}</td>
                <td>{p.name}</td>
                <td>{p.strategy}</td>
                <td>{p.pageCount}</td>
                <td className="muted">{new Date(p.updatedAt).toLocaleString('zh-TW')}</td>
                <td className="row-actions">
                  <button
                    className="small primary"
                    disabled={p.id === currentId}
                    onClick={() => void store.openPlan(p.id).then(onClose)}
                  >
                    {p.id === currentId ? '編輯中' : '開啟'}
                  </button>
                  <button className="small" onClick={() => setEditing(p)}>
                    重新命名
                  </button>
                  <button className="small" onClick={() => void store.duplicatePlan(p.id)}>
                    複製
                  </button>
                  <button className="small" onClick={() => void store.exportPlan(p.id)}>
                    匯出
                  </button>
                  <button
                    className="small danger"
                    onClick={() => {
                      if (confirm(`確定要刪除戰術板「${p.name}」嗎？此動作無法復原。\n（建議先匯出備份）`)) {
                        void store.deletePlan(p.id);
                      }
                    }}
                  >
                    刪除
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {creating && (
        <PlanMetaDialog
          title="新增戰術板"
          submitLabel="建立"
          initial={{ duty, patch }}
          onCancel={() => setCreating(false)}
          onSubmit={async (meta) => {
            await store.createPlan(meta);
            setCreating(false);
            onClose();
          }}
        />
      )}
      {editing && (
        <PlanMetaDialog
          title="編輯戰術板資訊"
          submitLabel="儲存"
          initial={editing}
          onCancel={() => setEditing(null)}
          onSubmit={async (meta) => {
            await store.updatePlanMeta(editing.id, meta);
            setEditing(null);
          }}
        />
      )}
    </Dialog>
  );
}
