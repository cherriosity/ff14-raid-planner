import { describe, expect, it } from 'vitest';
import { createElement, createPage, createPlan } from './factory';
import { clonePage, clonePlan, collectAssetIds, moveItem, moveLayer } from './ops';
import { ElementSchema, ExportFileSchema, PlanSchema } from './schema';
import { localBounds, toWorld } from './geometry';
import type { NewElementSpec } from './factory';

const ALL_SPECS: NewElementSpec[] = [
  { type: 'arena', shape: 'circle' },
  { type: 'arena', shape: 'square' },
  { type: 'arena', shape: 'rect' },
  { type: 'enemy', kind: 'boss' },
  { type: 'enemy', kind: 'clone' },
  { type: 'enemy', kind: 'enemy' },
  ...(['MT', 'ST', 'H1', 'H2', 'D1', 'D2', 'D3', 'D4'] as const).map((role) => ({ type: 'role' as const, role })),
  ...(['A', 'B', 'C', 'D', '1', '2', '3', '4'] as const).map((mark) => ({ type: 'waymark' as const, mark })),
  ...(['circle', 'fan', 'line', 'donut', 'rect'] as const).map((shape) => ({ type: 'aoe' as const, shape })),
  { type: 'zone', kind: 'safe' },
  { type: 'zone', kind: 'danger' },
  { type: 'arrow', head: true },
  { type: 'arrow', head: false },
  { type: 'text' },
  { type: 'image', assetId: 'a1', width: 100, height: 50 },
];

describe('factory', () => {
  it('所有元素類型都通過 schema 驗證且有有效邊界', () => {
    for (const spec of ALL_SPECS) {
      const el = createElement(spec);
      expect(ElementSchema.safeParse(el).success, JSON.stringify(spec)).toBe(true);
      const b = localBounds(el);
      expect(b.w).toBeGreaterThan(0);
      expect(b.h).toBeGreaterThan(0);
    }
  });

  it('新戰術板通過 schema 驗證', () => {
    const plan = createPlan({ name: 't', duty: 'd', patch: 'p', strategy: 's' });
    expect(PlanSchema.safeParse(plan).success).toBe(true);
    expect(plan.pages).toHaveLength(1);
  });
});

describe('ops', () => {
  it('moveItem 移動元素', () => {
    const a = [1, 2, 3, 4];
    moveItem(a, 0, 2);
    expect(a).toEqual([2, 3, 1, 4]);
    moveItem(a, 3, 0);
    expect(a).toEqual([4, 2, 3, 1]);
    moveItem(a, 1, 99);
    expect(a).toEqual([4, 3, 1, 2]);
  });

  it('clonePage 產生新 id 且不影響原頁', () => {
    const page = createPage('p');
    page.elements.push(createElement({ type: 'text' }));
    const copy = clonePage(page);
    expect(copy.id).not.toBe(page.id);
    expect(copy.name).toBe('p 副本');
    copy.elements.forEach((e, i) => expect(e.id).not.toBe(page.elements[i].id));
    copy.elements[0].x = 1;
    expect(page.elements[0].x).not.toBe(1);
  });

  it('clonePlan 產生新 id 並保留圖片引用', () => {
    const plan = createPlan({ name: 'n', duty: '', patch: '', strategy: '' });
    plan.pages[0].background = { assetId: 'bg', opacity: 1 };
    plan.pages[0].elements.push(createElement({ type: 'image', assetId: 'img', width: 1, height: 1 }));
    const copy = clonePlan(plan);
    expect(copy.id).not.toBe(plan.id);
    expect(copy.pages[0].id).not.toBe(plan.pages[0].id);
    expect([...collectAssetIds(copy)].sort()).toEqual(['bg', 'img']);
  });

  it('moveLayer 調整圖層順序', () => {
    const page = createPage('p', false);
    const [a, b, c] = [1, 2, 3].map(() => createElement({ type: 'text' }));
    page.elements.push(a, b, c);
    moveLayer(page, a.id, 'front');
    expect(page.elements.map((e) => e.id)).toEqual([b.id, c.id, a.id]);
    moveLayer(page, a.id, 'down');
    expect(page.elements.map((e) => e.id)).toEqual([b.id, a.id, c.id]);
    moveLayer(page, c.id, 'back');
    expect(page.elements.map((e) => e.id)).toEqual([c.id, b.id, a.id]);
    moveLayer(page, c.id, 'down'); // 已在最底層
    expect(page.elements[0].id).toBe(c.id);
  });
});

describe('geometry', () => {
  it('toWorld 套用旋轉與縮放', () => {
    const el = { ...createElement({ type: 'text' }), x: 100, y: 100, rotation: 90, scale: 2 };
    const p = toWorld(el, 10, 0);
    expect(p.x).toBeCloseTo(100);
    expect(p.y).toBeCloseTo(120);
  });
});

describe('export schema', () => {
  it('驗證匯出檔格式', () => {
    const plan = createPlan({ name: 'n', duty: '', patch: '', strategy: '' });
    const file = { format: 'ff14-raid-planner', schemaVersion: 1, exportedAt: 0, plan, assets: [] };
    expect(ExportFileSchema.safeParse(file).success).toBe(true);
    expect(ExportFileSchema.safeParse({ ...file, plan: { ...plan, pages: [] } }).success).toBe(false);
  });
});
