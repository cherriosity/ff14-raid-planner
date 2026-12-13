import { defaultDpsKind, isDps, type DpsKind } from '../model/roles';
import { usePrefs } from '../store/prefsStore';
import { ButtonPicker } from './ButtonPicker';

const KIND_LABELS: Record<DpsKind, string> = { melee: '近戰', ranged: '遠程' };

/**
 * DPS 職位才顯示：選擇自己是近戰或遠程（判斷「近戰 DPS」「遠程組」等職位類別用）。
 * buttons：以按鈕顯示（戰鬥視窗用，ACT overlay 內無法展開下拉選單）。
 */
export function DpsKindSelect({ className, buttons }: { className?: string; buttons?: boolean }) {
  const role = usePrefs((s) => s.myRole);
  const kind = usePrefs((s) => s.myDpsKind);
  if (!role || !isDps(role)) return null;
  const fallback = defaultDpsKind(role);
  const set = (v: string) => usePrefs.getState().set({ myDpsKind: (v || null) as DpsKind | null });
  const defaultLabel = `預設（${fallback ? KIND_LABELS[fallback] : '未定'}）`;
  if (buttons) {
    return (
      <>
        <div className="ov-sec-title">DPS 類型</div>
        <ButtonPicker
          value={kind ?? ''}
          options={[{ value: '', label: defaultLabel }, { value: 'melee', label: '近戰' }, { value: 'ranged', label: '遠程' }]}
          onChange={set}
        />
      </>
    );
  }
  return (
    <label className={className} title="攻略寫「近戰 DPS」「遠程組」時，用來判斷是否高亮你">
      DPS 類型
      <select value={kind ?? ''} onChange={(e) => set(e.target.value)}>
        <option value="">{defaultLabel}</option>
        <option value="melee">近戰</option>
        <option value="ranged">遠程</option>
      </select>
    </label>
  );
}
