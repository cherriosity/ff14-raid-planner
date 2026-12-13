import type { z } from 'zod';
import type {
  ElementSchema,
  PageSchema,
  PlanSchema,
  ExportFileSchema,
  ExportAssetSchema,
  BackgroundSchema,
} from './schema';
import type { ROLES, WAYMARKS } from './schema';

export type Role = (typeof ROLES)[number];
export type WaymarkKind = (typeof WAYMARKS)[number];

export type BoardElement = z.infer<typeof ElementSchema>;
export type ElementType = BoardElement['type'];
export type ElementOf<T extends ElementType> = Extract<BoardElement, { type: T }>;

export type Background = z.infer<typeof BackgroundSchema>;
export type Page = z.infer<typeof PageSchema>;
export type Plan = z.infer<typeof PlanSchema>;
export type ExportFile = z.infer<typeof ExportFileSchema>;
export type ExportAsset = z.infer<typeof ExportAssetSchema>;

export interface PlanMeta {
  name: string;
  duty: string;
  patch: string;
  strategy: string;
}

export type PlanSummary = PlanMeta & { id: string; updatedAt: number; pageCount: number };
