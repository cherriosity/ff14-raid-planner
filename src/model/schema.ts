/**
 * 資料格式定義（單一事實來源）。型別由 schema 推導，匯入 JSON 時以同一份 schema 驗證。
 * 這裡只定義「資料長什麼樣」，不包含任何副本或攻略內容。
 */
import { z } from 'zod';

export const SCHEMA_VERSION = 1;
export const EXPORT_FORMAT = 'ff14-raid-planner';

/** 戰術板邏輯座標系：所有元素座標皆在 0～CANVAS_SIZE 之間，渲染時等比例縮放。 */
export const CANVAS_SIZE = 1000;

export const ROLES = ['MT', 'ST', 'H1', 'H2', 'D1', 'D2', 'D3', 'D4'] as const;
export const WAYMARKS = ['A', 'B', 'C', 'D', '1', '2', '3', '4'] as const;

/**
 * 職位類別：攻略常以「遠程 DPS」「近戰組」等描述站位，不指定 D1～D4。
 * 成員判斷見 model/roles.ts（近戰／遠程 DPS 依玩家自己的設定）。
 */
export const ROLE_GROUPS = ['TANK', 'HEALER', 'TH', 'DPS', 'MELEE_DPS', 'RANGED_DPS', 'MELEE', 'RANGED', 'G1', 'G2'] as const;

/** 可直接放在戰術板上的職位類別標記（攻略寫「遠程 DPS」等而不指定 D3/D4 時使用） */
export const MARKER_GROUPS = ['TANK', 'HEALER', 'MELEE_DPS', 'RANGED_DPS'] as const;

export const RoleSchema = z.enum(ROLES);
export const RoleGroupSchema = z.enum(ROLE_GROUPS);
export const MarkerRoleSchema = z.union([RoleSchema, z.enum(MARKER_GROUPS)]);
export const WaymarkKindSchema = z.enum(WAYMARKS);

const size = z.number().nonnegative();

/**
 * 條件運算式（第三階段）。
 * - is：變數等於某選項
 * - and / or：子條件全部／任一成立
 * - not：反向
 */
export type ConditionExpr =
  | { op: 'is'; var: string; option: string }
  | { op: 'and' | 'or'; items: ConditionExpr[] }
  | { op: 'not'; item: ConditionExpr };

export const ConditionExprSchema: z.ZodType<ConditionExpr> = z.lazy(() =>
  z.union([
    z.object({ op: z.literal('is'), var: z.string(), option: z.string() }),
    z.object({ op: z.enum(['and', 'or']), items: z.array(ConditionExprSchema) }),
    z.object({ op: z.literal('not'), item: ConditionExprSchema }),
  ]),
);

export const ConditionVariableSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  /** label 即戰鬥模式中條件按鈕的文字 */
  options: z.array(z.object({ id: z.string().min(1), label: z.string() })).min(1),
});

export const PhaseSchema = z.object({ id: z.string().min(1), name: z.string() });

export const SyncRuleSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  /** 比對 ACT 記錄行（rawLine）的文字；regex = true 時視為正規表示式 */
  match: z.string(),
  regex: z.boolean(),
  /** 符合時把時間設為此秒數 */
  time: z.number().nonnegative(),
  /** 同時切換到此階段；null＝不切換 */
  phaseId: z.string().nullable(),
  /** 每場戰鬥只觸發一次 */
  once: z.boolean(),
});

const common = {
  id: z.string().min(1),
  name: z.string(),
  x: z.number(),
  y: z.number(),
  /** 角度（度），順時針 */
  rotation: z.number(),
  scale: z.number().positive(),
  color: z.string(),
  opacity: z.number().min(0).max(1),
  locked: z.boolean(),
  /** 顯示條件；未設定＝永遠顯示（第三階段） */
  when: ConditionExprSchema.nullable().optional(),
  /** 歸屬職位或職位類別：個人視角下用來高亮自己的移動路線、淡化他人。角色標記本身以 role 判斷 */
  owner: z.union([RoleSchema, RoleGroupSchema]).nullable().optional(),
};

export const ArenaSchema = z.object({
  ...common,
  type: z.literal('arena'),
  shape: z.enum(['circle', 'square', 'rect']),
  width: size,
  height: size,
  grid: z.boolean(),
});

export const EnemySchema = z.object({
  ...common,
  type: z.literal('enemy'),
  kind: z.enum(['boss', 'clone', 'enemy']),
  label: z.string(),
  size,
});

export const RoleMarkerSchema = z.object({
  ...common,
  type: z.literal('role'),
  /** 八個職位之一，或職位類別（坦克／補師／近戰 DPS／遠程 DPS） */
  role: MarkerRoleSchema,
  size,
});

export const WaymarkSchema = z.object({
  ...common,
  type: z.literal('waymark'),
  mark: WaymarkKindSchema,
  size,
});

export const AoeSchema = z.object({
  ...common,
  type: z.literal('aoe'),
  shape: z.enum(['circle', 'fan', 'line', 'donut', 'rect']),
  radius: size,
  innerRadius: size,
  /** 扇形角度（度） */
  angle: z.number().min(1).max(360),
  width: size,
  length: size,
});

export const ZoneSchema = z.object({
  ...common,
  type: z.literal('zone'),
  kind: z.enum(['safe', 'danger']),
  shape: z.enum(['circle', 'rect']),
  width: size,
  height: size,
});

export const ArrowSchema = z.object({
  ...common,
  type: z.literal('arrow'),
  length: size,
  strokeWidth: size,
  /** true = 移動箭頭；false = 連線 */
  head: z.boolean(),
  dashed: z.boolean(),
});

export const TextSchema = z.object({
  ...common,
  type: z.literal('text'),
  text: z.string(),
  fontSize: size,
  bold: z.boolean(),
});

export const ImageSchema = z.object({
  ...common,
  type: z.literal('image'),
  assetId: z.string().min(1),
  width: size,
  height: size,
});

export const ElementSchema = z.discriminatedUnion('type', [
  ArenaSchema,
  EnemySchema,
  RoleMarkerSchema,
  WaymarkSchema,
  AoeSchema,
  ZoneSchema,
  ArrowSchema,
  TextSchema,
  ImageSchema,
]);

export const BackgroundSchema = z.object({
  assetId: z.string().min(1),
  opacity: z.number().min(0).max(1),
});

export const PageSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  /** 背景圖片；整頁使用已製作好的攻略圖時，只需設定背景、不放任何元素 */
  background: BackgroundSchema.nullable(),
  /** 陣列順序即圖層順序：越後面越上層 */
  elements: z.array(ElementSchema),
  /** 所屬戰鬥階段；未設定＝第一個階段（第二階段） */
  phaseId: z.string().optional(),
  /** 顯示時間（秒，相對於階段開始）；null／未設定＝不參與自動翻頁 */
  time: z.number().nonnegative().nullable().optional(),
  /** 提前顯示秒數 */
  leadIn: z.number().nonnegative().optional(),
  /** 頁面顯示條件：同一時間的多個頁面依條件擇一顯示（第三階段） */
  when: ConditionExprSchema.nullable().optional(),
  /** 到達此頁時，要請玩家選擇的條件變數 id（第三階段） */
  asks: z.array(z.string()).optional(),
});

export const PlanSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  id: z.string().min(1),
  name: z.string(),
  /** 副本 */
  duty: z.string(),
  /** 版本 */
  patch: z.string(),
  /** 攻略打法 */
  strategy: z.string(),
  pages: z.array(PageSchema).min(1),
  /** 戰鬥階段，各自計時；未設定＝單一階段 */
  phases: z.array(PhaseSchema).optional(),
  /** 條件變數 */
  variables: z.array(ConditionVariableSchema).optional(),
  /** ACT 時間校正規則（第六階段）：記錄行符合時，把時間設為指定秒數（可同時切換階段） */
  syncRules: z.array(SyncRuleSchema).optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
});

export const ExportAssetSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  mime: z.string(),
  /** base64（不含 data: 前綴） */
  data: z.string(),
});

export const ExportFileSchema = z.object({
  format: z.literal(EXPORT_FORMAT),
  schemaVersion: z.number(),
  exportedAt: z.number(),
  plan: PlanSchema,
  assets: z.array(ExportAssetSchema),
});
