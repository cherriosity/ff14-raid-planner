/** 使用者自訂的時間校正規則比對（純函式）。 */
import type { z } from 'zod';
import type { SyncRuleSchema } from '../model/schema';
import type { BattleEvent } from './types';

export type SyncRule = z.infer<typeof SyncRuleSchema>;

export function ruleMatches(rule: SyncRule, rawLine: string): boolean {
  if (!rule.match) return false;
  if (!rule.regex) return rawLine.includes(rule.match);
  try {
    return new RegExp(rule.match).test(rawLine);
  } catch {
    return false;
  }
}

export function regexError(rule: SyncRule): string | null {
  if (!rule.regex) return null;
  try {
    new RegExp(rule.match);
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

/** 回傳第一條符合的規則產生的事件；fired 記錄本場已觸發的 once 規則 */
export function matchSyncRules(rules: SyncRule[], rawLine: string, fired: Set<string>): BattleEvent | null {
  for (const r of rules) {
    if (r.once && fired.has(r.id)) continue;
    if (ruleMatches(r, rawLine)) {
      if (r.once) fired.add(r.id);
      return { type: 'sync', time: r.time, phaseId: r.phaseId ?? undefined };
    }
  }
  return null;
}
