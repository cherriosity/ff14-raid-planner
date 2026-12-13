/** 上方：專案管理與編輯工具。 */
import { useEffect, useMemo, useState } from 'react';
import { validatePlan } from '../engine/validate';
import type { Role } from '../model/types';
import { usePrefs } from '../store/prefsStore';
import { useUi } from '../store/uiStore';
import { openBattleWindow } from './openBattleWindow';
import { PhasesDialog } from './PhasesDialog';
import { ValidateDialog } from './ValidateDialog';
import { VariablesDialog } from './VariablesDialog';
import { SyncRulesDialog } from './SyncRulesDialog';
import { MARKER_GROUPS, ROLES, WAYMARKS } from '../model/schema';
import { MARKER_LABELS } from '../model/roles';
import { useEditor } from '../store/editorStore';
import { addElement, addImageElement } from './actions';
import { PlanManagerDialog } from './PlanManagerDialog';
import { PlanMetaDialog } from './PlanMetaDialog';
import { DpsKindSelect } from '../shared/DpsKindSelect';

const SAVE_LABEL = { saved: '已儲存', pending: '未儲存…', saving: '儲存中…', error: '儲存失敗' } as const;

function Notice() {
  const notice = useEditor((s) => s.notice);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!notice) return;
    setVisible(true);
    const t = setTimeout(() => setVisible(false), notice.kind === 'error' ? 8000 : 3500);
    return () => clearTimeout(t);
  }, [notice]);
  if (!notice || !visible) return null;
  return (
    <div className={'notice ' + notice.kind} onClick={() => setVisible(false)}>
      {notice.text}
    </div>
  );
}

export function Toolbar() {
  const plan = useEditor((s) => s.plan);
  const library = useEditor((s) => s.library);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const saveStatus = useEditor((s) => s.saveStatus);
  const dialog = useUi((s) => s.dialog);
  const openDialog = useUi((s) => s.open);
  const myRole = usePrefs((s) => s.myRole);
  const personal = usePrefs((s) => s.personal);
  const issueCount = useMemo(() => (plan ? validatePlan(plan).filter((i) => i.level === 'error').length : 0), [plan]);
  const { undo, redo, openPlan, exportPlan } = useEditor.getState();

  return (
    <header className="toolbar">
      <div className="toolbar-row">
        <strong className="app-title">FF14 Raid Planner</strong>
        <select
          className="plan-select"
          value={plan?.id ?? ''}
          onChange={(e) => void openPlan(e.target.value)}
          disabled={library.length === 0}
        >
          {library.length === 0 && <option value="">（尚無戰術板）</option>}
          {[...new Set(library.map((p) => p.duty))].map((duty) => (
            <optgroup key={duty} label={duty || '（未分類副本）'}>
              {library
                .filter((p) => p.duty === duty)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.strategy ? `｜${p.strategy}` : ''}
                    {p.patch ? `（${p.patch}）` : ''}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
        <button onClick={() => openDialog('manager')}>戰術板管理</button>
        {plan && <button onClick={() => openDialog('meta')}>編輯資訊</button>}
        {plan && <button onClick={() => void exportPlan(plan.id)}>匯出 JSON</button>}
        <span className="sep" />
        <button onClick={undo} disabled={!canUndo} title="復原 (Ctrl+Z)">
          ↶ 復原
        </button>
        <button onClick={redo} disabled={!canRedo} title="重做 (Ctrl+Y)">
          ↷ 重做
        </button>
        {plan && (
          <>
            <span className="sep" />
            <button onClick={() => openDialog('phases')}>戰鬥階段</button>
            <button onClick={() => openDialog('variables')}>條件變數</button>
            <button onClick={() => openDialog('sync')}>ACT 校正</button>
            <button onClick={() => openDialog('validate')} className={issueCount ? 'warn' : undefined}>
              檢查條件{issueCount ? `（${issueCount}）` : ''}
            </button>
          </>
        )}
        <span className="spacer" />
        <label className="inline-check">
          我的職位
          <select value={myRole ?? ''} onChange={(e) => usePrefs.getState().set({ myRole: (e.target.value || null) as Role | null })}>
            <option value="">未設定</option>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
        <DpsKindSelect className="inline-check" />
        <label className="inline-check" title={myRole ? '高亮自己的角色與路線，淡化其他職位' : '請先選擇職位'}>
          <input type="checkbox" checked={personal} disabled={!myRole} onChange={(e) => usePrefs.getState().set({ personal: e.target.checked })} />
          個人視角
        </label>
        {plan && (
          <button className="primary" onClick={() => openBattleWindow()}>
            開啟戰鬥模式
          </button>
        )}
        {plan && <span className={'save-status ' + saveStatus}>{SAVE_LABEL[saveStatus]}</span>}
      </div>
      {plan && (
        <div className="toolbar-row palette">
          <PaletteGroup label="場地">
            <button onClick={() => addElement({ type: 'arena', shape: 'circle' })}>圓形</button>
            <button onClick={() => addElement({ type: 'arena', shape: 'square' })}>正方形</button>
            <button onClick={() => addElement({ type: 'arena', shape: 'rect' })}>長方形</button>
          </PaletteGroup>
          <PaletteGroup label="敵人">
            <button onClick={() => addElement({ type: 'enemy', kind: 'boss' })}>BOSS</button>
            <button onClick={() => addElement({ type: 'enemy', kind: 'clone' })}>分身</button>
            <button onClick={() => addElement({ type: 'enemy', kind: 'enemy' })}>敵人</button>
          </PaletteGroup>
          <PaletteGroup label="職位">
            {ROLES.map((r) => (
              <button key={r} className={'role-btn role-' + r[0]} onClick={() => addElement({ type: 'role', role: r })}>
                {r}
              </button>
            ))}
            {MARKER_GROUPS.map((g) => (
              <button key={g} className={'role-btn role-' + (g === 'TANK' ? 'M' : g === 'HEALER' ? 'H' : 'D')} title="職位類別：屬於此類別的人在個人視角都會高亮" onClick={() => addElement({ type: 'role', role: g })}>
                {MARKER_LABELS[g]}
              </button>
            ))}
          </PaletteGroup>
          <PaletteGroup label="標記">
            {WAYMARKS.map((m) => (
              <button key={m} className={'mark-btn mark-' + m} onClick={() => addElement({ type: 'waymark', mark: m })}>
                {m}
              </button>
            ))}
          </PaletteGroup>
          <PaletteGroup label="AOE">
            <button onClick={() => addElement({ type: 'aoe', shape: 'circle' })}>圓形</button>
            <button onClick={() => addElement({ type: 'aoe', shape: 'fan' })}>扇形</button>
            <button onClick={() => addElement({ type: 'aoe', shape: 'line' })}>直線</button>
            <button onClick={() => addElement({ type: 'aoe', shape: 'donut' })}>環形</button>
            <button onClick={() => addElement({ type: 'aoe', shape: 'rect' })}>矩形</button>
          </PaletteGroup>
          <PaletteGroup label="區域">
            <button onClick={() => addElement({ type: 'zone', kind: 'safe' })}>安全區</button>
            <button onClick={() => addElement({ type: 'zone', kind: 'danger' })}>危險區</button>
          </PaletteGroup>
          <PaletteGroup label="其他">
            <button onClick={() => addElement({ type: 'arrow', head: true })}>箭頭</button>
            <button onClick={() => addElement({ type: 'arrow', head: false })}>連線</button>
            <button onClick={() => addElement({ type: 'text' })}>文字</button>
            <button onClick={() => void addImageElement()}>圖片</button>
          </PaletteGroup>
        </div>
      )}
      <Notice />
      {dialog === 'manager' && <PlanManagerDialog onClose={() => openDialog(null)} />}
      {dialog === 'variables' && <VariablesDialog onClose={() => openDialog(null)} />}
      {dialog === 'phases' && <PhasesDialog onClose={() => openDialog(null)} />}
      {dialog === 'validate' && <ValidateDialog onClose={() => openDialog(null)} />}
      {dialog === 'sync' && <SyncRulesDialog onClose={() => openDialog(null)} />}
      {dialog === 'meta' && plan && (
        <PlanMetaDialog
          title="編輯戰術板資訊"
          submitLabel="儲存"
          initial={plan}
          onCancel={() => openDialog(null)}
          onSubmit={async (meta) => {
            await useEditor.getState().updatePlanMeta(plan.id, meta);
            openDialog(null);
          }}
        />
      )}
    </header>
  );
}

function PaletteGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="palette-group">
      <span className="palette-label">{label}</span>
      {children}
    </div>
  );
}
