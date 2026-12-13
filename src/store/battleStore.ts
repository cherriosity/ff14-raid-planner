/**
 * 戰鬥執行狀態：計時、目前階段、條件選擇、手動翻頁。
 * 編輯模式的預覽播放與戰鬥模式各自擁有一份（不同視窗即不同實例）。
 */
import { useEffect } from 'react';
import { create } from 'zustand';
import {
  elapsed,
  initialClock,
  pauseClock,
  setClock,
  shiftClock,
  startClock,
  type ClockState,
} from '../engine/clock';
import { unresolvedVars, type Choices } from '../engine/conditions';
import {
  autoSlotIndex,
  buildSlots,
  displayedSlotIndex,
  phasesOf,
  resolveSlot,
  slotShowAt,
  type ManualNav,
  type Slot,
  type TimingOptions,
  type SlotResolution,
} from '../engine/timeline';
import type { BattleEvent } from '../events/types';
import type { Plan } from '../model/types';
import { usePrefs } from './prefsStore';

export interface BattleState {
  clock: ClockState;
  /** 目前階段；null＝第一個階段 */
  phaseId: string | null;
  choices: Record<string, string>;
  manual: ManualNav | null;
  /** 最近一次更新的時間戳，用來觸發重新渲染 */
  now: number;

  tick(): void;
  start(): void;
  pause(): void;
  /** 重置戰鬥：計時歸零、清除條件、回到第一階段 */
  reset(): void;
  shift(delta: number): void;
  setTime(seconds: number): void;
  setPhase(phaseId: string): void;
  /** 跳到指定時間格（把計時設到該格顯示時間） */
  jumpTo(plan: Plan, slotIndex: number): void;
  /** 手動翻頁（暫時釘住，時間到下一格時恢復自動） */
  step(plan: Plan, delta: number): void;
  choose(varId: string, optionId: string): void;
  clearChoice(varId: string): void;
  applyEvent(e: BattleEvent): void;
}

const nowMs = () => performance.now();

export const useBattle = create<BattleState>()((set, get) => ({
  clock: initialClock,
  phaseId: null,
  choices: {},
  manual: null,
  now: nowMs(),

  tick: () => set({ now: nowMs() }),
  start: () => set((s) => ({ clock: startClock(s.clock, nowMs()), now: nowMs() })),
  pause: () => set((s) => ({ clock: pauseClock(s.clock, nowMs()), now: nowMs() })),
  reset: () => set({ clock: initialClock, phaseId: null, choices: {}, manual: null, now: nowMs() }),
  shift: (delta) => set((s) => ({ clock: shiftClock(s.clock, delta, nowMs()), manual: null, now: nowMs() })),
  setTime: (seconds) => set((s) => ({ clock: setClock(s.clock, Math.max(0, seconds), nowMs()), manual: null, now: nowMs() })),
  setPhase: (phaseId) =>
    set((s) => ({ phaseId, clock: setClock(s.clock, 0, nowMs()), manual: null, now: nowMs() })),

  jumpTo(plan, slotIndex) {
    const view = computeView(plan, get());
    const slot = view.slots[slotIndex];
    if (!slot) return;
    const at = slotShowAt(slot);
    if (at !== null) get().setTime(at);
    else set({ manual: { index: slotIndex, autoAt: view.autoIndex } });
  },

  step(plan, delta) {
    const view = computeView(plan, get());
    if (view.slots.length === 0) return;
    const index = Math.min(view.slots.length - 1, Math.max(0, view.displayIndex + delta));
    set({ manual: { index, autoAt: view.autoIndex }, now: nowMs() });
  },

  choose: (varId, optionId) => set((s) => ({ choices: { ...s.choices, [varId]: optionId } })),
  clearChoice: (varId) =>
    set((s) => {
      const choices = { ...s.choices };
      delete choices[varId];
      return { choices };
    }),

  applyEvent(e) {
    const s = get();
    switch (e.type) {
      case 'combatStart':
        s.reset();
        get().start();
        break;
      case 'wipe':
        s.reset();
        break;
      case 'combatEnd':
        s.pause();
        break;
      case 'sync':
        if (e.phaseId) set({ phaseId: e.phaseId });
        get().setTime(e.time);
        break;
      case 'phase':
        s.setPhase(e.phaseId);
        break;
    }
  },
}));

export interface BattleView {
  phaseId: string;
  phaseIndex: number;
  t: number;
  slots: Slot[];
  autoIndex: number;
  displayIndex: number;
  manual: boolean;
  slot: Slot | undefined;
  resolution: SlotResolution;
  next: Slot | undefined;
  /** 距離下一個機制（顯示時間）的秒數 */
  remaining: number | null;
  /** 目前需要玩家選擇的變數（此格的 asks 或條件尚未決定者），已去除已選擇者 */
  prompts: string[];
}

export function computeView(plan: Plan, s: Pick<BattleState, 'clock' | 'phaseId' | 'choices' | 'manual' | 'now'>,
  timing: TimingOptions = { afterPrev: usePrefs.getState().overlay.switchAfterPrev },
): BattleView {
  const phases = phasesOf(plan);
  const phaseIndex = Math.max(0, phases.findIndex((p) => p.id === s.phaseId));
  const phaseId = phases[phaseIndex].id;
  const t = elapsed(s.clock, s.now);
  const slots = buildSlots(plan, phaseId, timing);
  const autoIndex = autoSlotIndex(slots, t);
  const displayIndex = displayedSlotIndex(slots, autoIndex, s.manual);
  const manual = !!s.manual && s.manual.autoAt === autoIndex && s.manual.index !== Math.max(0, autoIndex);
  const slot = slots[displayIndex];
  const choices: Choices = s.choices;
  const resolution = resolveSlot(slot, choices);
  const next = slots.slice(displayIndex + 1).find((x) => x.time !== null);
  const remaining = next && next.time !== null ? next.time - t : null;
  const prompts = new Set<string>();
  for (const v of slot?.asks ?? []) if (choices[v] === undefined) prompts.add(v);
  for (const v of resolution.pendingVars) prompts.add(v);
  // 已決定頁面中，元素條件尚未決定者也需要提示
  for (const el of resolution.page?.elements ?? []) for (const v of unresolvedVars(el.when, choices)) prompts.add(v);
  return {
    phaseId,
    phaseIndex,
    t,
    slots,
    autoIndex,
    displayIndex,
    manual,
    slot,
    resolution,
    next,
    remaining,
    prompts: [...prompts].filter((v) => plan.variables?.some((x) => x.id === v)),
  };
}

export function useBattleView(plan: Plan | null): BattleView | null {
  const s = useBattle();
  usePrefs((p) => p.overlay.switchAfterPrev); // 設定改變時重新計算
  return plan ? computeView(plan, s) : null;
}

/** 計時中每 100ms 更新一次畫面 */
export function useBattleTicker() {
  const running = useBattle((s) => s.clock.running);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => useBattle.getState().tick(), 100);
    return () => clearInterval(id);
  }, [running]);
}