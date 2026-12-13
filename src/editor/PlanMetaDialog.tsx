import { useState } from 'react';
import type { PlanMeta } from '../model/types';
import { Dialog } from '../shared/Dialog';

export function PlanMetaDialog(props: {
  title: string;
  submitLabel: string;
  initial?: Partial<PlanMeta>;
  onSubmit: (meta: PlanMeta) => void | Promise<void>;
  onCancel: () => void;
}) {
  const [meta, setMeta] = useState<PlanMeta>({
    name: props.initial?.name ?? '',
    duty: props.initial?.duty ?? '',
    patch: props.initial?.patch ?? '',
    strategy: props.initial?.strategy ?? '',
  });
  const set = (k: keyof PlanMeta) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setMeta({ ...meta, [k]: e.target.value });
  const valid = meta.name.trim().length > 0;

  return (
    <Dialog title={props.title} onClose={props.onCancel}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) void props.onSubmit({ ...meta, name: meta.name.trim() });
        }}
      >
        <label>
          戰術板名稱（必填）
          <input autoFocus value={meta.name} onChange={set('name')} placeholder="例：我的團隊打法" />
        </label>
        <label>
          副本
          <input value={meta.duty} onChange={set('duty')} placeholder="副本名稱" />
        </label>
        <label>
          版本
          <input value={meta.patch} onChange={set('patch')} placeholder="例：7.4" />
        </label>
        <label>
          攻略打法
          <input value={meta.strategy} onChange={set('strategy')} placeholder="打法名稱" />
        </label>
        <div className="form-actions">
          <button type="button" onClick={props.onCancel}>
            取消
          </button>
          <button type="submit" className="primary" disabled={!valid}>
            {props.submitLabel}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
