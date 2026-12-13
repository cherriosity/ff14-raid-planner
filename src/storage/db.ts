/** IndexedDB 存取層。資料庫在第一次使用時才開啟（方便測試與非瀏覽器環境）。 */
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Plan } from '../model/types';

export interface StoredAsset {
  id: string;
  name: string;
  mime: string;
  blob: Blob;
}

interface RaidPlannerDB extends DBSchema {
  plans: { key: string; value: Plan };
  assets: { key: string; value: StoredAsset };
  prefs: { key: string; value: unknown };
}

const DB_NAME = 'ff14-raid-planner';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<RaidPlannerDB>> | null = null;

function db(): Promise<IDBPDatabase<RaidPlannerDB>> {
  if (!dbPromise) {
    dbPromise = openDB<RaidPlannerDB>(DB_NAME, DB_VERSION, {
      upgrade(d) {
        d.createObjectStore('plans', { keyPath: 'id' });
        d.createObjectStore('assets', { keyPath: 'id' });
        d.createObjectStore('prefs');
      },
    });
  }
  return dbPromise;
}

export async function getAllPlans(): Promise<Plan[]> {
  return (await db()).getAll('plans');
}

export async function getPlan(id: string): Promise<Plan | undefined> {
  return (await db()).get('plans', id);
}

export async function putPlan(plan: Plan): Promise<void> {
  await (await db()).put('plans', plan);
}

export async function deletePlan(id: string): Promise<void> {
  await (await db()).delete('plans', id);
}

export async function getAsset(id: string): Promise<StoredAsset | undefined> {
  return (await db()).get('assets', id);
}

export async function putAsset(asset: StoredAsset): Promise<void> {
  await (await db()).put('assets', asset);
}

export async function hasAsset(id: string): Promise<boolean> {
  return (await (await db()).getKey('assets', id)) !== undefined;
}

export async function getAllAssetIds(): Promise<string[]> {
  return (await db()).getAllKeys('assets');
}

export async function deleteAsset(id: string): Promise<void> {
  await (await db()).delete('assets', id);
}

export async function getPref<T>(key: string): Promise<T | undefined> {
  return (await (await db()).get('prefs', key)) as T | undefined;
}

export async function setPref(key: string, value: unknown): Promise<void> {
  await (await db()).put('prefs', value, key);
}
