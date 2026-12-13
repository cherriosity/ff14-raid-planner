/**
 * 編輯器狀態：目前戰術板、選取狀態、復原／重做、自動儲存、戰術板庫管理。
 *
 * 復原／重做採快照方式（Immer 結構共享，成本低）：
 * - update()：一次修改＝一筆歷史；相同 mergeKey 且間隔 < 1 秒會合併（例如連續輸入數字）。
 * - beginGesture() / live() / endGesture()：拖曳等連續操作只在結束時產生一筆歷史。
 */
import { create } from 'zustand';
import { produce } from 'immer';
import { clonePlan, collectAssetIds, findPage } from '../model/ops';
import { createPlan } from '../model/factory';
import type { Plan, PlanMeta, PlanSummary } from '../model/types';
import * as db from '../storage/db';
import { channel } from './channel';
import { buildExport, downloadJson, importAsNewPlan } from '../storage/io';

const HISTORY_LIMIT = 100;
const MERGE_WINDOW_MS = 1000;
const SAVE_DELAY_MS = 400;
const PREF_LAST_PLAN = 'lastPlanId';

export type SaveStatus = 'saved' | 'pending' | 'saving' | 'error';
export interface Notice {
  text: string;
  kind: 'info' | 'error';
  at: number;
}

type Recipe = (draft: Plan) => void;

export interface EditorState {
  ready: boolean;
  library: PlanSummary[];
  plan: Plan | null;
  pageId: string | null;
  selectedId: string | null;
  past: Plan[];
  future: Plan[];
  saveStatus: SaveStatus;
  notice: Notice | null;

  init(): Promise<void>;
  notify(text: string, kind?: Notice['kind']): void;

  // 戰術板庫
  openPlan(id: string): Promise<void>;
  createPlan(meta: PlanMeta): Promise<void>;
  duplicatePlan(id: string): Promise<void>;
  updatePlanMeta(id: string, meta: PlanMeta): Promise<void>;
  deletePlan(id: string): Promise<void>;
  importFile(file: File): Promise<void>;
  exportPlan(id: string): Promise<void>;
  flushSave(): Promise<void>;

  // 編輯
  update(recipe: Recipe, mergeKey?: string): void;
  beginGesture(): void;
  live(recipe: Recipe): void;
  endGesture(): void;
  undo(): void;
  redo(): void;
  selectPage(id: string): void;
  select(id: string | null): void;
}

function summarize(p: Plan): PlanSummary {
  return {
    id: p.id,
    name: p.name,
    duty: p.duty,
    patch: p.patch,
    strategy: p.strategy,
    updatedAt: p.updatedAt,
    pageCount: p.pages.length,
  };
}

function sortLibrary(list: PlanSummary[]): PlanSummary[] {
  return [...list].sort(
    (a, b) =>
      a.duty.localeCompare(b.duty, 'zh-Hant') ||
      a.patch.localeCompare(b.patch, 'zh-Hant') ||
      a.name.localeCompare(b.name, 'zh-Hant'),
  );
}

let lastMergeKey: string | null = null;
let lastMergeAt = 0;
let gestureBase: Plan | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let savePromise: Promise<void> = Promise.resolve();

export const useEditor = create<EditorState>()((set, get) => {
  /** 確保 pageId / selectedId 在資料變更後仍有效 */
  function fixSelection(plan: Plan) {
    const { pageId, selectedId } = get();
    const page = findPage(plan, pageId) ?? plan.pages[0];
    const keepSel = selectedId && page.elements.some((e) => e.id === selectedId);
    set({ pageId: page.id, selectedId: keepSel ? selectedId : null });
  }

  function scheduleSave() {
    set({ saveStatus: 'pending' });
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => void runSave(), SAVE_DELAY_MS);
  }

  function runSave(): Promise<void> {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = null;
    const plan = get().plan;
    if (!plan) return savePromise;
    savePromise = savePromise.then(async () => {
      const toSave = { ...plan, updatedAt: Date.now() };
      set({ saveStatus: 'saving' });
      try {
        await db.putPlan(toSave);
        channel()?.postMessage({ type: 'plan-saved', planId: toSave.id });
        const summary = summarize(toSave);
        set((s) => ({
          library: sortLibrary([...s.library.filter((p) => p.id !== plan.id), summary]),
          // 若儲存期間又有新修改，保持 pending
          saveStatus: saveTimer ? 'pending' : 'saved',
        }));
      } catch (e) {
        console.error(e);
        set({ saveStatus: 'error' });
        get().notify('自動儲存失敗：' + (e as Error).message, 'error');
      }
    });
    return savePromise;
  }

  function commit(prev: Plan, next: Plan, merge: boolean) {
    set((s) => ({
      plan: next,
      past: merge ? s.past : [...s.past, prev].slice(-HISTORY_LIMIT),
      future: [],
    }));
    fixSelection(next);
    scheduleSave();
  }

  async function gcAssets() {
    const used = new Set<string>();
    for (const p of await db.getAllPlans()) for (const id of collectAssetIds(p)) used.add(id);
    // 目前戰術板的復原歷史也可能引用圖片
    const { plan, past, future } = get();
    for (const p of [plan, ...past, ...future]) if (p) for (const id of collectAssetIds(p)) used.add(id);
    for (const id of await db.getAllAssetIds()) if (!used.has(id)) await db.deleteAsset(id);
  }

  return {
    ready: false,
    library: [],
    plan: null,
    pageId: null,
    selectedId: null,
    past: [],
    future: [],
    saveStatus: 'saved',
    notice: null,

    async init() {
      const plans = await db.getAllPlans();
      set({ library: sortLibrary(plans.map(summarize)) });
      const last = await db.getPref<string>(PREF_LAST_PLAN);
      const target = plans.find((p) => p.id === last) ?? plans[0];
      if (target) await get().openPlan(target.id);
      set({ ready: true });
    },

    notify(text, kind = 'info') {
      set({ notice: { text, kind, at: Date.now() } });
    },

    async flushSave() {
      if (saveTimer) await runSave();
      else await savePromise;
    },

    async openPlan(id) {
      await get().flushSave();
      const plan = await db.getPlan(id);
      if (!plan) {
        get().notify('找不到這份戰術板', 'error');
        return;
      }
      lastMergeKey = null;
      gestureBase = null;
      set({ plan, pageId: plan.pages[0].id, selectedId: null, past: [], future: [], saveStatus: 'saved' });
      await db.setPref(PREF_LAST_PLAN, id);
    },

    async createPlan(meta) {
      const plan = createPlan(meta);
      await db.putPlan(plan);
      set((s) => ({ library: sortLibrary([...s.library, summarize(plan)]) }));
      await get().openPlan(plan.id);
    },

    async duplicatePlan(id) {
      await get().flushSave();
      const src = await db.getPlan(id);
      if (!src) return;
      const copy = clonePlan(src);
      await db.putPlan(copy);
      set((s) => ({ library: sortLibrary([...s.library, summarize(copy)]) }));
      get().notify(`已複製為「${copy.name}」`);
    },

    async updatePlanMeta(id, meta) {
      if (get().plan?.id === id) {
        get().update((p) => {
          Object.assign(p, meta);
        });
        await get().flushSave();
        return;
      }
      const p = await db.getPlan(id);
      if (!p) return;
      const next = { ...p, ...meta, updatedAt: Date.now() };
      await db.putPlan(next);
      set((s) => ({ library: sortLibrary([...s.library.filter((x) => x.id !== id), summarize(next)]) }));
    },

    async deletePlan(id) {
      const isCurrent = get().plan?.id === id;
      if (isCurrent) {
        if (saveTimer) clearTimeout(saveTimer);
        saveTimer = null;
        await savePromise;
      }
      await db.deletePlan(id);
      const library = get().library.filter((p) => p.id !== id);
      set({ library });
      if (isCurrent) {
        set({ plan: null, pageId: null, selectedId: null, past: [], future: [], saveStatus: 'saved' });
        if (library[0]) await get().openPlan(library[0].id);
      }
      await gcAssets();
    },

    async importFile(file) {
      try {
        // 一律以新 id 匯入，避免覆蓋既有戰術板
        const plan = await importAsNewPlan(await file.text());
        set((s) => ({ library: sortLibrary([...s.library, summarize(plan)]) }));
        await get().openPlan(plan.id);
        get().notify(`已匯入「${plan.name}」`);
      } catch (e) {
        get().notify('匯入失敗：' + (e as Error).message, 'error');
      }
    },

    async exportPlan(id) {
      await get().flushSave();
      const plan = await db.getPlan(id);
      if (!plan) return;
      try {
        downloadJson(plan.name || '戰術板', await buildExport(plan));
      } catch (e) {
        get().notify('匯出失敗：' + (e as Error).message, 'error');
      }
    },

    update(recipe, mergeKey) {
      const prev = get().plan;
      if (!prev) return;
      const next = produce(prev, recipe);
      if (next === prev) return;
      const now = Date.now();
      const merge = !!mergeKey && mergeKey === lastMergeKey && now - lastMergeAt < MERGE_WINDOW_MS;
      lastMergeKey = mergeKey ?? null;
      lastMergeAt = now;
      commit(prev, next, merge);
    },

    beginGesture() {
      gestureBase = get().plan;
    },

    live(recipe) {
      const prev = get().plan;
      if (!prev) return;
      set({ plan: produce(prev, recipe) });
    },

    endGesture() {
      const base = gestureBase;
      gestureBase = null;
      const current = get().plan;
      if (!base || !current || base === current) return;
      lastMergeKey = null;
      commit(base, current, false);
    },

    undo() {
      const { past, plan } = get();
      if (!plan || past.length === 0) return;
      const prev = past[past.length - 1];
      lastMergeKey = null;
      set((s) => ({ plan: prev, past: s.past.slice(0, -1), future: [plan, ...s.future] }));
      fixSelection(prev);
      scheduleSave();
    },

    redo() {
      const { future, plan } = get();
      if (!plan || future.length === 0) return;
      const next = future[0];
      lastMergeKey = null;
      set((s) => ({ plan: next, past: [...s.past, plan], future: s.future.slice(1) }));
      fixSelection(next);
      scheduleSave();
    },

    selectPage(id) {
      set({ pageId: id, selectedId: null });
    },

    select(id) {
      set({ selectedId: id });
    },
  };
});

/** 修改目前頁面的便利函式 */
export function updatePage(recipe: (page: Plan['pages'][number]) => void, mergeKey?: string) {
  const { pageId, update } = useEditor.getState();
  update((p) => {
    const page = findPage(p, pageId);
    if (page) recipe(page);
  }, mergeKey);
}
