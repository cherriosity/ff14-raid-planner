/** 記住彈出視窗的大小與位置（瀏覽器模式）。在 ACT overlay 中視窗由 OverlayPlugin 管理，不記錄。 */
import { useEffect } from 'react';
import { isInsideOverlayPlugin } from '../events/overlayplugin';
import { usePrefs } from '../store/prefsStore';

export function useRememberWindow() {
  useEffect(() => {
    if (isInsideOverlayPlugin()) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let last = '';
    const save = () => {
      // 偏好尚未載入前不寫入，避免以預設值覆蓋
      if (!usePrefs.getState().loaded) return;
      const geo = { width: window.outerWidth, height: window.outerHeight, left: window.screenX, top: window.screenY };
      const key = JSON.stringify(geo);
      if (key === last || geo.width < 50 || geo.height < 50) return;
      last = key;
      usePrefs.getState().setOverlay(geo);
    };
    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(save, 500);
    };
    window.addEventListener('resize', schedule);
    window.addEventListener('beforeunload', save);
    // 瀏覽器沒有「移動視窗」事件，定期檢查位置
    const poll = setInterval(save, 2000);
    return () => {
      window.removeEventListener('resize', schedule);
      window.removeEventListener('beforeunload', save);
      clearInterval(poll);
      if (timer) clearTimeout(timer);
    };
  }, []);
}
