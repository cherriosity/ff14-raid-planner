/** 以獨立的小視窗開啟戰鬥模式（依上次記住的大小與位置）。 */
import { useEditor } from '../store/editorStore';
import { usePrefs } from '../store/prefsStore';

export function battleUrl(planId?: string | null): string {
  const base = location.href.split('#')[0];
  return `${base}#/overlay${planId ? `?plan=${encodeURIComponent(planId)}` : ''}`;
}

export function openBattleWindow() {
  const { overlay, setOverlay } = usePrefs.getState();
  const planId = useEditor.getState().plan?.id ?? null;
  if (planId) setOverlay({ planId });
  const features = [
    `width=${overlay.width}`,
    `height=${overlay.height}`,
    overlay.left !== null ? `left=${overlay.left}` : '',
    overlay.top !== null ? `top=${overlay.top}` : '',
    'popup=yes',
  ]
    .filter(Boolean)
    .join(',');
  const w = window.open(battleUrl(planId), 'ff14-raid-planner-battle', features);
  if (!w) useEditor.getState().notify('瀏覽器阻擋了彈出視窗，請允許此網站開啟彈出視窗', 'error');
  else w.focus();
}
