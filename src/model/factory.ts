/** 建立新資料的工廠函式。預設值只涉及外觀，不含任何攻略內容。 */
import { CANVAS_SIZE, SCHEMA_VERSION } from './schema';
import type { BoardElement, Page, Plan, PlanMeta, WaymarkKind } from './types';
import { markerColor, markerName, type MarkerRole } from './roles';
import {
  AOE_SHAPE_LABELS,
  ARENA_SHAPE_LABELS,
  ENEMY_KIND_LABELS,
  WAYMARK_COLORS,
  ZONE_KIND_LABELS,
} from '../shared/labels';

export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // 非安全環境（例如部分本機檔案網址）時的備援
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

export type NewElementSpec =
  | { type: 'arena'; shape: 'circle' | 'square' | 'rect' }
  | { type: 'enemy'; kind: 'boss' | 'clone' | 'enemy' }
  | { type: 'role'; role: MarkerRole }
  | { type: 'waymark'; mark: WaymarkKind }
  | { type: 'aoe'; shape: 'circle' | 'fan' | 'line' | 'donut' | 'rect' }
  | { type: 'zone'; kind: 'safe' | 'danger' }
  | { type: 'arrow'; head: boolean }
  | { type: 'text' }
  | { type: 'image'; assetId: string; width: number; height: number };

const CENTER = CANVAS_SIZE / 2;

export function createElement(spec: NewElementSpec, x = CENTER, y = CENTER): BoardElement {
  const base = { id: newId(), x, y, rotation: 0, scale: 1, opacity: 1, locked: false };
  switch (spec.type) {
    case 'arena':
      return {
        ...base,
        type: 'arena',
        name: ARENA_SHAPE_LABELS[spec.shape] + '場地',
        shape: spec.shape,
        width: spec.shape === 'rect' ? 900 : 800,
        height: spec.shape === 'rect' ? 600 : 800,
        grid: true,
        color: '#2a3240',
      };
    case 'enemy': {
      const color = { boss: '#c04040', clone: '#a060d0', enemy: '#d08040' }[spec.kind];
      const s = { boss: 90, clone: 70, enemy: 50 }[spec.kind];
      return {
        ...base,
        type: 'enemy',
        name: ENEMY_KIND_LABELS[spec.kind],
        kind: spec.kind,
        label: ENEMY_KIND_LABELS[spec.kind],
        size: s,
        color,
      };
    }
    case 'role':
      return {
        ...base,
        type: 'role',
        name: markerName(spec.role),
        role: spec.role,
        size: 44,
        color: markerColor(spec.role),
      };
    case 'waymark':
      return {
        ...base,
        type: 'waymark',
        name: '標記 ' + spec.mark,
        mark: spec.mark,
        size: 50,
        color: WAYMARK_COLORS[spec.mark],
      };
    case 'aoe':
      return {
        ...base,
        type: 'aoe',
        name: AOE_SHAPE_LABELS[spec.shape] + ' AOE',
        shape: spec.shape,
        radius: spec.shape === 'circle' ? 150 : 300,
        innerRadius: 120,
        angle: 90,
        width: spec.shape === 'line' ? 120 : 200,
        length: spec.shape === 'line' ? 500 : 300,
        color: '#ff7a30',
        opacity: 1,
      };
    case 'zone':
      return {
        ...base,
        type: 'zone',
        name: ZONE_KIND_LABELS[spec.kind],
        kind: spec.kind,
        shape: 'circle',
        width: 140,
        height: 140,
        color: spec.kind === 'safe' ? '#3cc86e' : '#e0443c',
      };
    case 'arrow':
      return {
        ...base,
        type: 'arrow',
        name: spec.head ? '移動箭頭' : '連線',
        length: 180,
        strokeWidth: 8,
        head: spec.head,
        dashed: !spec.head,
        color: spec.head ? '#ffd24a' : '#ffffff',
      };
    case 'text':
      return {
        ...base,
        type: 'text',
        name: '文字',
        text: '文字',
        fontSize: 36,
        bold: true,
        color: '#ffffff',
      };
    case 'image':
      return {
        ...base,
        type: 'image',
        name: '圖片',
        assetId: spec.assetId,
        width: spec.width,
        height: spec.height,
        color: '#ffffff',
      };
  }
}

export function createPage(name: string, withArena = true): Page {
  return {
    id: newId(),
    name,
    background: null,
    elements: withArena ? [{ ...createElement({ type: 'arena', shape: 'circle' }), locked: true }] : [],
  };
}

export function createPlan(meta: PlanMeta, now = Date.now()): Plan {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: newId(),
    ...meta,
    pages: [createPage('第 1 頁')],
    createdAt: now,
    updatedAt: now,
  };
}
