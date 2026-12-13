/** 右側：元素屬性／頁面屬性、圖層列表。 */
import { findPage } from '../model/ops';
import { WAYMARKS } from '../model/schema';
import { MARKER_ROLE_OPTIONS, markerColor, markerName } from '../model/roles';
import type { BoardElement, ElementOf, ElementType, Role } from '../model/types';
import {
  AOE_SHAPE_LABELS,
  ARENA_SHAPE_LABELS,
  ELEMENT_TYPE_LABELS,
  ENEMY_KIND_LABELS,
  ROLE_COLORS,
  WAYMARK_COLORS,
  ZONE_KIND_LABELS,
  ZONE_SHAPE_LABELS,
} from '../shared/labels';
import { updatePage, useEditor } from '../store/editorStore';
import { deleteSelected, duplicateSelected, moveSelectedLayer, setPageBackground } from './actions';
import { CheckField, ColorField, NumberField, RangeField, SelectField, TextField } from './fields';
import { pagePhaseId, phasesOf } from '../engine/timeline';
import { TimeField } from './TimeField';
import { ElementConditionProps, PageConditionProps } from './ConditionProps';

/** 修改指定元素；key 相同的連續修改會合併成一筆復原紀錄 */
function edit<T extends ElementType>(el: ElementOf<T>, key: string, fn: (d: ElementOf<T>) => void) {
  updatePage((page) => {
    const d = page.elements.find((e) => e.id === el.id);
    if (d) fn(d as ElementOf<T>);
  }, `${el.id}:${key}`);
}

function TypeFields({ el }: { el: BoardElement }) {
  switch (el.type) {
    case 'arena':
      return (
        <>
          <SelectField label="形狀" value={el.shape} options={ARENA_SHAPE_LABELS} onChange={(v) => edit(el, 'shape', (d) => void (d.shape = v))} />
          <NumberField label={el.shape === 'circle' ? '直徑' : '寬度'} value={el.width} min={10} onChange={(v) => edit(el, 'w', (d) => void (d.width = v))} />
          {el.shape === 'rect' && <NumberField label="高度" value={el.height} min={10} onChange={(v) => edit(el, 'h', (d) => void (d.height = v))} />}
          <CheckField label="顯示格線" value={el.grid} onChange={(v) => edit(el, 'grid', (d) => void (d.grid = v))} />
        </>
      );
    case 'enemy':
      return (
        <>
          <SelectField label="類型" value={el.kind} options={ENEMY_KIND_LABELS} onChange={(v) => edit(el, 'kind', (d) => void (d.kind = v))} />
          <TextField label="標籤文字" value={el.label} onChange={(v) => edit(el, 'label', (d) => void (d.label = v))} />
          <NumberField label="大小" value={el.size} min={5} onChange={(v) => edit(el, 'size', (d) => void (d.size = v))} />
        </>
      );
    case 'role':
      return (
        <>
          <SelectField
            label="職位"
            value={el.role}
            options={MARKER_ROLE_OPTIONS}
            onChange={(v) =>
              edit(el, 'role', (d) => {
                // 若使用預設顏色，跟著換成新職位的預設顏色
                if (d.color === markerColor(d.role) || d.color === ROLE_COLORS[d.role as Role]) d.color = markerColor(v);
                if (d.name === d.role || d.name === markerName(d.role)) d.name = markerName(v);
                d.role = v;
              })
            }
          />
          <NumberField label="大小" value={el.size} min={5} onChange={(v) => edit(el, 'size', (d) => void (d.size = v))} />
        </>
      );
    case 'waymark':
      return (
        <>
          <SelectField
            label="標記"
            value={el.mark}
            options={WAYMARKS}
            onChange={(v) =>
              edit(el, 'mark', (d) => {
                if (d.color === WAYMARK_COLORS[d.mark]) d.color = WAYMARK_COLORS[v];
                if (d.name === '標記 ' + d.mark) d.name = '標記 ' + v;
                d.mark = v;
              })
            }
          />
          <NumberField label="大小" value={el.size} min={5} onChange={(v) => edit(el, 'size', (d) => void (d.size = v))} />
        </>
      );
    case 'aoe':
      return (
        <>
          <SelectField label="形狀" value={el.shape} options={AOE_SHAPE_LABELS} onChange={(v) => edit(el, 'shape', (d) => void (d.shape = v))} />
          {(el.shape === 'circle' || el.shape === 'fan' || el.shape === 'donut') && (
            <NumberField label={el.shape === 'donut' ? '外半徑' : '半徑'} value={el.radius} min={1} onChange={(v) => edit(el, 'r', (d) => void (d.radius = v))} />
          )}
          {el.shape === 'donut' && (
            <NumberField label="內半徑" value={el.innerRadius} min={0} onChange={(v) => edit(el, 'ir', (d) => void (d.innerRadius = v))} />
          )}
          {el.shape === 'fan' && (
            <NumberField label="角度" value={el.angle} min={1} max={360} suffix="度" onChange={(v) => edit(el, 'angle', (d) => void (d.angle = v))} />
          )}
          {(el.shape === 'line' || el.shape === 'rect') && (
            <>
              <NumberField label="寬度" value={el.width} min={1} onChange={(v) => edit(el, 'w', (d) => void (d.width = v))} />
              <NumberField label="長度" value={el.length} min={1} onChange={(v) => edit(el, 'len', (d) => void (d.length = v))} />
            </>
          )}
        </>
      );
    case 'zone':
      return (
        <>
          <SelectField
            label="類型"
            value={el.kind}
            options={ZONE_KIND_LABELS}
            onChange={(v) =>
              edit(el, 'kind', (d) => {
                const defaults = { safe: '#3cc86e', danger: '#e0443c' };
                if (d.color === defaults[d.kind]) d.color = defaults[v];
                if (d.name === ZONE_KIND_LABELS[d.kind]) d.name = ZONE_KIND_LABELS[v];
                d.kind = v;
              })
            }
          />
          <SelectField label="形狀" value={el.shape} options={ZONE_SHAPE_LABELS} onChange={(v) => edit(el, 'shape', (d) => void (d.shape = v))} />
          <NumberField label={el.shape === 'circle' ? '直徑' : '寬度'} value={el.width} min={1} onChange={(v) => edit(el, 'w', (d) => void (d.width = v))} />
          {el.shape === 'rect' && <NumberField label="高度" value={el.height} min={1} onChange={(v) => edit(el, 'h', (d) => void (d.height = v))} />}
        </>
      );
    case 'arrow':
      return (
        <>
          <NumberField label="長度" value={el.length} min={1} onChange={(v) => edit(el, 'len', (d) => void (d.length = v))} />
          <NumberField label="線寬" value={el.strokeWidth} min={1} onChange={(v) => edit(el, 'sw', (d) => void (d.strokeWidth = v))} />
          <CheckField label="箭頭" value={el.head} onChange={(v) => edit(el, 'head', (d) => void (d.head = v))} />
          <CheckField label="虛線" value={el.dashed} onChange={(v) => edit(el, 'dashed', (d) => void (d.dashed = v))} />
        </>
      );
    case 'text':
      return (
        <>
          <TextField label="文字" value={el.text} onChange={(v) => edit(el, 'text', (d) => void (d.text = v))} />
          <NumberField label="字級" value={el.fontSize} min={4} onChange={(v) => edit(el, 'fs', (d) => void (d.fontSize = v))} />
          <CheckField label="粗體" value={el.bold} onChange={(v) => edit(el, 'bold', (d) => void (d.bold = v))} />
        </>
      );
    case 'image':
      return (
        <>
          <NumberField label="寬度" value={el.width} min={1} onChange={(v) => edit(el, 'w', (d) => void (d.width = v))} />
          <NumberField label="高度" value={el.height} min={1} onChange={(v) => edit(el, 'h', (d) => void (d.height = v))} />
        </>
      );
  }
}

function ElementProps({ el }: { el: BoardElement }) {
  return (
    <section className="props-section">
      <div className="section-title">
        {ELEMENT_TYPE_LABELS[el.type]}
        {el.locked && <span className="badge">已鎖定</span>}
      </div>
      <TextField label="名稱" value={el.name} onChange={(v) => edit(el, 'name', (d) => void (d.name = v))} />
      <fieldset disabled={el.locked} className="plain">
        <div className="field-row">
          <NumberField label="X" value={el.x} onChange={(v) => edit(el, 'x', (d) => void (d.x = v))} />
          <NumberField label="Y" value={el.y} onChange={(v) => edit(el, 'y', (d) => void (d.y = v))} />
        </div>
        <div className="field-row">
          <NumberField label="旋轉" value={el.rotation} suffix="度" onChange={(v) => edit(el, 'rot', (d) => void (d.rotation = v))} />
          <NumberField label="縮放" value={el.scale} min={0.1} max={10} step={0.05} onChange={(v) => edit(el, 'scale', (d) => void (d.scale = v))} />
        </div>
        {el.type !== 'image' && <ColorField label="顏色" value={el.color} onChange={(v) => edit(el, 'color', (d) => void (d.color = v))} />}
        <RangeField label="透明度" value={el.opacity} onChange={(v) => edit(el, 'opacity', (d) => void (d.opacity = v))} />
        <TypeFields el={el} />
      </fieldset>
      <ElementConditionProps el={el} />
      <CheckField label="鎖定（無法在畫布上點選或移動）" value={el.locked} onChange={(v) => edit(el, 'lock', (d) => void (d.locked = v))} />
      <div className="button-grid">
        <button onClick={() => moveSelectedLayer('front')}>移到最上層</button>
        <button onClick={() => moveSelectedLayer('up')}>上移一層</button>
        <button onClick={() => moveSelectedLayer('down')}>下移一層</button>
        <button onClick={() => moveSelectedLayer('back')}>移到最底層</button>
        <button onClick={duplicateSelected}>複製 (Ctrl+D)</button>
        <button className="danger" onClick={deleteSelected} disabled={el.locked}>
          刪除 (Del)
        </button>
      </div>
    </section>
  );
}

function PageProps() {
  const plan = useEditor((s) => s.plan);
  const pageId = useEditor((s) => s.pageId);
  const page = plan && findPage(plan, pageId);
  if (!page) return null;
  return (
    <section className="props-section">
      <div className="section-title">頁面</div>
      <TextField label="頁面名稱" value={page.name} onChange={(v) => updatePage((p) => void (p.name = v), 'page-name')} />
      <div className="field">
        <span>背景圖片</span>
        <div className="inline-buttons">
          <button onClick={() => void setPageBackground()}>{page.background ? '更換圖片' : '上傳圖片'}</button>
          {page.background && <button onClick={() => updatePage((p) => void (p.background = null))}>移除</button>}
        </div>
      </div>
      {page.background && (
        <RangeField
          label="背景透明度"
          value={page.background.opacity}
          onChange={(v) => updatePage((p) => void (p.background && (p.background.opacity = v)), 'bg-opacity')}
        />
      )}
      <p className="hint">點選畫布上的元素即可編輯其屬性。鎖定的元素請從下方圖層列表選取。</p>
    </section>
  );
}

function PageTimingProps() {
  const plan = useEditor((s) => s.plan);
  const pageId = useEditor((s) => s.pageId);
  const page = plan && findPage(plan, pageId);
  if (!plan || !page) return null;
  const phases = phasesOf(plan);
  return (
    <section className="props-section">
      <div className="section-title">時間軸</div>
      {phases.length > 1 && (
        <SelectField
          label="戰鬥階段"
          value={pagePhaseId(plan, page)}
          options={Object.fromEntries(phases.map((p) => [p.id, p.name]))}
          onChange={(v) => updatePage((p) => void (p.phaseId = v))}
        />
      )}
      <TimeField
        label="顯示時間"
        value={page.time ?? null}
        allowEmpty
        placeholder="空白＝只能手動翻頁"
        onChange={(v) => updatePage((p) => void (p.time = v))}
      />
      {page.time != null && (
        <NumberField
          label="提前秒數"
          value={page.leadIn ?? 0}
          min={0}
          step={0.5}
          suffix="秒"
          onChange={(v) => updatePage((p) => void (p.leadIn = v), 'lead')}
        />
      )}
      <p className="hint">
        顯示時間相對於該階段開始。連續且時間相同的頁面視為同一機制的不同條件版本，戰鬥時依條件擇一顯示。
      </p>
    </section>
  );
}

function LayerList() {
  const plan = useEditor((s) => s.plan);
  const pageId = useEditor((s) => s.pageId);
  const selectedId = useEditor((s) => s.selectedId);
  const page = plan && findPage(plan, pageId);
  if (!page) return null;
  const select = useEditor.getState().select;
  return (
    <section className="props-section layers">
      <div className="section-title">圖層（上→下）</div>
      {page.elements.length === 0 && <p className="muted">此頁沒有元素</p>}
      <ul className="layer-list">
        {[...page.elements].reverse().map((el) => (
          <li key={el.id} className={el.id === selectedId ? 'active' : undefined} onClick={() => select(el.id)}>
            <span className="layer-swatch" style={{ background: el.color }} />
            <span className="layer-name">{el.name || ELEMENT_TYPE_LABELS[el.type]}</span>
            <button
              className="small"
              title={el.locked ? '解除鎖定' : '鎖定'}
              onClick={(e) => {
                e.stopPropagation();
                edit(el, 'lock', (d) => void (d.locked = !d.locked));
              }}
            >
              {el.locked ? '🔒' : '🔓'}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PropertiesPanel() {
  const plan = useEditor((s) => s.plan);
  const pageId = useEditor((s) => s.pageId);
  const selectedId = useEditor((s) => s.selectedId);
  const el = plan && findPage(plan, pageId)?.elements.find((e) => e.id === selectedId);
  return (
    <aside className="panel props-panel">
      <div className="panel-header">
        <span>屬性</span>
      </div>
      <div className="panel-scroll">
        {el ? (
          <ElementProps key={el.id} el={el} />
        ) : (
          <>
            <PageProps />
            <PageTimingProps />
            <PageConditionProps />
          </>
        )}
        <LayerList />
      </div>
    </aside>
  );
}
