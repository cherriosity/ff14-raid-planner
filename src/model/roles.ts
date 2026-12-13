/** 職位與職位類別的成員判斷（不含任何攻略內容）。 */
import { MARKER_GROUPS, ROLE_GROUPS, ROLES } from './schema';
import type { Role } from './types';

export type RoleGroup = (typeof ROLE_GROUPS)[number];
export type MarkerGroup = (typeof MARKER_GROUPS)[number];
/** 職位標記可以是八個職位之一或職位類別 */
export type MarkerRole = Role | MarkerGroup;

/** 職位類別標記上顯示的短字 */
export const MARKER_SHORT: Record<MarkerGroup, string> = { TANK: '坦', HEALER: '補', MELEE_DPS: '近D', RANGED_DPS: '遠D' };
/** 工具列按鈕文字 */
export const MARKER_LABELS: Record<MarkerGroup, string> = { TANK: '坦克', HEALER: '補師', MELEE_DPS: '近戰DPS', RANGED_DPS: '遠程DPS' };

export function markerColor(r: MarkerRole): string {
  if (r === 'TANK' || r === 'MT' || r === 'ST') return '#3d6fd8';
  if (r === 'HEALER' || r === 'H1' || r === 'H2') return '#3a9a4a';
  return '#c43c3c';
}

/** 元素名稱（圖層列表）：類別用完整中文 */
export function markerName(r: MarkerRole): string {
  return isRoleGroup(r) ? MARKER_LABELS[r as MarkerGroup] : r;
}

/** 職位下拉選單：八個職位＋四種類別 */
export const MARKER_ROLE_OPTIONS = Object.fromEntries([
  ...ROLES.map((r) => [r, r]),
  ...MARKER_GROUPS.map((g) => [g, MARKER_LABELS[g]]),
]) as Record<MarkerRole, string>;

export function markerText(r: MarkerRole): string {
  return isRoleGroup(r) ? MARKER_SHORT[r as MarkerGroup] : r;
}
export type Owner = Role | RoleGroup;
export type DpsKind = 'melee' | 'ranged';

export const ROLE_GROUP_LABELS: Record<RoleGroup, string> = {
  TANK: '坦克',
  HEALER: '治療',
  TH: '坦克＋治療',
  DPS: 'DPS',
  MELEE_DPS: '近戰 DPS',
  RANGED_DPS: '遠程 DPS',
  MELEE: '近戰組（坦克＋近戰 DPS）',
  RANGED: '遠程組（治療＋遠程 DPS）',
  G1: 'MT 組（MT・H1・D1・D3）',
  G2: 'ST 組（ST・H2・D2・D4）',
};

const G1: Role[] = ['MT', 'H1', 'D1', 'D3'];

export function isRoleGroup(owner: string): owner is RoleGroup {
  return (ROLE_GROUPS as readonly string[]).includes(owner);
}

/** 未設定時的慣例：D1/D2 近戰、D3/D4 遠程。玩家可在設定中改為自己的實際類型。 */
export function defaultDpsKind(role: Role): DpsKind | null {
  if (role === 'D1' || role === 'D2') return 'melee';
  if (role === 'D3' || role === 'D4') return 'ranged';
  return null;
}

export function isTank(r: Role) {
  return r === 'MT' || r === 'ST';
}
export function isHealer(r: Role) {
  return r === 'H1' || r === 'H2';
}
export function isDps(r: Role) {
  return !isTank(r) && !isHealer(r);
}

/** 我（職位 role、DPS 類型 dpsKind）是否屬於 owner */
export function ownerIncludes(owner: Owner, role: Role, dpsKind: DpsKind | null = null): boolean {
  if (!isRoleGroup(owner)) return owner === role;
  const kind = isDps(role) ? (dpsKind ?? defaultDpsKind(role)) : null;
  switch (owner) {
    case 'TANK':
      return isTank(role);
    case 'HEALER':
      return isHealer(role);
    case 'TH':
      return !isDps(role);
    case 'DPS':
      return isDps(role);
    case 'MELEE_DPS':
      return kind === 'melee';
    case 'RANGED_DPS':
      return kind === 'ranged';
    case 'MELEE':
      return isTank(role) || kind === 'melee';
    case 'RANGED':
      return isHealer(role) || kind === 'ranged';
    case 'G1':
      return G1.includes(role);
    case 'G2':
      return ROLES.includes(role) && !G1.includes(role);
  }
}

export function ownerLabel(owner: Owner): string {
  return isRoleGroup(owner) ? ROLE_GROUP_LABELS[owner] : owner;
}
