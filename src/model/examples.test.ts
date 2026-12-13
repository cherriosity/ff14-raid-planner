/** examples/ 內的範例 JSON 必須能被匯入（通過 schema），且條件檢查沒有錯誤。 */
import { describe, expect, it } from 'vitest';
import { parseExport } from '../storage/io';
import { validatePlan } from '../engine/validate';

const files = import.meta.glob<string>('../../examples/*.json', { query: '?raw', import: 'default', eager: true });

describe('範例 JSON', () => {
  it('至少有一個範例', () => expect(Object.keys(files).length).toBeGreaterThan(0));
  for (const [name, text] of Object.entries(files)) {
    it(name, () => {
      const data = parseExport(text);
      const issues = validatePlan(data.plan);
      expect(issues.filter((i) => i.level === 'error')).toEqual([]);
    });
  }
});
