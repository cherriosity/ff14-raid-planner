import { lazy, Suspense, useEffect, useState } from 'react';

// 編輯模式與戰鬥模式分開載入：戰鬥視窗不載入編輯器程式碼
const EditorApp = lazy(() => import('./editor/EditorApp').then((m) => ({ default: m.EditorApp })));
const OverlayApp = lazy(() => import('./overlay/OverlayApp').then((m) => ({ default: m.OverlayApp })));

function useRoute() {
  const get = () => (location.hash.startsWith('#/overlay') ? 'overlay' : 'editor');
  const [route, setRoute] = useState(get);
  useEffect(() => {
    const on = () => setRoute(get());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export function App() {
  const route = useRoute();
  return <Suspense fallback={null}>{route === 'overlay' ? <OverlayApp /> : <EditorApp />}</Suspense>;
}
