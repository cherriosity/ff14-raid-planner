/**
 * 條件規則檢查：列舉所有條件選擇組合，找出衝突與缺漏。
 * - 錯誤：引用已刪除的變數／選項；同一機制在某組合下有多頁同時成立（衝突）。
 * - 警告：同一機制在某組合下沒有任何頁面成立（缺漏）；變數沒有選項；頁面時間順序顛倒。
 */
import type { ConditionExpr } from '../model/schema';
import type { Plan } from '../model/types';
import { describeChoice } from './describe';
import { evaluate, referencedVars } from './conditions';
import { formatTime } from './time';
import { buildSlots, phasesOf } from './timeline';

export interface Issue {
  level: 'error' | 'warning';
  message: string;
  pageId?: string;
}

const MAX_COMBOS = 4096;

function brokenRefs(expr: ConditionExpr | null | undefined, plan: Plan): string[] {
  const out: string[] = [];
  const walk = (e: ConditionExpr) => {
    if (e.op === 'is') {
      const v = plan.variables?.find((x) => x.id === e.var);
      if (!v) out.push('引用了已刪除的條件變數');
      else if (!v.options.some((o) => o.id === e.option)) out.push(`「${v.name}」引用了已刪除的選項`);
    } else if (e.op === 'not') walk(e.item);
    else e.items.forEach(walk);
  };
  if (expr) walk(expr);
  return out;
}

/** 列舉 varIds 的所有選項組合 */
function combos(plan: Plan, varIds: string[]): Record<string, string>[] | null {
  let result: Record<string, string>[] = [{}];
  for (const id of varIds) {
    const v = plan.variables?.find((x) => x.id === id);
    if (!v) continue;
    const next: Record<string, string>[] = [];
    for (const c of result) for (const o of v.options) next.push({ ...c, [id]: o.id });
    if (next.length > MAX_COMBOS) return null;
    result = next;
  }
  return result;
}

export function validatePlan(plan: Plan): Issue[] {
  const issues: Issue[] = [];
  const vars = plan.variables ?? [];

  for (const v of vars) {
    if (!v.name.trim()) issues.push({ level: 'warning', message: '有條件變數沒有名稱' });
    if (v.options.some((o) => !o.label.trim())) issues.push({ level: 'warning', message: `「${v.name}」有選項沒有按鈕文字` });
  }

  for (const page of plan.pages) {
    for (const m of brokenRefs(page.when, plan)) issues.push({ level: 'error', message: `頁面「${page.name}」：${m}`, pageId: page.id });
    for (const a of page.asks ?? []) {
      if (!vars.some((v) => v.id === a)) issues.push({ level: 'error', message: `頁面「${page.name}」要求選擇的變數已被刪除`, pageId: page.id });
    }
    for (const el of page.elements) {
      for (const m of brokenRefs(el.when, plan)) {
        issues.push({ level: 'error', message: `頁面「${page.name}」的元素「${el.name}」：${m}`, pageId: page.id });
      }
    }
  }

  for (const phase of phasesOf(plan)) {
    const slots = buildSlots(plan, phase.id);
    let lastTime = -Infinity;
    for (const slot of slots) {
      if (slot.time !== null) {
        if (slot.time < lastTime) {
          issues.push({
            level: 'warning',
            message: `「${phase.name}」中頁面「${slot.pages[0].name}」(${formatTime(slot.time)}) 排在較晚時間的頁面之後，自動翻頁可能跳過它。可使用「依時間排序」。`,
            pageId: slot.pages[0].id,
          });
        }
        lastTime = Math.max(lastTime, slot.time);
      }
      const conditional = slot.pages.some((p) => p.when);
      if (!conditional && slot.pages.length <= 1) continue;
      const varIds = new Set<string>();
      for (const p of slot.pages) referencedVars(p.when, varIds);
      const list = combos(plan, [...varIds]);
      const label = `${slot.time !== null ? formatTime(slot.time) + ' ' : ''}「${slot.pages[0].name}」`;
      if (!list) {
        issues.push({ level: 'warning', message: `${label}：條件組合過多，略過檢查`, pageId: slot.pages[0].id });
        continue;
      }
      const reported = new Set<string>();
      for (const c of list) {
        const hits = slot.pages.filter((p) => evaluate(p.when, c) === true);
        const desc = Object.entries(c)
          .map(([k, o]) => describeChoice(vars, k, o))
          .join('、') || '任何情況';
        if (hits.length > 1) {
          const key = 'c' + hits.map((h) => h.id).join();
          if (reported.has(key)) continue;
          reported.add(key);
          issues.push({
            level: 'error',
            message: `${label}：在「${desc}」時，${hits.map((h) => `「${h.name}」`).join('與')}同時成立（衝突）`,
            pageId: hits[0].id,
          });
        } else if (hits.length === 0) {
          issues.push({
            level: 'warning',
            message: `${label}：在「${desc}」時沒有任何頁面成立，戰鬥中會顯示「無對應頁面」`,
            pageId: slot.pages[0].id,
          });
        }
      }
    }
  }
  return issues;
}
