/** 左側：頁面列表（新增、以圖片新增、複製、刪除、重新命名、拖曳排序）。 */
import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { Page } from '../model/types';
import { createPage } from '../model/factory';
import { clonePage, moveItem } from '../model/ops';
import { PageThumbnail } from '../render/PageView';
import { ACCEPTED_IMAGE_TYPES, pickFiles, saveImageFile } from '../storage/assets';
import { useEditor } from '../store/editorStore';
import { PageItemInfo } from './PageItemInfo';
import { sortPagesByTime } from '../engine/timeline';
import { useUi } from '../store/uiStore';

export function PagesPanel() {
  const plan = useEditor((s) => s.plan);
  const pageId = useEditor((s) => s.pageId);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  if (!plan) return null;
  const { update, selectPage, notify } = useEditor.getState();

  function addPage() {
    const i = plan!.pages.findIndex((p) => p.id === pageId);
    const page = createPage(`第 ${plan!.pages.length + 1} 頁`);
    update((p) => {
      p.pages.splice(i + 1, 0, page);
    });
    selectPage(page.id);
  }

  async function addImagePages() {
    const files = await pickFiles(ACCEPTED_IMAGE_TYPES, true);
    if (files.length === 0) return;
    const pages: Page[] = [];
    for (const f of files) {
      try {
        const img = await saveImageFile(f);
        const page = createPage(f.name.replace(/\.[^.]+$/, ''), false);
        page.background = { assetId: img.id, opacity: 1 };
        pages.push(page);
      } catch (e) {
        notify((e as Error).message, 'error');
      }
    }
    if (pages.length === 0) return;
    const i = useEditor.getState().plan!.pages.findIndex((p) => p.id === pageId);
    update((p) => {
      p.pages.splice(i + 1, 0, ...pages);
    });
    selectPage(pages[0].id);
  }

  function duplicate(index: number) {
    const copy = clonePage(plan!.pages[index]);
    update((p) => {
      p.pages.splice(index + 1, 0, copy);
    });
    selectPage(copy.id);
  }

  function remove(index: number) {
    const page = plan!.pages[index];
    if (plan!.pages.length <= 1) return;
    if (!confirm(`確定要刪除頁面「${page.name}」嗎？（可用復原還原）`)) return;
    update((p) => {
      p.pages.splice(index, 1);
    });
  }

  function rename(id: string, name: string) {
    update((p) => {
      const page = p.pages.find((x) => x.id === id);
      if (page) page.name = name.trim() || page.name;
    });
    setEditingId(null);
  }

  /** 由指標位置計算插入位置（0～頁數） */
  function indexAt(clientY: number): number {
    const items = listRef.current?.querySelectorAll<HTMLElement>('[data-page-index]') ?? [];
    for (const item of items) {
      const r = item.getBoundingClientRect();
      if (clientY < r.top + r.height / 2) return Number(item.dataset.pageIndex);
    }
    return items.length;
  }

  function onGripDown(e: ReactPointerEvent<HTMLElement>, i: number) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragIndex(i);
    setDropIndex(i);
  }

  function onGripMove(e: ReactPointerEvent<HTMLElement>) {
    if (dragIndex === null) return;
    setDropIndex(indexAt(e.clientY));
  }

  function onGripUp() {
    if (dragIndex !== null && dropIndex !== null && dropIndex !== dragIndex && dropIndex !== dragIndex + 1) {
      const from = dragIndex;
      const to = from < dropIndex ? dropIndex - 1 : dropIndex;
      update((p) => moveItem(p.pages, from, to));
    }
    setDragIndex(null);
    setDropIndex(null);
  }

  const dragging = dragIndex !== null;

  return (
    <aside className="panel pages-panel">
      <div className="panel-header">
        <span>頁面</span>
        <span className="muted">{plan.pages.length} 頁</span>
      </div>
      <div className="panel-actions">
        <button onClick={addPage}>＋ 新增頁面</button>
        <button onClick={() => void addImagePages()} title="上傳已製作好的攻略圖，每張圖片成為一頁">
          ＋ 以圖片新增
        </button>
      </div>
      <div className="panel-actions">
        <button onClick={() => update((p) => sortPagesByTime(p))} title="依戰鬥階段與顯示時間重新排列頁面">
          依時間排序
        </button>
        <button onClick={() => useUi.getState().open('phases')}>戰鬥階段</button>
      </div>
      <ol className={'page-list' + (dragging ? ' dragging' : '')} ref={listRef}>
        {plan.pages.map((page, i) => (
          <li
            key={page.id}
            data-page-index={i}
            className={
              'page-item' +
              (page.id === pageId ? ' active' : '') +
              (dragging && dropIndex === i ? ' drop-before' : '') +
              (dragIndex === i ? ' drag-source' : '')
            }
            onClick={() => selectPage(page.id)}
          >
            <span
              className="page-grip"
              title="拖曳以調整順序"
              onPointerDown={(e) => onGripDown(e, i)}
              onPointerMove={onGripMove}
              onPointerUp={onGripUp}
              onPointerCancel={() => (setDragIndex(null), setDropIndex(null))}
            >
              <span className="page-index">{i + 1}</span>
              ⋮⋮
            </span>
            <div className="page-thumb">
              <PageThumbnail page={page} />
            </div>
            <div className="page-info">
              {editingId === page.id ? (
                <input
                  autoFocus
                  defaultValue={page.name}
                  onClick={(e) => e.stopPropagation()}
                  onBlur={(e) => rename(page.id, e.currentTarget.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') rename(page.id, e.currentTarget.value);
                    if (e.key === 'Escape') setEditingId(null);
                  }}
                />
              ) : (
                <span className="page-name" onDoubleClick={() => setEditingId(page.id)} title="雙擊重新命名">
                  {page.name}
                </span>
              )}
              <PageItemInfo page={page} />
              <div className="page-item-actions">
                <button
                  className="small"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingId(page.id);
                  }}
                >
                  命名
                </button>
                <button
                  className="small"
                  onClick={(e) => {
                    e.stopPropagation();
                    duplicate(i);
                  }}
                >
                  複製
                </button>
                <button
                  className="small danger"
                  disabled={plan.pages.length <= 1}
                  title={plan.pages.length <= 1 ? '至少需要保留一頁' : undefined}
                  onClick={(e) => {
                    e.stopPropagation();
                    remove(i);
                  }}
                >
                  刪除
                </button>
              </div>
            </div>
          </li>
        ))}
        <li className={'page-drop-end' + (dragging && dropIndex === plan.pages.length ? ' drop-before' : '')} />
      </ol>
    </aside>
  );
}
