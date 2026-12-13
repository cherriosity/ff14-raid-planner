/** 元素的區域座標邊界與座標轉換（編輯器選取框與把手使用）。 */
import type { BoardElement } from './types';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const centered = (w: number, h: number): Box => ({ x: -w / 2, y: -h / 2, w, h });

/** 估算文字寬度：全形字約 1 個字級寬，半形約 0.6。 */
export function estimateTextWidth(text: string, fontSize: number): number {
  let w = 0;
  for (const ch of text) w += ch.charCodeAt(0) > 255 ? fontSize : fontSize * 0.6;
  return Math.max(w, fontSize * 0.6);
}

/** 未套用縮放與旋轉的區域邊界。 */
export function localBounds(el: BoardElement): Box {
  switch (el.type) {
    case 'arena':
      return el.shape === 'rect' ? centered(el.width, el.height) : centered(el.width, el.width);
    case 'enemy':
      return centered(el.size + 8, el.size + 40);
    case 'role':
    case 'waymark':
      return centered(el.size, el.size);
    case 'aoe':
      switch (el.shape) {
        case 'circle':
        case 'fan':
        case 'donut':
          return centered(el.radius * 2, el.radius * 2);
        case 'line':
          return { x: -el.width / 2, y: -el.length, w: el.width, h: el.length };
        case 'rect':
          return centered(el.width, el.length);
      }
      break;
    case 'zone':
      return el.shape === 'rect' ? centered(el.width, el.height) : centered(el.width, el.width);
    case 'arrow': {
      const w = Math.max(el.strokeWidth * 4, 20);
      return centered(w, el.length);
    }
    case 'text':
      return centered(estimateTextWidth(el.text, el.fontSize), el.fontSize * 1.2);
    case 'image':
      return centered(el.width, el.height);
  }
}

/** 區域座標 → 畫布座標 */
export function toWorld(el: BoardElement, lx: number, ly: number): { x: number; y: number } {
  const r = (el.rotation * Math.PI) / 180;
  const px = lx * el.scale;
  const py = ly * el.scale;
  return {
    x: el.x + px * Math.cos(r) - py * Math.sin(r),
    y: el.y + px * Math.sin(r) + py * Math.cos(r),
  };
}

export function elementTransform(el: BoardElement): string {
  return `translate(${el.x} ${el.y}) rotate(${el.rotation}) scale(${el.scale})`;
}

export function normalizeAngle(deg: number): number {
  const a = deg % 360;
  return a < 0 ? a + 360 : a;
}
