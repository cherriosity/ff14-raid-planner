/** 戰鬥視窗的條件選擇：需要時才出現的大按鈕，以及修正已選條件的面板。皆為覆蓋層。 */
import type { Plan } from '../model/types';
import { useBattle } from '../store/battleStore';

/** 需要選擇時出現；選擇後立即切換戰術圖，並因不再需要而自動收起 */
export function ChoicePrompt({ plan, varIds }: { plan: Plan; varIds: string[] }) {
  const choose = useBattle((s) => s.choose);
  const v = plan.variables?.find((x) => x.id === varIds[0]);
  if (!v) return null;
  return (
    <div className="ov-prompt" role="dialog" aria-label={v.name}>
      <div className="ov-prompt-title">{v.name}</div>
      <div className="ov-prompt-buttons">
        {v.options.map((o, i) => (
          <button key={o.id} onClick={() => choose(v.id, o.id)} title={`快捷鍵：選擇條件選項 ${i + 1}`}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** 修正已選條件 */
export function FixChoicesPanel({ plan, onClose }: { plan: Plan; onClose: () => void }) {
  const choices = useBattle((s) => s.choices);
  const { choose, clearChoice } = useBattle.getState();
  return (
    <div className="ov-sheet" role="dialog" aria-label="條件">
      <div className="ov-sheet-head">
        <span>條件</span>
        <button onClick={onClose}>✕</button>
      </div>
      {(plan.variables ?? []).map((v) => (
        <div key={v.id} className="ov-fix-var">
          <div className="ov-fix-name">{v.name}</div>
          <div className="ov-prompt-buttons">
            {v.options.map((o) => (
              <button
                key={o.id}
                className={choices[v.id] === o.id ? 'selected' : undefined}
                onClick={() => {
                  choose(v.id, o.id);
                  onClose();
                }}
              >
                {o.label}
              </button>
            ))}
          </div>
          {choices[v.id] !== undefined && (
            <button className="ov-link" onClick={() => clearChoice(v.id)}>
              清除此選擇
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
