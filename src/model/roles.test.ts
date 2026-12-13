import { describe, expect, it } from 'vitest';
import { ownerIncludes } from './roles';

describe('職位類別', () => {
  it('單一職位只符合自己', () => {
    expect(ownerIncludes('D3', 'D3')).toBe(true);
    expect(ownerIncludes('D3', 'D4')).toBe(false);
  });
  it('坦克、治療、DPS、TH', () => {
    expect(ownerIncludes('TANK', 'ST')).toBe(true);
    expect(ownerIncludes('TANK', 'H1')).toBe(false);
    expect(ownerIncludes('HEALER', 'H2')).toBe(true);
    expect(ownerIncludes('TH', 'MT')).toBe(true);
    expect(ownerIncludes('TH', 'D1')).toBe(false);
    expect(ownerIncludes('DPS', 'D4')).toBe(true);
  });
  it('近戰／遠程 DPS：未設定時 D1/D2 近戰、D3/D4 遠程，可由玩家設定覆蓋', () => {
    expect(ownerIncludes('MELEE_DPS', 'D2')).toBe(true);
    expect(ownerIncludes('RANGED_DPS', 'D3')).toBe(true);
    expect(ownerIncludes('MELEE_DPS', 'D3', 'melee')).toBe(true);
    expect(ownerIncludes('RANGED_DPS', 'D3', 'melee')).toBe(false);
    expect(ownerIncludes('MELEE_DPS', 'MT', 'melee')).toBe(false); // 坦克不受 DPS 類型影響
  });
  it('近戰組含坦克、遠程組含治療', () => {
    expect(ownerIncludes('MELEE', 'MT')).toBe(true);
    expect(ownerIncludes('MELEE', 'D1')).toBe(true);
    expect(ownerIncludes('MELEE', 'H1')).toBe(false);
    expect(ownerIncludes('RANGED', 'H2')).toBe(true);
    expect(ownerIncludes('RANGED', 'D4')).toBe(true);
  });
  it('MT 組／ST 組', () => {
    expect(['MT', 'H1', 'D1', 'D3'].every((r) => ownerIncludes('G1', r as never))).toBe(true);
    expect(['ST', 'H2', 'D2', 'D4'].every((r) => ownerIncludes('G2', r as never))).toBe(true);
    expect(ownerIncludes('G1', 'ST')).toBe(false);
  });
});
