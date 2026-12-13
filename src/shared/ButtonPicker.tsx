/**
 * 以按鈕代替下拉選單。ACT OverlayPlugin 的內建瀏覽器無法展開原生 <select> 的選項清單，
 * 戰鬥視窗內的選擇一律使用此元件。
 */
export interface PickerOption<T extends string> {
  value: T;
  label: string;
  title?: string;
}

export function ButtonPicker<T extends string>(props: {
  value: T;
  options: PickerOption<T>[];
  onChange: (v: T) => void;
  /** column：每個選項一行（適合長文字） */
  column?: boolean;
  className?: string;
}) {
  return (
    <div className={'btn-picker' + (props.column ? ' column' : '') + (props.className ? ' ' + props.className : '')} role="radiogroup">
      {props.options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === props.value}
          className={o.value === props.value ? 'selected' : undefined}
          title={o.title}
          onClick={() => props.onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
