/**
 * 條件運算（三值邏輯）：true / false / unknown。
 * 變數尚未選擇時結果為 unknown，呼叫端必須顯示明確提示，絕不猜測。
 */
import type { ConditionExpr } from '../model/schema';

export type Tri = true | false | 'unknown';
/** 變數 id → 已選擇的選項 id */
export type Choices = Readonly<Record<string, string | undefined>>;

export function evaluate(expr: ConditionExpr | null | undefined, choices: Choices): Tri {
  if (!expr) return true;
  switch (expr.op) {
    case 'is': {
      const v = choices[expr.var];
      return v === undefined ? 'unknown' : v === expr.option;
    }
    case 'not': {
      const r = evaluate(expr.item, choices);
      return r === 'unknown' ? 'unknown' : !r;
    }
    case 'and': {
      let unknown = false;
      for (const item of expr.items) {
        const r = evaluate(item, choices);
        if (r === false) return false;
        if (r === 'unknown') unknown = true;
      }
      return unknown ? 'unknown' : true;
    }
    case 'or': {
      let unknown = false;
      for (const item of expr.items) {
        const r = evaluate(item, choices);
        if (r === true) return true;
        if (r === 'unknown') unknown = true;
      }
      return unknown ? 'unknown' : false;
    }
  }
}

/** 運算式中引用的所有變數 id */
export function referencedVars(expr: ConditionExpr | null | undefined, out = new Set<string>()): Set<string> {
  if (!expr) return out;
  if (expr.op === 'is') out.add(expr.var);
  else if (expr.op === 'not') referencedVars(expr.item, out);
  else for (const i of expr.items) referencedVars(i, out);
  return out;
}

/** 結果為 unknown 時，造成未知的（尚未選擇的）變數 id */
export function unresolvedVars(expr: ConditionExpr | null | undefined, choices: Choices): string[] {
  return [...referencedVars(expr)].filter((v) => choices[v] === undefined);
}
