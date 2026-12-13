/** 中央畫布：顯示目前頁面，處理元素拖曳、旋轉、縮放。 */
import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { CANVAS_SIZE } from '../model/schema';
import { findElement, findPage } from '../model/ops';
import { elementTransform, localBounds, normalizeAngle, toWorld } from '../model/geometry';
import type { BoardElement } from '../model/types';
import { BOARD_BG, PageContent, VIEWBOX } from '../render/PageView';
import { useEditor } from '../store/editorStore';
import { useUi } from '../store/uiStore';
import { useBattle } from '../store/battleStore';
import { usePrefs } from '../store/prefsStore';
import type { ViewOptions } from '../render/ElementView';
import { CanvasPreviewBar } from './CanvasPreviewBar';

type Drag =
  | { mode: 'move'; id: string; sx: number; sy: number; ox: number; oy: number }
  | { mode: 'rotate'; id: string }
  | { mode: 'scale'; id: string; d0: number; s0: number };

const HANDLE_R = 11;

export function Canvas() {
  const plan = useEditor((s) => s.plan);
  const pageId = useEditor((s) => s.pageId);
  const selectedId = useEditor((s) => s.selectedId);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const follow = useUi((s) => s.follow);
  const preview = useUi((s) => s.preview);
  const battleChoices = useBattle((s) => s.choices);
  const battleStarted = useBattle((s) => s.clock.running || s.clock.base > 0);
  const myRole = usePrefs((s) => s.myRole);
  const dpsKind = usePrefs((s) => s.myDpsKind);
  const personal = usePrefs((s) => s.personal);
  const othersOpacity = usePrefs((s) => s.othersOpacity);

  if (!plan) return null;
  const page = findPage(plan, pageId);
  if (!page) return null;
  const selected = page.elements.find((e) => e.id === selectedId);
  const view: ViewOptions = {
    mode: 'edit',
    choices: follow && battleStarted ? battleChoices : preview,
    myRole,
    dpsKind,
    personal,
    othersOpacity,
  };

  function toCanvas(e: { clientX: number; clientY: number }) {
    const svg = svgRef.current!;
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    return { x: pt.x, y: pt.y };
  }

  function start(e: ReactPointerEvent, d: Drag) {
    e.stopPropagation();
    e.preventDefault();
    drag.current = d;
    useEditor.getState().beginGesture();
    svgRef.current?.setPointerCapture(e.pointerId);
  }

  function onElementDown(e: ReactPointerEvent<SVGGElement>, el: BoardElement) {
    if (e.button !== 0) return;
    useEditor.getState().select(el.id);
    const p = toCanvas(e);
    start(e, { mode: 'move', id: el.id, sx: p.x, sy: p.y, ox: el.x, oy: el.y });
  }

  function onMove(e: ReactPointerEvent<SVGSVGElement>) {
    const d = drag.current;
    if (!d) return;
    const p = toCanvas(e);
    useEditor.getState().live((draft) => {
      const el = findElement(draft, pageId, d.id);
      if (!el) return;
      if (d.mode === 'move') {
        el.x = Math.round(d.ox + p.x - d.sx);
        el.y = Math.round(d.oy + p.y - d.sy);
      } else if (d.mode === 'rotate') {
        let a = (Math.atan2(p.y - el.y, p.x - el.x) * 180) / Math.PI + 90;
        a = e.shiftKey ? Math.round(a / 15) * 15 : Math.round(a);
        el.rotation = normalizeAngle(a);
      } else {
        const dist = Math.hypot(p.x - el.x, p.y - el.y);
        const s = Math.min(10, Math.max(0.1, (d.s0 * dist) / Math.max(d.d0, 1)));
        el.scale = Math.round(s * 100) / 100;
      }
    });
  }

  function onUp() {
    if (!drag.current) return;
    drag.current = null;
    useEditor.getState().endGesture();
  }

  let handles = null;
  if (selected) {
    const b = localBounds(selected);
    const pad = 6 / selected.scale;
    const r = (selected.rotation * Math.PI) / 180;
    const top = toWorld(selected, 0, b.y);
    const rot = { x: top.x + 40 * Math.sin(r), y: top.y - 40 * Math.cos(r) };
    const corner = toWorld(selected, b.x + b.w, b.y + b.h);
    const canEdit = !selected.locked;
    handles = (
      <g>
        <g transform={elementTransform(selected)} style={{ pointerEvents: 'none' }}>
          <rect
            x={b.x - pad}
            y={b.y - pad}
            width={b.w + pad * 2}
            height={b.h + pad * 2}
            fill="none"
            stroke={canEdit ? '#3d8bfd' : '#e0a040'}
            strokeWidth={2}
            strokeDasharray="6 4"
            vectorEffect="non-scaling-stroke"
          />
        </g>
        {canEdit && (
          <>
            <line x1={top.x} y1={top.y} x2={rot.x} y2={rot.y} stroke="#3d8bfd" strokeWidth={2} />
            <circle
              cx={rot.x}
              cy={rot.y}
              r={HANDLE_R}
              fill="#ffffff"
              stroke="#3d8bfd"
              strokeWidth={3}
              style={{ cursor: 'grab' }}
              onPointerDown={(e) => start(e, { mode: 'rotate', id: selected.id })}
            >
              <title>旋轉（按住 Shift 以 15 度為單位）</title>
            </circle>
            <rect
              x={corner.x - HANDLE_R}
              y={corner.y - HANDLE_R}
              width={HANDLE_R * 2}
              height={HANDLE_R * 2}
              fill="#3d8bfd"
              stroke="#ffffff"
              strokeWidth={2}
              style={{ cursor: 'nwse-resize' }}
              onPointerDown={(e) => {
                const p = toCanvas(e);
                start(e, {
                  mode: 'scale',
                  id: selected.id,
                  d0: Math.hypot(p.x - selected.x, p.y - selected.y),
                  s0: selected.scale,
                });
              }}
            >
              <title>縮放</title>
            </rect>
          </>
        )}
      </g>
    );
  }

  return (
    <div className="canvas-wrap">
      <CanvasPreviewBar />
      <svg
        ref={svgRef}
        className="board-canvas"
        viewBox={VIEWBOX}
        preserveAspectRatio="xMidYMid meet"
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget || (e.target as Element).classList.contains('board-bg')) {
            useEditor.getState().select(null);
          }
        }}
      >
        <rect className="board-bg" width={CANVAS_SIZE} height={CANVAS_SIZE} fill={BOARD_BG} />
        <PageContent page={page} view={view} interactive onElementPointerDown={onElementDown} />
        {handles}
      </svg>
    </div>
  );
}
