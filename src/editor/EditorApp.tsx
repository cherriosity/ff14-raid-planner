// 編輯模式樣式只隨編輯器載入；戰鬥模式使用 overlay.css
import '../styles.css';
import { useEffect, useState } from 'react';
import { useEditor } from '../store/editorStore';
import { deleteSelected, duplicateSelected, nudgeSelected } from './actions';
import { Canvas } from './Canvas';
import { PagesPanel } from './PagesPanel';
import { importPlanFromPicker } from './PlanManagerDialog';
import { PlanMetaDialog } from './PlanMetaDialog';
import { PropertiesPanel } from './PropertiesPanel';
import { Toolbar } from './Toolbar';
import { PlaybackBar } from './PlaybackBar';
import { usePrefs } from '../store/prefsStore';

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
}

function useEditorShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || document.querySelector('.dialog-backdrop')) return;
      const s = useEditor.getState();
      const ctrl = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (ctrl && k === 'z' && !e.shiftKey) s.undo();
      else if (ctrl && (k === 'y' || (k === 'z' && e.shiftKey))) s.redo();
      else if (ctrl && k === 'd') duplicateSelected();
      else if (k === 'delete' || k === 'backspace') deleteSelected();
      else if (k === 'escape') s.select(null);
      else if (k.startsWith('arrow') && s.selectedId) {
        const step = e.shiftKey ? 10 : 1;
        const d = { arrowleft: [-step, 0], arrowright: [step, 0], arrowup: [0, -step], arrowdown: [0, step] }[k];
        if (!d) return;
        nudgeSelected(d[0], d[1]);
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

function Welcome() {
  const [creating, setCreating] = useState(false);
  return (
    <div className="welcome">
      <h2>尚無戰術板</h2>
      <p className="muted">建立第一份戰術板，或匯入其他人分享的 JSON 檔。</p>
      <div className="inline-buttons">
        <button className="primary" onClick={() => setCreating(true)}>
          ＋ 新增戰術板
        </button>
        <button onClick={() => void importPlanFromPicker()}>匯入 JSON</button>
      </div>
      {creating && (
        <PlanMetaDialog
          title="新增戰術板"
          submitLabel="建立"
          onCancel={() => setCreating(false)}
          onSubmit={async (meta) => {
            await useEditor.getState().createPlan(meta);
            setCreating(false);
          }}
        />
      )}
    </div>
  );
}

export function EditorApp() {
  const ready = useEditor((s) => s.ready);
  const hasPlan = useEditor((s) => s.plan !== null);
  useEditorShortcuts();

  useEffect(() => {
    void useEditor.getState().init();
    void usePrefs.getState().load();
    const flush = () => {
      if (document.visibilityState === 'hidden') void useEditor.getState().flushSave();
    };
    document.addEventListener('visibilitychange', flush);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', flush);
      window.removeEventListener('pagehide', flush);
    };
  }, []);

  if (!ready) return <div className="loading">載入中…</div>;

  return (
    <div className="editor">
      <Toolbar />
      {hasPlan ? (
        <>
          <div className="editor-main">
            <PagesPanel />
            <Canvas />
            <PropertiesPanel />
          </div>
          <PlaybackBar />
        </>
      ) : (
        <Welcome />
      )}
    </div>
  );
}
