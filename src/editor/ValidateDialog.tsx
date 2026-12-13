import { validatePlan } from '../engine/validate';
import { Dialog } from '../shared/Dialog';
import { useEditor } from '../store/editorStore';

export function ValidateDialog({ onClose }: { onClose: () => void }) {
  const plan = useEditor((s) => s.plan);
  if (!plan) return null;
  const issues = validatePlan(plan);
  const errors = issues.filter((i) => i.level === 'error').length;
  return (
    <Dialog title="檢查條件規則" onClose={onClose} wide>
      {issues.length === 0 ? (
        <p className="ok-text">沒有發現衝突或缺漏。</p>
      ) : (
        <>
          <p>
            {errors} 個錯誤、{issues.length - errors} 個警告。點選項目可跳到該頁。
          </p>
          <ul className="issue-list">
            {issues.map((i, k) => (
              <li
                key={k}
                className={i.level}
                onClick={() => {
                  if (i.pageId) {
                    useEditor.getState().selectPage(i.pageId);
                    onClose();
                  }
                }}
              >
                <span className="issue-level">{i.level === 'error' ? '錯誤' : '警告'}</span>
                {i.message}
              </li>
            ))}
          </ul>
        </>
      )}
    </Dialog>
  );
}
