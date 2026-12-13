/** 共用的繁體中文名稱與遊戲通用配色（非攻略內容）。 */
import type { Role, WaymarkKind } from '../model/types';

export const ROLE_COLORS: Record<Role, string> = {
  MT: '#3d6fd8',
  ST: '#3d6fd8',
  H1: '#3a9a4a',
  H2: '#3a9a4a',
  D1: '#c43c3c',
  D2: '#c43c3c',
  D3: '#c43c3c',
  D4: '#c43c3c',
};

export const WAYMARK_COLORS: Record<WaymarkKind, string> = {
  A: '#e04848',
  B: '#e0c040',
  C: '#4890e0',
  D: '#b060e0',
  '1': '#e04848',
  '2': '#e0c040',
  '3': '#4890e0',
  '4': '#b060e0',
};

export const ARENA_SHAPE_LABELS = { circle: '圓形', square: '正方形', rect: '長方形' } as const;
export const ENEMY_KIND_LABELS = { boss: 'BOSS', clone: '分身', enemy: '敵人' } as const;
export const AOE_SHAPE_LABELS = {
  circle: '圓形',
  fan: '扇形',
  line: '直線',
  donut: '環形',
  rect: '矩形',
} as const;
export const ZONE_KIND_LABELS = { safe: '安全區', danger: '危險區' } as const;
export const ZONE_SHAPE_LABELS = { circle: '圓形', rect: '矩形' } as const;

export const ELEMENT_TYPE_LABELS = {
  arena: '場地',
  enemy: '敵人',
  role: '職位',
  waymark: '場地標記',
  aoe: 'AOE',
  zone: '區域',
  arrow: '箭頭／連線',
  text: '文字',
  image: '圖片',
} as const;
