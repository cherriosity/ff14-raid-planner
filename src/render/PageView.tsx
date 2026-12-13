/** 整頁渲染（背景＋元素）。編輯器、縮圖、戰鬥模式共用。 */
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { CANVAS_SIZE } from '../model/schema';
import type { BoardElement, Page } from '../model/types';
import { useAssetUrl } from '../storage/assets';
import { DEFAULT_VIEW, ElementView, HIGHLIGHT_FILTER_ID, type ViewOptions } from './ElementView';

export const VIEWBOX = `0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}`;
export const BOARD_BG = '#151920';

function BackgroundImage({ page }: { page: Page }) {
  const url = useAssetUrl(page.background?.assetId);
  if (!page.background) return null;
  if (!url) {
    return (
      <text x={CANVAS_SIZE / 2} y={CANVAS_SIZE / 2} textAnchor="middle" fill="#7a8699" fontSize={32}>
        {url === null ? '背景圖片遺失' : '載入中…'}
      </text>
    );
  }
  return (
    <image
      href={url}
      x={0}
      y={0}
      width={CANVAS_SIZE}
      height={CANVAS_SIZE}
      preserveAspectRatio="xMidYMid meet"
      opacity={page.background.opacity}
      style={{ pointerEvents: 'none' }}
    />
  );
}

export interface PageContentProps {
  page: Page;
  view?: ViewOptions;
  interactive?: boolean;
  onElementPointerDown?: (e: ReactPointerEvent<SVGGElement>, el: BoardElement) => void;
}

/** 頁面內容（需放在 viewBox 為 VIEWBOX 的 <svg> 中）。 */
export function PageContent({ page, view = DEFAULT_VIEW, interactive, onElementPointerDown }: PageContentProps) {
  return (
    <>
      {view.personal && (
        <defs>
          {/* 個人視角高亮：黃色外框光暈（功能性標示，非裝飾） */}
          <filter id={HIGHLIGHT_FILTER_ID} x="-50%" y="-50%" width="200%" height="200%">
            <feMorphology in="SourceAlpha" operator="dilate" radius="5" result="d" />
            <feFlood floodColor="#ffe14a" />
            <feComposite in2="d" operator="in" result="ring" />
            <feMerge>
              <feMergeNode in="ring" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
      )}
      <BackgroundImage page={page} />
      {page.elements.map((el) => (
        <ElementView key={el.id} el={el} view={view} interactive={interactive} onPointerDown={onElementPointerDown} />
      ))}
    </>
  );
}

/** 獨立的唯讀頁面圖（縮圖、戰鬥模式）：等比例縮放、不變形、不裁切。 */
export function PageSvg({ page, view, children, className, transparent }: { page: Page; view?: ViewOptions; children?: ReactNode; className?: string; /** 不畫底色（戰鬥模式：背景由視窗背景透明度決定） */ transparent?: boolean }) {
  return (
    <svg viewBox={VIEWBOX} preserveAspectRatio="xMidYMid meet" width="100%" height="100%" className={className}>
      {!transparent && <rect width={CANVAS_SIZE} height={CANVAS_SIZE} fill={BOARD_BG} />}
      <PageContent page={page} view={view} />
      {children}
    </svg>
  );
}

export const PageThumbnail = PageSvg;
