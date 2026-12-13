/** 屬性面板的共用輸入元件。 */
import { useEffect, useState } from 'react';

export function NumberField(props: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
}) {
  // 以字串暫存，避免輸入中途（例如空白或「-」）被立即改寫
  const [text, setText] = useState(String(props.value));
  useEffect(() => setText(String(props.value)), [props.value]);
  return (
    <label className="field">
      <span>{props.label}</span>
      <span className="field-input">
        <input
          type="number"
          value={text}
          min={props.min}
          max={props.max}
          step={props.step ?? 1}
          onChange={(e) => {
            setText(e.target.value);
            const v = Number(e.target.value);
            if (e.target.value !== '' && Number.isFinite(v)) {
              const clamped = Math.min(props.max ?? Infinity, Math.max(props.min ?? -Infinity, v));
              props.onChange(clamped);
            }
          }}
          onBlur={() => setText(String(props.value))}
        />
        {props.suffix && <small>{props.suffix}</small>}
      </span>
    </label>
  );
}

export function RangeField(props: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="field">
      <span>{props.label}</span>
      <span className="field-input">
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(props.value * 100)}
          onChange={(e) => props.onChange(Number(e.target.value) / 100)}
        />
        <small>{Math.round(props.value * 100)}%</small>
      </span>
    </label>
  );
}

export function TextField(props: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="field">
      <span>{props.label}</span>
      <input value={props.value} placeholder={props.placeholder} onChange={(e) => props.onChange(e.target.value)} />
    </label>
  );
}

export function SelectField<T extends string>(props: {
  label: string;
  value: T;
  options: Record<T, string> | readonly T[];
  onChange: (v: T) => void;
}) {
  const entries: [T, string][] = Array.isArray(props.options)
    ? (props.options as readonly T[]).map((o) => [o, o])
    : (Object.entries(props.options) as [T, string][]);
  return (
    <label className="field">
      <span>{props.label}</span>
      <select value={props.value} onChange={(e) => props.onChange(e.target.value as T)}>
        {entries.map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
}

export function CheckField(props: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="field check">
      <input type="checkbox" checked={props.value} onChange={(e) => props.onChange(e.target.checked)} />
      <span>{props.label}</span>
    </label>
  );
}

export function ColorField(props: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="field">
      <span>{props.label}</span>
      <span className="field-input">
        <input type="color" value={/^#[0-9a-f]{6}$/i.test(props.value) ? props.value : '#ffffff'} onChange={(e) => props.onChange(e.target.value)} />
        <small>{props.value}</small>
      </span>
    </label>
  );
}
