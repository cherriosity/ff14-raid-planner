/** 編輯器常用動作（工具列、快捷鍵、屬性面板共用）。 */
import { createElement, type NewElementSpec } from '../model/factory';
import { cloneElement, findElement, findPage, moveLayer, type LayerMove } from '../model/ops';
import { ACCEPTED_IMAGE_TYPES, pickFiles, saveImageFile } from '../storage/assets';
import { updatePage, useEditor } from '../store/editorStore';

export function addElement(spec: NewElementSpec) {
  const el = createElement(spec);
  updatePage((page) => {
    // 場地預設放最底層，其他放最上層
    if (el.type === 'arena') page.elements.unshift(el);
    else page.elements.push(el);
  });
  useEditor.getState().select(el.id);
}

export async function addImageElement() {
  const [file] = await pickFiles(ACCEPTED_IMAGE_TYPES, false);
  if (!file) return;
  try {
    const img = await saveImageFile(file);
    const k = Math.min(1, 400 / Math.max(img.width, img.height));
    addElement({
      type: 'image',
      assetId: img.id,
      width: Math.round(img.width * k),
      height: Math.round(img.height * k),
    });
  } catch (e) {
    useEditor.getState().notify((e as Error).message, 'error');
  }
}

export async function setPageBackground() {
  const [file] = await pickFiles(ACCEPTED_IMAGE_TYPES, false);
  if (!file) return;
  try {
    const img = await saveImageFile(file);
    updatePage((page) => {
      page.background = { assetId: img.id, opacity: page.background?.opacity ?? 1 };
    });
  } catch (e) {
    useEditor.getState().notify((e as Error).message, 'error');
  }
}

export function deleteSelected() {
  const { selectedId, plan, pageId } = useEditor.getState();
  if (!plan || !selectedId) return;
  const el = findElement(plan, pageId, selectedId);
  if (!el || el.locked) return;
  updatePage((page) => {
    page.elements = page.elements.filter((e) => e.id !== selectedId);
  });
  useEditor.getState().select(null);
}

export function duplicateSelected() {
  const { selectedId, plan, pageId } = useEditor.getState();
  if (!plan || !selectedId) return;
  const el = findElement(plan, pageId, selectedId);
  if (!el) return;
  const copy = { ...cloneElement(el), x: el.x + 30, y: el.y + 30, locked: false };
  updatePage((page) => {
    const i = page.elements.findIndex((e) => e.id === selectedId);
    page.elements.splice(i + 1, 0, copy);
  });
  useEditor.getState().select(copy.id);
}

export function moveSelectedLayer(move: LayerMove) {
  const { selectedId } = useEditor.getState();
  if (!selectedId) return;
  updatePage((page) => moveLayer(page, selectedId, move));
}

export function nudgeSelected(dx: number, dy: number) {
  const { selectedId, plan, pageId } = useEditor.getState();
  if (!plan || !selectedId) return;
  const el = findElement(plan, pageId, selectedId);
  if (!el || el.locked) return;
  updatePage((page) => {
    const e = page.elements.find((x) => x.id === selectedId);
    if (e) {
      e.x += dx;
      e.y += dy;
    }
  }, 'nudge:' + selectedId);
}

export function currentPage() {
  const { plan, pageId } = useEditor.getState();
  return plan ? findPage(plan, pageId) : undefined;
}
