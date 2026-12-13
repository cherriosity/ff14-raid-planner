/** 條件編輯（不需寫程式）：頁面顯示條件、要求選擇、元素顯示條件、元素歸屬職位。 */
import { describeCondition } from '../engine/describe';
import { findPage } from '../model/ops';
import { ROLES, ROLE_GROUPS, type ConditionExpr } from '../model/schema';
import { ROLE_GROUP_LABELS } from '../model/roles';
import type { BoardElement, Plan } from '../model/types';
import { updatePage, useEditor } from '../store/editorStore';
import { useUi } from '../store/uiStore';

type Vars = NonNullable<Plan['variables']>;

function firstLeaf(vars: Vars): ConditionExpr | null {
  const v = vars[0];
  return v ? { op: 'is', var: v.id, option: v.options[0].id } : null;
}

function LeafRow(props: {
  leaf: Extract<ConditionExpr, { op: 'is' }>;
  negated: boolean;
  vars: Vars;
  onChange: (e: ConditionExpr) => void;
  onRemove: () => void;
}) {
  const { leaf, negated, vars } = props;
  const v = vars.find((x) => x.id === leaf.var);
  const emit = (l: Extract<ConditionExpr, { op: 'is' }>, neg: boolean) =>
    props.onChange(neg ? { op: 'not', item: l } : l);
  return (
    <div className={'cond-leaf' + (!v || !v.options.some((o) => o.id === leaf.option) ? ' broken' : '')}>
      <select
        value={v ? leaf.var : ''}
        onChange={(e) => {
          const nv = vars.find((x) => x.id === e.target.value)!;
          emit({ op: 'is', var: nv.id, option: nv.options[0].id }, negated);
        }}
      >
        {!v && <option value="">（已刪除的變數）</option>}
        {vars.map((x) => (
          <option key={x.id} value={x.id}>
            {x.name || '（未命名變數）'}
          </option>
        ))}
      </select>
      <select value={negated ? 'not' : 'is'} onChange={(e) => emit(leaf, e.target.value === 'not')}>
        <option value="is">是</option>
        <option value="not">不是</option>
      </select>
      <select value={leaf.option} onChange={(e) => emit({ ...leaf, option: e.target.value }, negated)}>
        {!v?.options.some((o) => o.id === leaf.option) && <option value={leaf.option}>（已刪除的選項）</option>}
        {v?.options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label || '（未命名選項）'}
          </option>
        ))}
      </select>
      <button className="small" onClick={props.onRemove} title="移除此條件">
        ✕
      </button>
    </div>
  );
}

function GroupBox(props: {
  group: Extract<ConditionExpr, { op: 'and' | 'or' }>;
  negated: boolean;
  vars: Vars;
  onChange: (e: ConditionExpr) => void;
  onRemove: () => void;
}) {
  const { group, negated, vars } = props;
  const emit = (g: Extract<ConditionExpr, { op: 'and' | 'or' }>, neg: boolean) =>
    props.onChange(neg ? { op: 'not', item: g } : g);
  const setItem = (i: number, e: ConditionExpr | null) => {
    const items = [...group.items];
    if (e) items[i] = e;
    else items.splice(i, 1);
    emit({ ...group, items }, negated);
  };
  const leaf = firstLeaf(vars);
  return (
    <div className="cond-group">
      <div className="cond-group-head">
        <select value={group.op} onChange={(e) => emit({ ...group, op: e.target.value as 'and' | 'or' }, negated)}>
          <option value="and">全部符合（AND）</option>
          <option value="or">任一符合（OR）</option>
        </select>
        <label className="inline-check">
          <input type="checkbox" checked={negated} onChange={(e) => emit(group, e.target.checked)} />
          反向（NOT）
        </label>
        <span className="spacer" />
        <button className="small" onClick={props.onRemove} title="移除此群組">
          ✕
        </button>
      </div>
      {group.items.map((item, i) => (
        <NodeEditor key={i} expr={item} vars={vars} onChange={(e) => setItem(i, e)} onRemove={() => setItem(i, null)} />
      ))}
      <div className="inline-buttons left">
        <button className="small" disabled={!leaf} onClick={() => leaf && emit({ ...group, items: [...group.items, leaf] }, negated)}>
          ＋ 條件
        </button>
        <button
          className="small"
          disabled={!leaf}
          onClick={() => leaf && emit({ ...group, items: [...group.items, { op: 'or', items: [leaf] }] }, negated)}
        >
          ＋ 群組
        </button>
      </div>
    </div>
  );
}

function NodeEditor(props: { expr: ConditionExpr; vars: Vars; onChange: (e: ConditionExpr) => void; onRemove: () => void }) {
  const { expr } = props;
  if (expr.op === 'is') return <LeafRow leaf={expr} negated={false} {...props} />;
  if (expr.op !== 'not') return <GroupBox group={expr} negated={false} {...props} />;
  const inner = expr.item;
  if (inner.op === 'is') return <LeafRow leaf={inner} negated {...props} />;
  if (inner.op === 'and' || inner.op === 'or') return <GroupBox group={inner} negated {...props} />;
  return (
    <div className="cond-group">
      <div className="cond-group-head">不是：</div>
      <NodeEditor expr={inner} vars={props.vars} onChange={(e) => props.onChange({ op: 'not', item: e })} onRemove={props.onRemove} />
    </div>
  );
}

/** 條件編輯器。null＝永遠成立。 */
export function ConditionEditor(props: {
  value: ConditionExpr | null | undefined;
  onChange: (e: ConditionExpr | null) => void;
  emptyText: string;
}) {
  const vars = useEditor((s) => s.plan?.variables) ?? [];
  const open = useUi((s) => s.open);
  const leaf = firstLeaf(vars);
  const value = props.value ?? null;
  if (vars.length === 0 && !value) {
    return (
      <div className="cond-empty">
        <span className="muted">{props.emptyText}。尚未建立條件變數。</span>
        <button className="small" onClick={() => open('variables')}>
          建立條件變數
        </button>
      </div>
    );
  }
  if (!value) {
    return (
      <div className="cond-empty">
        <span className="muted">{props.emptyText}</span>
        <button className="small" onClick={() => props.onChange(leaf)}>
          ＋ 加入條件
        </button>
      </div>
    );
  }
  return (
    <div className="cond-editor">
      <NodeEditor expr={value} vars={vars} onChange={props.onChange} onRemove={() => props.onChange(null)} />
      {value.op === 'is' || (value.op === 'not' && value.item.op === 'is') ? (
        <div className="inline-buttons left">
          <button className="small" onClick={() => leaf && props.onChange({ op: 'and', items: [value, leaf] })}>
            ＋ 再加一個條件（AND）
          </button>
          <button className="small" onClick={() => leaf && props.onChange({ op: 'or', items: [value, leaf] })}>
            ＋ 或者（OR）
          </button>
        </div>
      ) : null}
      <div className="cond-summary">{describeCondition(value, vars)}</div>
    </div>
  );
}

export function PageConditionProps() {
  const plan = useEditor((s) => s.plan);
  const pageId = useEditor((s) => s.pageId);
  const page = plan && findPage(plan, pageId);
  if (!plan || !page) return null;
  const vars = plan.variables ?? [];
  return (
    <section className="props-section">
      <div className="section-title">條件</div>
      <div className="field-label">此頁顯示條件</div>
      <ConditionEditor value={page.when} emptyText="永遠顯示" onChange={(e) => updatePage((p) => void (p.when = e))} />
      {vars.length > 0 && (
        <>
          <div className="field-label">到達此頁時請玩家選擇</div>
          {vars.map((v) => (
            <label key={v.id} className="field check">
              <input
                type="checkbox"
                checked={page.asks?.includes(v.id) ?? false}
                onChange={(e) =>
                  updatePage((p) => {
                    const set = new Set(p.asks ?? []);
                    if (e.target.checked) set.add(v.id);
                    else set.delete(v.id);
                    p.asks = [...set];
                  })
                }
              />
              <span>{v.name || '（未命名變數）'}</span>
            </label>
          ))}
          <p className="hint">戰鬥模式只在需要時才顯示條件按鈕：到達勾選的頁面，或遇到條件尚未決定的頁面時。</p>
        </>
      )}
    </section>
  );
}

export function ElementConditionProps({ el }: { el: BoardElement }) {
  const edit = (fn: (d: BoardElement) => void) =>
    updatePage((page) => {
      const d = page.elements.find((e) => e.id === el.id);
      if (d) fn(d);
    });
  return (
    <>
      <div className="field-label">顯示條件</div>
      <ConditionEditor value={el.when} emptyText="永遠顯示" onChange={(e) => edit((d) => void (d.when = e))} />
      {el.type !== 'role' && (
        <label className="field">
          <span>所屬職位</span>
          <select value={el.owner ?? ''} onChange={(e) => edit((d) => void (d.owner = (e.target.value || null) as BoardElement['owner']))}>
            <option value="">無（全隊共用）</option>
            <optgroup label="職位">
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </optgroup>
            <optgroup label="職位類別">
              {ROLE_GROUPS.map((g) => (
                <option key={g} value={g}>
                  {ROLE_GROUP_LABELS[g]}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
      )}
      <p className="hint">
        依條件改變站位：複製元素（Ctrl+D），分別設定不同的顯示條件並擺到各自位置。所屬職位用於個人視角高亮該職位的移動路線；攻略寫「遠程 DPS」「近戰組」時選職位類別，屬於該類別的人都會高亮。
      </p>
    </>
  );
}
