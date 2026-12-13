/** 編輯器播放列用的條件選擇列：列出所有變數，可選擇、修正、清除。 */
import type { Plan } from '../model/types';
import { useBattle } from '../store/battleStore';

export function ChoiceBar({ plan, prompts }: { plan: Plan; prompts: string[]; compact: boolean }) {
  const choices = useBattle((s) => s.choices);
  const { choose, clearChoice } = useBattle.getState();
  return (
    <div className="choice-bar">
      <span className="pb-label">條件</span>
      {(plan.variables ?? []).map((v) => (
        <span key={v.id} className={'choice-group' + (prompts.includes(v.id) ? ' prompt' : '')}>
          <span className="choice-name">{v.name}</span>
          {v.options.map((o) => (
            <button
              key={o.id}
              className={'small' + (choices[v.id] === o.id ? ' primary' : '')}
              onClick={() => choose(v.id, o.id)}
            >
              {o.label}
            </button>
          ))}
          {choices[v.id] !== undefined ? (
            <button className="small" onClick={() => clearChoice(v.id)} title="清除此選擇">
              ✕
            </button>
          ) : (
            <span className="muted">{prompts.includes(v.id) ? '← 需要選擇' : '未選擇'}</span>
          )}
        </span>
      ))}
    </div>
  );
}
