/**
 * 時間軸解析：依頁面清單順序建立「時間格」(slot)，再依戰鬥時間與條件選擇決定要顯示的頁面。
 *
 * - 同一階段內，連續且顯示時間相同的頁面組成一個時間格，代表同一機制的不同條件版本。
 * - 沒有設定時間的頁面自成一格，只能手動翻到。
 * - 自動翻頁：目前時間 ≥ 顯示時間 − 提前秒數 的最後一格。
 */
import type { Page, Plan } from '../model/types';
import { evaluate, unresolvedVars, type Choices } from './conditions';

export const DEFAULT_PHASE_ID = 'phase-default';

export interface PhaseInfo {
  id: string;
  name: string;
}

export function phasesOf(plan: Plan): PhaseInfo[] {
  return plan.phases && plan.phases.length > 0 ? plan.phases : [{ id: DEFAULT_PHASE_ID, name: '全程' }];
}

export function pagePhaseId(plan: Plan, page: Page): string {
  const phases = phasesOf(plan);
  return phases.some((p) => p.id === page.phaseId) ? page.phaseId! : phases[0].id;
}

export interface Slot {
  /** 在該階段時間格中的索引 */
  index: number;
  phaseId: string;
  time: number | null;
  /** 此格的提前秒數（取格內頁面最大值） */
  leadIn: number;
  pages: Page[];
  /** 此格要請玩家選擇的變數 */
  asks: string[];
}

export function slotShowAt(slot: Slot): number | null {
  return slot.time === null ? null : Math.max(0, slot.time - slot.leadIn);
}

export function buildSlots(plan: Plan, phaseId: string): Slot[] {
  const slots: Slot[] = [];
  for (const page of plan.pages) {
    if (pagePhaseId(plan, page) !== phaseId) continue;
    const time = page.time ?? null;
    const last = slots[slots.length - 1];
    if (last && time !== null && last.time === time) {
      last.pages.push(page);
      last.leadIn = Math.max(last.leadIn, page.leadIn ?? 0);
      for (const a of page.asks ?? []) if (!last.asks.includes(a)) last.asks.push(a);
    } else {
      slots.push({
        index: slots.length,
        phaseId,
        time,
        leadIn: page.leadIn ?? 0,
        pages: [page],
        asks: [...(page.asks ?? [])],
      });
    }
  }
  return slots;
}

/** 依時間自動決定的時間格；尚未到第一格時回傳 -1 */
export function autoSlotIndex(slots: Slot[], t: number): number {
  let idx = -1;
  for (const s of slots) {
    const at = slotShowAt(s);
    if (at !== null && at <= t + 1e-9) idx = s.index;
  }
  return idx;
}

export type ResolveStatus =
  /** 恰好一頁成立 */
  | 'ok'
  /** 有尚未選擇的條件，無法決定 */
  | 'pending'
  /** 所有條件都已選擇，但沒有任何頁面成立 */
  | 'nomatch'
  /** 多頁同時成立（規則衝突） */
  | 'conflict'
  | 'empty';

export interface SlotResolution {
  status: ResolveStatus;
  page: Page | null;
  /** status = pending 時，需要玩家選擇的變數 */
  pendingVars: string[];
  /** status = conflict 時，同時成立的頁面 */
  matches: Page[];
}

export function resolveSlot(slot: Slot | undefined, choices: Choices): SlotResolution {
  if (!slot || slot.pages.length === 0) return { status: 'empty', page: null, pendingVars: [], matches: [] };
  const matches: Page[] = [];
  const pending = new Set<string>();
  for (const page of slot.pages) {
    const r = evaluate(page.when, choices);
    if (r === true) matches.push(page);
    else if (r === 'unknown') for (const v of unresolvedVars(page.when, choices)) pending.add(v);
  }
  // 只要還有未知的頁面，就不能確定結果（即使已有某頁成立，也可能是衝突），一律請玩家選擇
  if (pending.size > 0) return { status: 'pending', page: null, pendingVars: [...pending], matches };
  if (matches.length === 1) return { status: 'ok', page: matches[0], pendingVars: [], matches };
  if (matches.length === 0) return { status: 'nomatch', page: null, pendingVars: [], matches };
  return { status: 'conflict', page: matches[0], pendingVars: [], matches };
}

/** 顯示用的時間格名稱：已決定的頁面名稱，否則取第一頁名稱 */
export function slotLabel(slot: Slot | undefined, choices: Choices): string {
  if (!slot) return '';
  const r = resolveSlot(slot, choices);
  return (r.page ?? slot.pages[0]).name;
}

/** 依（階段順序、顯示時間）穩定排序頁面；沒有時間的頁面排在該階段最後。可在 Immer draft 上執行。 */
export function sortPagesByTime(plan: Plan): void {
  const order = new Map(phasesOf(plan).map((p, i) => [p.id, i]));
  const keyed = plan.pages.map((page, i) => ({
    page,
    i,
    ph: order.get(pagePhaseId(plan, page)) ?? 0,
    t: page.time ?? Infinity,
  }));
  keyed.sort((a, b) => a.ph - b.ph || a.t - b.t || a.i - b.i);
  plan.pages = keyed.map((k) => k.page);
}

export interface ManualNav {
  /** 手動翻到的時間格 */
  index: number;
  /** 手動翻頁當下的自動時間格；自動時間格改變後即恢復自動翻頁 */
  autoAt: number;
}

export function displayedSlotIndex(slots: Slot[], autoIdx: number, manual: ManualNav | null): number {
  if (slots.length === 0) return -1;
  const base = manual && manual.autoAt === autoIdx ? manual.index : autoIdx;
  return Math.min(slots.length - 1, Math.max(0, base));
}
