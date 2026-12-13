/** 純資料操作（可在 Immer draft 或一般物件上執行），不依賴 React。 */
import { newId } from './factory';
import type { BoardElement, Page, Plan } from './types';

export function moveItem<T>(arr: T[], from: number, to: number): void {
  if (from === to || from < 0 || from >= arr.length) return;
  const clamped = Math.max(0, Math.min(arr.length - 1, to));
  const [item] = arr.splice(from, 1);
  arr.splice(clamped, 0, item);
}

/** 複製元素並給予新 id。來源不可為 Immer draft。 */
export function cloneElement(el: BoardElement): BoardElement {
  return { ...structuredClone(el), id: newId() };
}

/** 複製頁面（含所有元素）並給予新 id。來源不可為 Immer draft。 */
export function clonePage(page: Page, nameSuffix = ' 副本'): Page {
  const copy = structuredClone(page);
  return {
    ...copy,
    id: newId(),
    name: page.name + nameSuffix,
    elements: copy.elements.map((e) => ({ ...e, id: newId() })),
  };
}

/** 複製整份戰術板。圖片資產共用同一個 assetId。 */
export function clonePlan(plan: Plan, now = Date.now()): Plan {
  return {
    ...structuredClone(plan),
    id: newId(),
    name: plan.name + ' 副本',
    pages: plan.pages.map((p) => clonePage(p, '')),
    createdAt: now,
    updatedAt: now,
  };
}

export type LayerMove = 'front' | 'back' | 'up' | 'down';

export function moveLayer(page: Page, elementId: string, move: LayerMove): void {
  const i = page.elements.findIndex((e) => e.id === elementId);
  if (i < 0) return;
  const last = page.elements.length - 1;
  const to = { front: last, back: 0, up: i + 1, down: i - 1 }[move];
  moveItem(page.elements, i, to);
}

export function findPage(plan: Plan, pageId: string | null): Page | undefined {
  return plan.pages.find((p) => p.id === pageId);
}

export function findElement(
  plan: Plan,
  pageId: string | null,
  elementId: string | null,
): BoardElement | undefined {
  return findPage(plan, pageId)?.elements.find((e) => e.id === elementId);
}

/** 戰術板所引用的所有圖片資產 id。 */
export function collectAssetIds(plan: Plan): Set<string> {
  const ids = new Set<string>();
  for (const page of plan.pages) {
    if (page.background) ids.add(page.background.assetId);
    for (const el of page.elements) if (el.type === 'image') ids.add(el.assetId);
  }
  return ids;
}
