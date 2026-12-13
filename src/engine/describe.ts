/** 把條件運算式轉成中文描述，例如「分身出現順序 = 正點先出 且 不是（…）」 */
import type { ConditionExpr } from '../model/schema';

interface VarLike {
  id: string;
  name: string;
  options: { id: string; label: string }[];
}

export function describeCondition(expr: ConditionExpr | null | undefined, vars: VarLike[]): string {
  if (!expr) return '永遠';
  switch (expr.op) {
    case 'is': {
      const v = vars.find((x) => x.id === expr.var);
      const o = v?.options.find((x) => x.id === expr.option);
      return `${v?.name ?? '（已刪除的變數）'} = ${o?.label ?? '（已刪除的選項）'}`;
    }
    case 'not':
      return `不是（${describeCondition(expr.item, vars)}）`;
    case 'and':
    case 'or': {
      if (expr.items.length === 0) return expr.op === 'and' ? '（空的「全部符合」＝成立）' : '（空的「任一符合」＝不成立）';
      const joined = expr.items.map((i) => describeCondition(i, vars)).join(expr.op === 'and' ? ' 且 ' : ' 或 ');
      return expr.items.length > 1 ? `（${joined}）` : joined;
    }
  }
}

export function describeChoice(vars: VarLike[], varId: string, optionId: string | undefined): string {
  const v = vars.find((x) => x.id === varId);
  const o = v?.options.find((x) => x.id === optionId);
  return `${v?.name ?? varId}：${o?.label ?? '未選擇'}`;
}
