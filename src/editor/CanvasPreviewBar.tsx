/** 畫布上方的條件預覽：模擬條件選擇，檢查各條件下會顯示哪些元素。 */
import { useBattle } from '../store/battleStore';
import { useEditor } from '../store/editorStore';
import { useUi } from '../store/uiStore';

export function CanvasPreviewBar() {
  const vars = useEditor((s) => s.plan?.variables) ?? [];
  const preview = useUi((s) => s.preview);
  const follow = useUi((s) => s.follow);
  const battleStarted = useBattle((s) => s.clock.running || s.clock.base > 0);
  if (vars.length === 0) return null;
  if (follow && battleStarted) {
    return <div className="canvas-preview muted">畫布正以模擬戰鬥的條件選擇預覽（不成立的元素淡化顯示）</div>;
  }
  const setPreview = useUi.getState().setPreview;
  return (
    <div className="canvas-preview">
      <span className="muted">預覽條件：</span>
      {vars.map((v) => (
        <label key={v.id} className="inline-check">
          {v.name}
          <select
            value={preview?.[v.id] ?? ''}
            onChange={(e) => {
              const next = { ...(preview ?? {}) };
              if (e.target.value) next[v.id] = e.target.value;
              else delete next[v.id];
              setPreview(next);
            }}
          >
            <option value="">未選擇</option>
            {v.options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      ))}
      {preview ? (
        <button className="small" onClick={() => setPreview(null)}>
          關閉預覽（全部正常顯示）
        </button>
      ) : (
        <span className="muted">（未預覽：全部元素正常顯示）</span>
      )}
    </div>
  );
}
