/** ACT 記錄行轉譯測試。記錄行格式依 cactbot LogGuide（260 InCombat、33 ActorControl）。 */
import { describe, expect, it } from 'vitest';
import { translateLogLine } from './overlayplugin';
import { matchSyncRules, ruleMatches, type SyncRule } from './syncRules';

const ts = '2026-01-01T00:00:00.0000000+08:00';

describe('translateLogLine', () => {
  it('260 InCombat：inGameCombat 由 0 變 1 為戰鬥開始，1 變 0 為戰鬥結束', () => {
    const st = { inGameCombat: null as boolean | null };
    expect(translateLogLine(['260', ts, '0', '0', '1', '1'], st)).toBeNull(); // 第一次只記錄狀態
    expect(translateLogLine(['260', ts, '1', '1', '1', '1'], st)).toEqual({ type: 'combatStart' });
    expect(translateLogLine(['260', ts, '1', '1', '0', '0'], st)).toBeNull();
    expect(translateLogLine(['260', ts, '0', '0', '1', '1'], st)).toEqual({ type: 'combatEnd' });
  });

  it('33 Director：滅團與勝利', () => {
    const st = { inGameCombat: false };
    expect(translateLogLine(['33', ts, '80037569', '40000005', '00', '00', '00', '00'], st)).toEqual({ type: 'wipe' });
    expect(translateLogLine(['33', ts, '80037569', '4000000F', '00', '00', '00', '00'], st)).toEqual({ type: 'wipe' });
    expect(translateLogLine(['33', ts, '80037569', '40000003', '00', '00', '00', '00'], st)).toEqual({ type: 'combatEnd' });
    expect(translateLogLine(['33', ts, '80037569', '40000001', '00', '00', '00', '00'], st)).toBeNull();
  });

  it('其他記錄行不產生事件', () => {
    expect(translateLogLine(['00', ts, '0039', '', 'hello'], { inGameCombat: null })).toBeNull();
  });
});

describe('syncRules', () => {
  const rule = (p: Partial<SyncRule>): SyncRule => ({
    id: 'r',
    name: '',
    match: '',
    regex: false,
    time: 60,
    phaseId: null,
    once: true,
    ...p,
  });

  it('文字與正規表示式比對', () => {
    expect(ruleMatches(rule({ match: 'ABC' }), 'xxABCxx')).toBe(true);
    expect(ruleMatches(rule({ match: 'abc' }), 'xxABCxx')).toBe(false);
    expect(ruleMatches(rule({ match: '^21\\|', regex: true }), '21|x')).toBe(true);
    expect(ruleMatches(rule({ match: '(', regex: true }), '(')).toBe(false); // 無效正規表示式不丟例外
    expect(ruleMatches(rule({ match: '' }), 'anything')).toBe(false);
  });

  it('符合時產生校正事件，once 規則每場只觸發一次', () => {
    const fired = new Set<string>();
    const rules = [rule({ match: 'X', phaseId: 'p2' })];
    expect(matchSyncRules(rules, 'aXb', fired)).toEqual({ type: 'sync', time: 60, phaseId: 'p2' });
    expect(matchSyncRules(rules, 'aXb', fired)).toBeNull();
    fired.clear();
    expect(matchSyncRules(rules, 'aXb', fired)).not.toBeNull();
  });
});
