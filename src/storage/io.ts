/** JSON 匯入／匯出。圖片以 base64 內嵌於檔案中，匯入時還原至 IndexedDB。 */
import { ExportFileSchema, EXPORT_FORMAT, SCHEMA_VERSION } from '../model/schema';
import { collectAssetIds } from '../model/ops';
import type { ExportAsset, ExportFile, Plan } from '../model/types';
import { getAsset, hasAsset, putAsset, putPlan } from './db';
import { newId } from '../model/factory';

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const s = String(reader.result);
      resolve(s.slice(s.indexOf(',') + 1));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(data: string, mime: string): Blob {
  const bin = atob(data);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export async function buildExport(plan: Plan): Promise<ExportFile> {
  const assets: ExportAsset[] = [];
  for (const id of collectAssetIds(plan)) {
    const a = await getAsset(id);
    if (a) assets.push({ id, name: a.name, mime: a.mime, data: await blobToBase64(a.blob) });
  }
  return { format: EXPORT_FORMAT, schemaVersion: SCHEMA_VERSION, exportedAt: Date.now(), plan, assets };
}

/** 解析並驗證匯入檔。失敗時丟出含中文說明的 Error。 */
export function parseExport(text: string): ExportFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('檔案不是有效的 JSON 格式');
  }
  if (typeof raw !== 'object' || raw === null || (raw as { format?: unknown }).format !== EXPORT_FORMAT) {
    throw new Error('這不是 FF14 Raid Planner 的戰術板檔案');
  }
  const version = (raw as { schemaVersion?: unknown }).schemaVersion;
  if (typeof version === 'number' && version > SCHEMA_VERSION) {
    throw new Error(`檔案版本 (${version}) 比目前程式支援的版本 (${SCHEMA_VERSION}) 新，請更新程式`);
  }
  const result = ExportFileSchema.safeParse(raw);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new Error(`檔案內容格式錯誤：${issue.path.join('.') || '(根)'} — ${issue.message}`);
  }
  return result.data;
}

/** 將匯入檔中的圖片寫入資料庫（已存在者略過）。 */
export async function restoreAssets(file: ExportFile): Promise<void> {
  for (const a of file.assets) {
    if (!(await hasAsset(a.id))) {
      await putAsset({ id: a.id, name: a.name, mime: a.mime, blob: base64ToBlob(a.data, a.mime) });
    }
  }
}

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.replace(/[\\/:*?"<>|]/g, '_') + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** 匯入檔案為新的戰術板（新 id，不覆蓋既有資料），回傳寫入資料庫的戰術板。 */
export async function importAsNewPlan(text: string): Promise<Plan> {
  const data = parseExport(text);
  await restoreAssets(data);
  const now = Date.now();
  const plan: Plan = { ...data.plan, id: newId(), createdAt: now, updatedAt: now };
  await putPlan(plan);
  return plan;
}