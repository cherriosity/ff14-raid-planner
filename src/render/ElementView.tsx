/**
 * 元素的 SVG 渲染。編輯模式與戰鬥模式共用，確保兩邊畫面一致。
 * 每個元素以自身中心為原點繪製，再以 transform 套用位置、旋轉、縮放。
 * 「前方」一律為 -y（朝上），旋轉 0 度時面向畫面上方。
 */
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import type { BoardElement, ElementOf, Role } from '../model/types';
import { evaluate, type Choices } from '../engine/conditions';
import { elementTransform } from '../model/geometry';
import { markerText, ownerIncludes, type DpsKind, type Owner } from '../model/roles';
import { useAssetUrl } from '../storage/assets';

const OUTLINE = '#0d1015';

function ArenaShape({ el }: { el: ElementOf<'arena'> }) {
  const w = el.width;
  const h = el.shape === 'rect' ? el.height : el.width;
  const clipId = `clip-${el.id}`;
  const shape =
    el.shape === 'circle' ? <circle r={w / 2} /> : <rect x={-w / 2} y={-h / 2} width={w} height={h} />;
  const grid: ReactNode[] = [];
  if (el.grid) {
    const step = Math.min(w, h) / 4;
    for (let gx = step; gx < w / 2; gx += step) {
      grid.push(<line key={`x+${gx}`} x1={gx} y1={-h / 2} x2={gx} y2={h / 2} />);
      grid.push(<line key={`x-${gx}`} x1={-gx} y1={-h / 2} x2={-gx} y2={h / 2} />);
    }
    for (let gy = step; gy < h / 2; gy += step) {
      grid.push(<line key={`y+${gy}`} x1={-w / 2} y1={gy} x2={w / 2} y2={gy} />);
      grid.push(<line key={`y-${gy}`} x1={-w / 2} y1={-gy} x2={w / 2} y2={-gy} />);
    }
    grid.push(<line key="cx" x1={0} y1={-h / 2} x2={0} y2={h / 2} />);
    grid.push(<line key="cy" x1={-w / 2} y1={0} x2={w / 2} y2={0} />);
  }
  return (
    <>
      <defs>
        <clipPath id={clipId}>{shape}</clipPath>
      </defs>
      <g fill={el.color} stroke="#5d6b80" strokeWidth={4}>
        {shape}
      </g>
      {el.grid && (
        <g clipPath={`url(#${clipId})`} stroke="#ffffff" strokeOpacity={0.12} strokeWidth={2}>
          {grid}
        </g>
      )}
    </>
  );
}

function EnemyShape({ el }: { el: ElementOf<'enemy'> }) {
  const r = el.size / 2;
  return (
    <>
      <polygon points={`0,${-r - 16} ${-12},${-r + 2} 12,${-r + 2}`} fill="#ffffff" />
      <circle
        r={r}
        fill={el.color}
        fillOpacity={el.kind === 'clone' ? 0.65 : 1}
        stroke="#ffffff"
        strokeWidth={3}
        strokeDasharray={el.kind === 'clone' ? '8 5' : undefined}
      />
      {el.label && (
        <text
          textAnchor="middle"
          dominantBaseline="central"
          fill="#ffffff"
          fontSize={Math.max(12, el.size * 0.28)}
          fontWeight={700}
          stroke={OUTLINE}
          strokeWidth={3}
          paintOrder="stroke"
        >
          {el.label}
        </text>
      )}
    </>
  );
}

function RoleShape({ el }: { el: ElementOf<'role'> }) {
  return (
    <>
      <circle r={el.size / 2} fill={el.color} stroke="#ffffff" strokeWidth={2.5} />
      <text
        textAnchor="middle"
        dominantBaseline="central"
        fill="#ffffff"
        fontSize={el.size * 0.42}
        fontWeight={700}
      >
        {markerText(el.role)}
      </text>
    </>
  );
}

function WaymarkShape({ el }: { el: ElementOf<'waymark'> }) {
  const s = el.size;
  const isLetter = /[A-D]/.test(el.mark);
  return (
    <>
      {isLetter ? (
        <circle r={s / 2} fill={el.color} fillOpacity={0.3} stroke={el.color} strokeWidth={4} />
      ) : (
        <rect
          x={-s / 2}
          y={-s / 2}
          width={s}
          height={s}
          fill={el.color}
          fillOpacity={0.3}
          stroke={el.color}
          strokeWidth={4}
        />
      )}
      <text
        textAnchor="middle"
        dominantBaseline="central"
        fill="#ffffff"
        fontSize={s * 0.55}
        fontWeight={700}
        stroke={OUTLINE}
        strokeWidth={3}
        paintOrder="stroke"
      >
        {el.mark}
      </text>
    </>
  );
}

function fanPath(r: number, angle: number): string {
  const a1 = ((-90 - angle / 2) * Math.PI) / 180;
  const a2 = ((-90 + angle / 2) * Math.PI) / 180;
  const large = angle > 180 ? 1 : 0;
  const p = (a: number) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  return `M 0 0 L ${p(a1)} A ${r} ${r} 0 ${large} 1 ${p(a2)} Z`;
}

function AoeShape({ el }: { el: ElementOf<'aoe'> }) {
  const style = { fill: el.color, fillOpacity: 0.45, stroke: el.color, strokeWidth: 3 };
  switch (el.shape) {
    case 'circle':
      return <circle r={el.radius} {...style} />;
    case 'fan':
      return el.angle >= 360 ? <circle r={el.radius} {...style} /> : <path d={fanPath(el.radius, el.angle)} {...style} />;
    case 'donut': {
      const R = el.radius;
      const r = Math.min(el.innerRadius, R - 1);
      const d = `M ${-R} 0 A ${R} ${R} 0 1 0 ${R} 0 A ${R} ${R} 0 1 0 ${-R} 0 Z M ${-r} 0 A ${r} ${r} 0 1 1 ${r} 0 A ${r} ${r} 0 1 1 ${-r} 0 Z`;
      return <path d={d} fillRule="evenodd" {...style} />;
    }
    case 'line':
      return <rect x={-el.width / 2} y={-el.length} width={el.width} height={el.length} {...style} />;
    case 'rect':
      return <rect x={-el.width / 2} y={-el.length / 2} width={el.width} height={el.length} {...style} />;
  }
}

function ZoneShape({ el }: { el: ElementOf<'zone'> }) {
  const style = {
    fill: el.color,
    fillOpacity: 0.3,
    stroke: el.color,
    strokeWidth: 4,
    strokeDasharray: el.kind === 'safe' ? '12 8' : undefined,
  };
  return el.shape === 'circle' ? (
    <circle r={el.width / 2} {...style} />
  ) : (
    <rect x={-el.width / 2} y={-el.height / 2} width={el.width} height={el.height} {...style} />
  );
}

function ArrowShape({ el }: { el: ElementOf<'arrow'> }) {
  const half = el.length / 2;
  const sw = el.strokeWidth;
  const headLen = el.head ? Math.min(sw * 3.5, el.length * 0.6) : 0;
  const headW = sw * 2.6;
  return (
    <>
      {/* 透明的粗線，讓細線也容易點選 */}
      <line x1={0} y1={half} x2={0} y2={-half} stroke="transparent" strokeWidth={Math.max(sw * 4, 24)} />
      <line
        x1={0}
        y1={half}
        x2={0}
        y2={-half + headLen * 0.8}
        stroke={el.color}
        strokeWidth={sw}
        strokeLinecap={el.dashed ? 'butt' : 'round'}
        strokeDasharray={el.dashed ? `${sw * 2} ${sw * 1.5}` : undefined}
      />
      {el.head && (
        <polygon points={`0,${-half} ${-headW},${-half + headLen} ${headW},${-half + headLen}`} fill={el.color} />
      )}
    </>
  );
}

function TextShape({ el }: { el: ElementOf<'text'> }) {
  return (
    <text
      textAnchor="middle"
      dominantBaseline="central"
      fill={el.color}
      fontSize={el.fontSize}
      fontWeight={el.bold ? 700 : 400}
      stroke={OUTLINE}
      strokeWidth={Math.max(2, el.fontSize * 0.1)}
      paintOrder="stroke"
    >
      {el.text}
    </text>
  );
}

function ImageShape({ el }: { el: ElementOf<'image'> }) {
  const url = useAssetUrl(el.assetId);
  const box = { x: -el.width / 2, y: -el.height / 2, width: el.width, height: el.height };
  if (!url) {
    return (
      <>
        <rect {...box} fill="#333a46" stroke="#7a8699" strokeDasharray="8 6" />
        <text textAnchor="middle" dominantBaseline="central" fill="#aab4c3" fontSize={24}>
          {url === null ? '圖片遺失' : '載入中'}
        </text>
      </>
    );
  }
  return <image href={url} {...box} preserveAspectRatio="xMidYMid meet" />;
}

function Shape({ el }: { el: BoardElement }) {
  switch (el.type) {
    case 'arena':
      return <ArenaShape el={el} />;
    case 'enemy':
      return <EnemyShape el={el} />;
    case 'role':
      return <RoleShape el={el} />;
    case 'waymark':
      return <WaymarkShape el={el} />;
    case 'aoe':
      return <AoeShape el={el} />;
    case 'zone':
      return <ZoneShape el={el} />;
    case 'arrow':
      return <ArrowShape el={el} />;
    case 'text':
      return <TextShape el={el} />;
    case 'image':
      return <ImageShape el={el} />;
  }
}

/** 顯示選項：條件與個人視角 */
export interface ViewOptions {
  /** edit：不成立的元素淡化顯示；battle：不成立或未決定的元素不顯示 */
  mode: 'edit' | 'battle';
  /** 條件選擇；null＝不套用條件（編輯模式全部顯示） */
  choices: Choices | null;
  myRole: Role | null;
  /** 近戰／遠程 DPS（判斷「近戰 DPS」等職位類別用）；null＝依慣例 */
  dpsKind: DpsKind | null;
  /** 個人視角：高亮自己的角色與路線，淡化其他職位 */
  personal: boolean;
  /** 個人視角下其他職位元素的透明度倍率 */
  othersOpacity: number;
}

export const DEFAULT_VIEW: ViewOptions = { mode: 'edit', choices: null, myRole: null, dpsKind: null, personal: false, othersOpacity: 0.35 };

export const HIGHLIGHT_FILTER_ID = 'rp-highlight';

export function elementRole(el: BoardElement): Owner | null {
  return el.type === 'role' ? el.role : (el.owner ?? null);
}

export interface ElementViewProps {
  el: BoardElement;
  view?: ViewOptions;
  /** 編輯模式：可點選拖曳（鎖定元素不接收點擊，需從圖層列表選取） */
  interactive?: boolean;
  onPointerDown?: (e: ReactPointerEvent<SVGGElement>, el: BoardElement) => void;
}

export function ElementView({ el, view = DEFAULT_VIEW, interactive, onPointerDown }: ElementViewProps) {
  let opacity = el.opacity;
  const cond = view.choices ? evaluate(el.when, view.choices) : true;
  if (cond !== true) {
    if (view.mode === 'battle') return null;
    opacity *= cond === false ? 0.15 : 0.35;
  }
  const role = elementRole(el);
  const mine = view.personal && !!view.myRole && !!role && ownerIncludes(role, view.myRole, view.dpsKind);
  if (view.personal && view.myRole && role && !mine) opacity *= view.othersOpacity;
  const clickable = interactive && !el.locked;
  return (
    <g
      transform={elementTransform(el)}
      opacity={opacity}
      filter={mine ? `url(#${HIGHLIGHT_FILTER_ID})` : undefined}
      style={{ pointerEvents: clickable ? undefined : 'none', cursor: clickable ? 'move' : undefined }}
      onPointerDown={clickable && onPointerDown ? (e) => onPointerDown(e, el) : undefined}
    >
      {mine && el.type === 'role' && <circle r={el.size / 2 + 9} fill="none" stroke="#ffe14a" strokeWidth={5} />}
      <Shape el={el} />
    </g>
  );
}
