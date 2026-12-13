import { useEffect, useState } from 'react';
import { formatTime, parseTime } from '../engine/time';

/** 時間輸入（m:ss 或秒數）。空白＝null。 */
export function TimeField(props: {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  allowEmpty?: boolean;
  placeholder?: string;
}) {
  const show = (v: number | null) => (v === null ? '' : formatTime(v, v % 1 !== 0));
  const [text, setText] = useState(show(props.value));
  const [invalid, setInvalid] = useState(false);
  useEffect(() => setText(show(props.value)), [props.value]);

  function commit() {
    if (text.trim() === '' && props.allowEmpty) {
      setInvalid(false);
      if (props.value !== null) props.onChange(null);
      return;
    }
    const v = parseTime(text);
    if (v === null) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    if (v !== props.value) props.onChange(v);
    setText(show(v));
  }

  return (
    <label className="field">
      <span>{props.label}</span>
      <input
        className={invalid ? 'invalid' : undefined}
        value={text}
        placeholder={props.placeholder ?? 'm:ss'}
        title="格式：1:30、90 或 1:30.5"
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && commit()}
      />
    </label>
  );
}
