/**
 * 戰鬥視窗快捷鍵。注意：一般網頁只有在視窗取得焦點時才收得到按鍵；
 * 遊戲在前景時是否能觸發，取決於 OverlayPlugin 的能力（見 docs/ACT_INTEGRATION.md）。
 */
import { useEffect } from 'react';
import type { Plan } from '../model/types';
import { useBattle, type BattleView } from '../store/battleStore';
import { keyComboOf, usePrefs, type HotkeyAction } from '../store/prefsStore';

export function useOverlayHotkeys(
  plan: Plan | null,
  view: BattleView | null,
  fixOpen: boolean,
  setFixOpen: (v: boolean) => void,
) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return;
      if (document.querySelector('[data-recording-hotkey]')) return;
      const combo = keyComboOf(e);
      if (!combo || !plan) return;
      const hotkeys = usePrefs.getState().overlay.hotkeys;
      const action = (Object.keys(hotkeys) as HotkeyAction[]).find((k) => hotkeys[k] === combo);
      if (!action) return;
      e.preventDefault();
      const b = useBattle.getState();
      switch (action) {
        case 'prev':
          b.step(plan, -1);
          break;
        case 'next':
          b.step(plan, 1);
          break;
        case 'startPause':
          if (b.clock.running) b.pause();
          else b.start();
          break;
        case 'reset':
          b.reset();
          break;
        case 'back1':
          b.shift(-1);
          break;
        case 'fwd1':
          b.shift(1);
          break;
        case 'fixChoice':
          setFixOpen(!fixOpen);
          break;
        default: {
          // choose1～choose4：對目前需要選擇的條件（若無，對第一個條件變數，用於修正）
          const n = Number(action.slice(-1)) - 1;
          const varId = view?.prompts[0] ?? plan.variables?.[0]?.id;
          const v = plan.variables?.find((x) => x.id === varId);
          const opt = v?.options[n];
          if (v && opt) {
            b.choose(v.id, opt.id);
            setFixOpen(false);
          }
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [plan, view, fixOpen, setFixOpen]);
}
