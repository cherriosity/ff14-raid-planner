import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createElement } from '../model/factory';
import * as db from '../storage/db';
import { parseExport } from '../storage/io';
import { updatePage, useEditor } from './editorStore';

const meta = { name: '測試', duty: '副本A', patch: '1.0', strategy: '打法' };
const s = () => useEditor.getState();
const page = () => s().plan!.pages.find((p) => p.id === s().pageId)!;

beforeEach(async () => {
  for (const p of await db.getAllPlans()) await db.deletePlan(p.id);
  useEditor.setState({ plan: null, library: [], past: [], future: [], pageId: null, selectedId: null });
  await s().createPlan(meta);
});

describe('editorStore', () => {
  it('建立戰術板後可開啟並寫入資料庫', async () => {
    expect(s().plan?.name).toBe('測試');
    expect(s().library).toHaveLength(1);
    expect(await db.getPlan(s().plan!.id)).toBeTruthy();
  });

  it('復原與重做', () => {
    const before = page().elements.length;
    updatePage((p) => void p.elements.push(createElement({ type: 'text' })));
    expect(page().elements.length).toBe(before + 1);
    s().undo();
    expect(page().elements.length).toBe(before);
    s().redo();
    expect(page().elements.length).toBe(before + 1);
  });

  it('相同 mergeKey 的連續修改合併為一筆歷史', () => {
    updatePage((p) => void (p.name = 'a'), 'k');
    updatePage((p) => void (p.name = 'ab'), 'k');
    updatePage((p) => void (p.name = 'abc'), 'k');
    expect(s().past).toHaveLength(1);
    s().undo();
    expect(page().name).toBe('第 1 頁');
  });

  it('拖曳手勢只產生一筆歷史', () => {
    const id = page().elements[0].id;
    s().beginGesture();
    for (let i = 1; i <= 5; i++) {
      s().live((d) => void (d.pages[0].elements.find((e) => e.id === id)!.x = 500 + i));
    }
    s().endGesture();
    expect(s().past).toHaveLength(1);
    expect(page().elements[0].x).toBe(505);
    s().undo();
    expect(page().elements[0].x).toBe(500);
  });

  it('自動儲存寫入資料庫', async () => {
    updatePage((p) => void (p.name = '改名'));
    await s().flushSave();
    const saved = await db.getPlan(s().plan!.id);
    expect(saved?.pages[0].name).toBe('改名');
  });

  it('複製與刪除戰術板', async () => {
    const id = s().plan!.id;
    await s().duplicatePlan(id);
    expect(s().library).toHaveLength(2);
    await s().deletePlan(id);
    expect(s().library).toHaveLength(1);
    expect(s().plan?.name).toBe('測試 副本');
  });

  it('匯入檔驗證錯誤時給出中文訊息', () => {
    expect(() => parseExport('not json')).toThrow('不是有效的 JSON');
    expect(() => parseExport('{"format":"x"}')).toThrow('不是 FF14 Raid Planner');
    expect(() => parseExport('{"format":"ff14-raid-planner","schemaVersion":999}')).toThrow('版本');
  });
});
