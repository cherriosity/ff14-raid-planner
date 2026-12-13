/** 戰鬥視窗載入戰術板：網址參數 → 偏好設定 → 第一份。編輯器存檔時自動重新載入。 */
import { useCallback, useEffect, useState } from 'react';
import type { Plan, PlanSummary } from '../model/types';
import { getAllPlans, getPlan } from '../storage/db';
import { channel } from '../store/channel';
import { usePrefs } from '../store/prefsStore';

function planIdFromHash(): string | null {
  const q = location.hash.split('?')[1];
  return q ? new URLSearchParams(q).get('plan') : null;
}

export function useOverlayPlan() {
  const prefsLoaded = usePrefs((s) => s.loaded);
  const prefPlanId = usePrefs((s) => s.overlay.planId);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [library, setLibrary] = useState<PlanSummary[]>([]);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const all = await getAllPlans();
    setLibrary(
      all.map((p) => ({
        id: p.id,
        name: p.name,
        duty: p.duty,
        patch: p.patch,
        strategy: p.strategy,
        updatedAt: p.updatedAt,
        pageCount: p.pages.length,
      })),
    );
    const wanted = planIdFromHash() ?? usePrefs.getState().overlay.planId;
    const found = (wanted && all.find((p) => p.id === wanted)) || all[0] || null;
    setPlan(found);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (prefsLoaded) void load();
  }, [prefsLoaded, prefPlanId, load]);

  useEffect(() => {
    const ch = channel();
    if (!ch) return;
    const on = (e: MessageEvent) => {
      if (e.data?.type === 'plan-saved' && e.data.planId === plan?.id) {
        void getPlan(e.data.planId).then((p) => p && setPlan(p));
      }
    };
    ch.addEventListener('message', on);
    return () => ch.removeEventListener('message', on);
  }, [plan?.id]);

  return { plan, library, loaded, reload: load };
}

/** 切換戰術板時，網址參數改為新的 id（避免重新整理後回到舊的） */
export function selectOverlayPlan(id: string) {
  usePrefs.getState().setOverlay({ planId: id });
  const base = location.hash.split('?')[0];
  history.replaceState(null, '', `${location.pathname}${location.search}${base}?plan=${encodeURIComponent(id)}`);
}
