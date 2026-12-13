/**
 * 引擎測試。測試資料使用使用者提供的範例規則（分身出現順序），僅存在於測試中，不屬於核心程式。
 */
import { describe, expect, it } from 'vitest';
import { createPage, createPlan } from '../model/factory';
import type { Page, Plan } from '../model/types';
import type { ConditionExpr } from '../model/schema';
import { elapsed, initialClock, pauseClock, setClock, shiftClock, startClock } from './clock';
import { evaluate, unresolvedVars } from './conditions';
import { formatTime, parseTime } from './time';
import { autoSlotIndex, buildSlots, displayedSlotIndex, resolveSlot, sortPagesByTime } from './timeline';
import { validatePlan } from './validate';
import { computeView } from '../store/battleStore';

const is = (v: string, o: string): ConditionExpr => ({ op: 'is', var: v, option: o });

function page(name: string, time: number | null, extra: Partial<Page> = {}): Page {
  return { ...createPage(name, false), time, ...extra };
}

/** 使用者範例：分身出現順序（正點先出／斜點先出） */
function examplePlan(): Plan {
  const plan = createPlan({ name: '範例', duty: '', patch: '', strategy: '' });
  plan.variables = [
    {
      id: 'order',
      name: '分身出現順序',
      options: [
        { id: 'cardinal', label: '正點先出' },
        { id: 'intercard', label: '斜點先出' },
      ],
    },
  ];
  plan.pages = [
    page('開場站位', 0),
    page('分身出現', 20, { asks: ['order'] }),
    page('第一次分攤：MT 組 A、ST 組 B', 35, { when: is('order', 'cardinal') }),
    page('第一次分攤：MT 組 4、ST 組 3', 35, { when: is('order', 'intercard') }),
    page('第二次分攤：MT 組 4、ST 組 3', 50, { when: is('order', 'cardinal') }),
    page('第二次分攤：MT 組 A、ST 組 B', 50, { when: is('order', 'intercard') }),
  ];
  return plan;
}

describe('time', () => {
  it('格式化與解析', () => {
    expect(formatTime(0)).toBe('00:00');
    expect(formatTime(95)).toBe('01:35');
    expect(formatTime(95.25, true)).toBe('01:35.3');
    expect(parseTime('1:30')).toBe(90);
    expect(parseTime('90')).toBe(90);
    expect(parseTime('01:30.5')).toBe(90.5);
    expect(parseTime('1:75')).toBeNull();
    expect(parseTime('abc')).toBeNull();
  });
});

describe('clock', () => {
  it('開始、暫停、繼續、偏移、校正', () => {
    let c = startClock(initialClock, 1000);
    expect(elapsed(c, 6000)).toBe(5);
    c = pauseClock(c, 6000);
    expect(elapsed(c, 99999)).toBe(5);
    c = startClock(c, 10000);
    expect(elapsed(c, 12000)).toBe(7);
    c = shiftClock(c, -2, 12000);
    expect(elapsed(c, 12000)).toBe(5);
    c = setClock(c, 30, 12000);
    expect(elapsed(c, 13000)).toBe(31);
  });
});

describe('conditions（三值邏輯）', () => {
  const a = is('x', '1');
  const b = is('y', '1');
  it('未選擇時為 unknown，不猜測', () => {
    expect(evaluate(a, {})).toBe('unknown');
    expect(evaluate({ op: 'not', item: a }, {})).toBe('unknown');
    expect(unresolvedVars({ op: 'and', items: [a, b] }, { x: '1' })).toEqual(['y']);
  });
  it('AND / OR / NOT', () => {
    expect(evaluate({ op: 'and', items: [a, b] }, { x: '1', y: '1' })).toBe(true);
    expect(evaluate({ op: 'and', items: [a, b] }, { x: '2' })).toBe(false); // 一個 false 即可確定
    expect(evaluate({ op: 'and', items: [a, b] }, { x: '1' })).toBe('unknown');
    expect(evaluate({ op: 'or', items: [a, b] }, { x: '1' })).toBe(true); // 一個 true 即可確定
    expect(evaluate({ op: 'or', items: [a, b] }, { x: '2' })).toBe('unknown');
    expect(evaluate({ op: 'not', item: a }, { x: '2' })).toBe(true);
    expect(evaluate(null, {})).toBe(true);
  });
});

describe('timeline', () => {
  it('同時間連續頁面組成一個時間格', () => {
    const plan = examplePlan();
    const slots = buildSlots(plan, 'phase-default');
    expect(slots.map((s) => s.pages.length)).toEqual([1, 1, 2, 2]);
    expect(slots[1].asks).toEqual(['order']);
  });

  it('依時間與提前秒數自動翻頁', () => {
    const plan = examplePlan();
    plan.pages[1].leadIn = 3;
    const slots = buildSlots(plan, 'phase-default');
    expect(autoSlotIndex(slots, 0)).toBe(0);
    expect(autoSlotIndex(slots, 16.9)).toBe(0);
    expect(autoSlotIndex(slots, 17)).toBe(1);
    expect(autoSlotIndex(slots, 35)).toBe(2);
    expect(autoSlotIndex(slots, 999)).toBe(3);
  });

  it('上一個機制過後 N 秒就切到下一格，但不晚於原本時間', () => {
    const plan = examplePlan();
    const base = buildSlots(plan, 'phase-default');
    const slots = buildSlots(plan, 'phase-default', { afterPrev: 1 });
    expect(slots[0].showAt).toBe(base[0].showAt);
    for (let i = 1; i < slots.length; i++) {
      expect(slots[i].showAt).toBe(Math.min(base[i].showAt!, slots[i - 1].time! + 1));
      expect(autoSlotIndex(slots, slots[i - 1].time! + 1)).toBe(i);
    }
  });

  it('手動翻頁在自動時間格改變後恢復自動', () => {
    expect(displayedSlotIndex([{} as never, {} as never, {} as never], 0, { index: 2, autoAt: 0 })).toBe(2);
    expect(displayedSlotIndex([{} as never, {} as never, {} as never], 1, { index: 2, autoAt: 0 })).toBe(1);
  });

  it('使用者範例：條件決定分攤頁面，並跨頁保留', () => {
    const plan = examplePlan();
    const slots = buildSlots(plan, 'phase-default');
    expect(resolveSlot(slots[2], {}).status).toBe('pending');
    expect(resolveSlot(slots[2], {}).pendingVars).toEqual(['order']);

    const cardinal = { order: 'cardinal' };
    expect(resolveSlot(slots[2], cardinal).page?.name).toBe('第一次分攤：MT 組 A、ST 組 B');
    expect(resolveSlot(slots[3], cardinal).page?.name).toBe('第二次分攤：MT 組 4、ST 組 3');

    const intercard = { order: 'intercard' };
    expect(resolveSlot(slots[2], intercard).page?.name).toBe('第一次分攤：MT 組 4、ST 組 3');
    expect(resolveSlot(slots[3], intercard).page?.name).toBe('第二次分攤：MT 組 A、ST 組 B');
  });

  it('戰鬥檢視：到達要求選擇的頁面時提示選擇', () => {
    const plan = examplePlan();
    const base = { clock: setClock(initialClock, 21, 0), phaseId: null, manual: null, now: 0 };
    expect(computeView(plan, { ...base, choices: {} }).prompts).toEqual(['order']);
    expect(computeView(plan, { ...base, choices: { order: 'cardinal' } }).prompts).toEqual([]);
    const at36 = { ...base, clock: setClock(initialClock, 36, 0) };
    const v = computeView(plan, { ...at36, choices: {} }, { afterPrev: null });
    expect(v.resolution.status).toBe('pending');
    expect(v.prompts).toEqual(['order']);
    expect(v.next?.time).toBe(50);
    expect(v.remaining).toBe(14);
  });

  it('依時間排序（穩定）', () => {
    const plan = examplePlan();
    plan.pages.reverse();
    sortPagesByTime(plan);
    expect(plan.pages.map((p) => p.time)).toEqual([0, 20, 35, 35, 50, 50]);
  });
});

describe('匯出格式完整性', () => {
  it('含條件、階段、校正規則、元素條件與歸屬的戰術板經 schema 驗證後完全相同（不遺漏欄位）', async () => {
    const { ExportFileSchema } = await import('../model/schema');
    const { createElement } = await import('../model/factory');
    const plan = examplePlan();
    plan.phases = [
      { id: 'p1', name: '第一階段' },
      { id: 'p2', name: '第二階段' },
    ];
    plan.pages[0].phaseId = 'p1';
    plan.pages[0].background = { assetId: 'bg', opacity: 0.5 };
    plan.pages[2].elements.push({ ...createElement({ type: 'arrow', head: true }), when: is('order', 'cardinal'), owner: 'MT' });
    plan.syncRules = [{ id: 's', name: 'n', match: 'm', regex: true, time: 12, phaseId: 'p2', once: false }];
    const file = { format: 'ff14-raid-planner', schemaVersion: 1, exportedAt: 1, plan, assets: [] };
    const parsed = ExportFileSchema.parse(JSON.parse(JSON.stringify(file)));
    expect(parsed).toEqual(JSON.parse(JSON.stringify(file)));
  });
});

describe('validate', () => {
  it('使用者範例沒有錯誤', () => {
    expect(validatePlan(examplePlan()).filter((i) => i.level === 'error')).toEqual([]);
  });

  it('偵測衝突與缺漏', () => {
    const plan = examplePlan();
    plan.pages[3].when = is('order', 'cardinal'); // 兩頁都是正點先出
    const issues = validatePlan(plan);
    expect(issues.some((i) => i.level === 'error' && i.message.includes('同時成立'))).toBe(true);
    expect(issues.some((i) => i.level === 'warning' && i.message.includes('沒有任何頁面成立'))).toBe(true);
  });

  it('偵測引用已刪除的變數', () => {
    const plan = examplePlan();
    plan.variables = [];
    expect(validatePlan(plan).some((i) => i.message.includes('已刪除'))).toBe(true);
  });
});
