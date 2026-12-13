/** 頁面列表中每頁的時間軸／條件摘要 */
import { describeCondition } from '../engine/describe';
import { formatTime } from '../engine/time';
import { pagePhaseId, phasesOf } from '../engine/timeline';
import type { Page } from '../model/types';
import { useEditor } from '../store/editorStore';

export function PageItemInfo({ page }: { page: Page }) {
  const plan = useEditor((s) => s.plan);
  if (!plan) return null;
  const phases = phasesOf(plan);
  const phase = phases.find((p) => p.id === pagePhaseId(plan, page));
  const parts: string[] = [];
  if (phases.length > 1 && phase) parts.push(phase.name);
  return (
    <div className="page-meta">
      {parts.length > 0 && <span className="tag">{parts.join(' ')}</span>}
      {page.time != null ? (
        <span className="tag time">
          {formatTime(page.time)}
          {page.leadIn ? ` (-${page.leadIn}s)` : ''}
        </span>
      ) : (
        <span className="tag muted">手動</span>
      )}
      {page.when && (
        <span className="tag cond" title={describeCondition(page.when, plan.variables ?? [])}>
          條件
        </span>
      )}
      {(page.asks?.length ?? 0) > 0 && <span className="tag ask">選擇</span>}
    </div>
  );
}
