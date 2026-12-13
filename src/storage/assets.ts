/** 圖片資產：上傳存入 IndexedDB，渲染時轉成 Object URL（快取）。 */
import { useEffect, useState } from 'react';
import { newId } from '../model/factory';
import { getAsset, putAsset } from './db';

const urlCache = new Map<string, string>();
const pending = new Map<string, Promise<string | null>>();

export const ACCEPTED_IMAGE_TYPES = 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml';

export interface SavedImage {
  id: string;
  width: number;
  height: number;
}

async function measure(blob: Blob): Promise<{ width: number; height: number }> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { width: img.naturalWidth || 400, height: img.naturalHeight || 400 };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function saveImageFile(file: File): Promise<SavedImage> {
  if (!file.type.startsWith('image/')) throw new Error(`「${file.name}」不是圖片檔`);
  const { width, height } = await measure(file);
  const id = newId();
  await putAsset({ id, name: file.name, mime: file.type, blob: file });
  return { id, width, height };
}

export function loadAssetUrl(id: string): Promise<string | null> {
  const cached = urlCache.get(id);
  if (cached) return Promise.resolve(cached);
  let p = pending.get(id);
  if (!p) {
    p = getAsset(id).then((a) => {
      pending.delete(id);
      if (!a) return null;
      const url = URL.createObjectURL(a.blob);
      urlCache.set(id, url);
      return url;
    });
    pending.set(id, p);
  }
  return p;
}

/** 回傳圖片網址；載入中為 undefined，找不到為 null。 */
export function useAssetUrl(id: string | null | undefined): string | null | undefined {
  const [url, setUrl] = useState<string | null | undefined>(() =>
    id ? urlCache.get(id) : null,
  );
  useEffect(() => {
    if (!id) {
      setUrl(null);
      return;
    }
    let alive = true;
    const cached = urlCache.get(id);
    if (cached) setUrl(cached);
    else {
      setUrl(undefined);
      loadAssetUrl(id).then((u) => alive && setUrl(u));
    }
    return () => {
      alive = false;
    };
  }, [id]);
  return url;
}

/** 選取圖片檔案（使用隱藏的 file input）。使用者取消時回傳空陣列。 */
export function pickFiles(accept: string, multiple: boolean): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.multiple = multiple;
    input.addEventListener('change', () => resolve(Array.from(input.files ?? [])));
    input.addEventListener('cancel', () => resolve([]));
    input.click();
  });
}
