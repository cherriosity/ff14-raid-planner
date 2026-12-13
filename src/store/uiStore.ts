/** 編輯器介面狀態（對話框開關、條件預覽），不存檔、不進復原歷史。 */
import { create } from 'zustand';

export type DialogName = 'manager' | 'meta' | 'variables' | 'phases' | 'validate' | 'sync' | null;

interface UiState {
  dialog: DialogName;
  open(d: DialogName): void;
  /**
   * 畫布條件預覽：模擬選擇的條件，讓編輯者看到該條件下會顯示的內容。
   * 不成立的元素以淡化＋虛線框顯示（仍可編輯）。null＝不預覽，全部正常顯示。
   */
  preview: Record<string, string> | null;
  setPreview(p: Record<string, string> | null): void;
  /** 預覽播放時，編輯器跟著顯示時間軸上的頁面，畫布以播放中的條件選擇預覽 */
  follow: boolean;
  setFollow(v: boolean): void;
}

export const useUi = create<UiState>()((set) => ({
  dialog: null,
  open: (dialog) => set({ dialog }),
  preview: null,
  setPreview: (preview) => set({ preview }),
  follow: true,
  setFollow: (follow) => set({ follow }),
}));
