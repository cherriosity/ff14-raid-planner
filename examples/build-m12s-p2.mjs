// 範例資料產生器：ヘビー級零式4層後半（M12S 後半）
// 攻略內容依使用者指定的 Game8 攻略頁（https://game8.jp/ff14/757988，2026-12-11 更新版）重新繪製，
// 時間依使用者提供的騰訊文件時間軸。程式本身不含任何攻略邏輯，這只是產生「使用者資料」的腳本。
// 執行：node examples/build-m12s-p2.mjs  → 產生 examples/M12S後半_Game8.json
//
// 設計原則：戰鬥視窗預設只有 240×280，所以
// - 場地幾乎填滿畫面，職位、標記、文字都用大尺寸（文字 ≥ 52，約 12px 以上）
// - 畫面上只放最關鍵的幾個大字；完整說明寫在頁面名稱（戰鬥視窗上方的機制名稱）

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

let seq = 0;
const id = (p = 'e') => `${p}-${(++seq).toString(36)}`;
const C = 500; // 畫布中心
const R = 480; // 場地半徑（幾乎填滿畫布）
const P = (nx, ny) => ({ x: Math.round(C + nx * R), y: Math.round(C + ny * R) });
const rot = ([nx, ny], deg) => {
  const a = (deg * Math.PI) / 180;
  return [nx * Math.cos(a) - ny * Math.sin(a), nx * Math.sin(a) + ny * Math.cos(a)];
};
const base = (name, pos, extra = {}) => ({ id: id(), name, ...pos, rotation: 0, scale: 1, opacity: 1, locked: false, ...extra });

const COLORS = { MT: '#3d6fe0', ST: '#3d6fe0', H1: '#3fae5a', H2: '#3fae5a', D1: '#c8453c', D2: '#c8453c', D3: '#c8453c', D4: '#c8453c' };
const MARK_COLORS = { A: '#ff5a5a', B: '#ffd84a', C: '#4ab8ff', D: '#d880ff', 1: '#ff5a5a', 2: '#ffd84a', 3: '#4ab8ff', 4: '#d880ff' };
const YEL = '#ffe14a';
const GRN = '#5ee07a';
const PNK = '#ff7ae0';
const ORG = '#ff9a4a';

// ---- 元素 ----
const arena = () => base('場地', P(0, 0), { type: 'arena', shape: 'circle', width: 2 * R, height: 2 * R, grid: false, color: '#2a3240', locked: true });
const STD_ANGLE = { A: 0, 2: 45, B: 90, 3: 135, C: 180, 4: 225, D: 270, 1: 315 };
const markPos = (m, offset = 0, r = 0.86) => {
  const a = ((STD_ANGLE[m] + offset) * Math.PI) / 180;
  return [Math.sin(a) * r, -Math.cos(a) * r];
};
/** offset：-90 代表以 B 為北（模倣細胞的圖解方向） */
const waymarks = (offset = 0) =>
  Object.keys(STD_ANGLE).map((m) => base('標記 ' + m, P(...markPos(m, offset)), { type: 'waymark', mark: m, size: 64, color: MARK_COLORS[m], locked: true }));
const boss = (nx = 0, ny = 0, rotation = 0, size = 110) => base('BOSS', P(nx, ny), { type: 'enemy', kind: 'boss', label: 'BOSS', size, color: '#c04040', rotation });
const clone = (nx, ny, label = '分身', extra = {}) => base(label, P(nx, ny), { type: 'enemy', kind: 'clone', label, size: 90, color: '#a060d0', ...extra });
const role = (r, nx, ny) => base(r, P(nx, ny), { type: 'role', role: r, size: 88, color: COLORS[r] });
Object.assign(COLORS, { TANK: '#3d6fe0', HEALER: '#3fae5a', MELEE_DPS: '#c8453c', RANGED_DPS: '#c8453c' });
const text = (t, nx, ny, size = 60, color = '#ffffff', extra = {}) => base(t, P(nx, ny), { type: 'text', text: t, fontSize: size, bold: true, color, ...extra });
const aoeCircle = (nx, ny, radius, color = '#ff7a30', extra = {}) =>
  base('圓形 AOE', P(nx, ny), { type: 'aoe', shape: 'circle', radius, innerRadius: 0, angle: 360, width: 0, length: 0, color, ...extra });
const aoeFan = (nx, ny, radius, angle, rotation, color = '#ff7a30', extra = {}) =>
  base('扇形 AOE', P(nx, ny), { type: 'aoe', shape: 'fan', radius, innerRadius: 0, angle, width: 0, length: 0, color, rotation, ...extra });
const zone = (kind, nx, ny, w, h = w, extra = {}) =>
  base(kind === 'safe' ? '安全區' : '危險區', P(nx, ny), { type: 'zone', kind, shape: 'circle', width: w, height: h, color: kind === 'safe' ? '#3cc86e' : '#e0443c', ...extra });
const arrow = (ax, ay, bx, by, extra = {}) => {
  const a = P(ax, ay);
  const b = P(bx, by);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return base('移動箭頭', { x: Math.round((a.x + b.x) / 2), y: Math.round((a.y + b.y) / 2) }, {
    type: 'arrow', length: Math.round(Math.hypot(dx, dy)), strokeWidth: 16, head: true, dashed: false,
    color: '#ffd24a', rotation: Math.round((Math.atan2(dx, -dy) * 180) / Math.PI), ...extra,
  });
};
/** 多行大字（每行一個元素） */
const lines = (ls, nx, ny, size = 60, color = '#ffffff') => ls.map((l, i) => text(l, nx, ny + i * (size / R) * 1.2, size, color));
/** 地板圖案（依遊戲場地重畫的簡化版）：中央 X 形淡色帶＋四個正點的淡色菱形格 */
const FLOOR = '#9a86b0';
const floorTile = (name, nx, ny, w, h, rotation) =>
  base(name, P(nx, ny), { type: 'zone', kind: 'danger', shape: 'rect', width: w, height: h, color: FLOOR, opacity: 0.7, rotation, locked: true });
const floor = () => [
  floorTile('地板 X 帶', 0, 0, 0.42 * R, 1.86 * R, 45),
  floorTile('地板 X 帶', 0, 0, 0.42 * R, 1.86 * R, -45),
  ...['A', 'B', 'C', 'D'].map((m) => floorTile('地板 ' + m, ...markPos(m, 0, 0.66), 0.46 * R, 0.46 * R, 45)),
];
const when = (variable, option) => ({ op: 'is', var: variable, option });
/** 設定所屬職位／職位類別（個人視角高亮用） */
const own = (owner, ...els) => els.map((e) => ({ ...e, owner }));

// ---- 條件變數（選項文字＝戰鬥時的按鈕文字）----
const variables = [
  { id: 'rep', name: 'レプリ：闇分身の位置', options: [1, 2, 3, 4].map((n) => ({ id: 'm' + n, label: `闇分身 ${n}` })) },
  { id: 'first', name: 'ドリーム：先に出た分身', options: [{ id: 'x', label: 'X字が先' }, { id: 'cross', label: '十字が先' }] },
  { id: 'safe', name: 'ドリーム：3体分身の安地', options: [{ id: 's12', label: '12安地' }, { id: 's34', label: '34安地' }] },
  { id: 'ac', name: 'ドリーム：Aの分身', options: [{ id: 'stack', label: 'A＝頭割り' }, { id: 'circle', label: 'A＝円範囲' }] },
  { id: 'hole', name: 'ドリーム：空間裂断で吸い込まれた分身', options: [{ id: 'n', label: '北が吸込' }, { id: 's', label: '南が吸込' }] },
  { id: 'island', name: 'ドリーム：円範囲分身が移動した島', options: [{ id: 'b', label: 'B島へ' }, { id: 'd', label: 'D島へ' }] },
];

// ---- 頁面 ----
const pages = [];
const page = (name, time, elements, extra = {}) => {
  pages.push({
    id: id('p'), name, background: null,
    elements: [arena(), ...(extra.relative ? [] : [...floor(), ...waymarks(extra.offset ?? 0)]), ...elements],
    time, leadIn: extra.leadIn ?? 3,
    ...(extra.when ? { when: extra.when } : {}),
    ...(extra.asks ? { asks: extra.asks } : {}),
  });
};
const t = (m, s) => m * 60 + s;
const aoePage = (name, time, word = 'AOE 減傷') => page(name, time, [boss(), text(word, 0, 0.42, 80, YEL)]);

page('開場（Game8 攻略）', 0, [boss()], { leadIn: 0 });
aoePage('全體 AOE：減傷', t(0, 15));

// ---- レプリケーション ----
const repPairs = [['1', ['MT', 'D1']], ['2', ['H2', 'D4']], ['3', ['ST', 'D2']], ['4', ['H1', 'D3']]];
page('レプリ：數字標記 TH左 DPS右', t(0, 27), [
  boss(),
  ...repPairs.flatMap(([m, [th, dps]]) => {
    const [x, y] = markPos(m, 0, 0.6);
    const [lx, ly] = rot([-0.12, 0], STD_ANGLE[m] + 180); // 面向 BOSS 時的左方
    return [role(th, x + lx, y + ly), role(dps, x - lx, y - ly)];
  }),
]);
page('レプリ①：記住闇分身位置', t(0, 38), [
  boss(),
  ...lines(['炎 → 吃闇', '闇 → 吃炎', '無 → 吃闇'], 0, -0.45, 72, YEL),
]);
page('蛇踢：到 BOSS 背面', t(0, 44), [
  aoeFan(0, 0, 2 * R, 180, 90),
  boss(0, 0, 90),
  zone('safe', -0.55, 0, 220),
  text('背面', -0.55, 0, 72, GRN),
]);
// Game8 範例：闇分身在 2（北東）時的位置。其餘依「以闇分身為北」旋轉
// 標記：坦克／補師／近戰DPS／遠程DPS；標籤＝之後要吃的屬性來源（炎＝吃過炎的組）
const repSpots = [
  [['HEALER'], 0.01, -0.71, '闇'],
  [['TANK', 'MELEE_DPS'], 0.07, -0.16, '炎'],
  [['MELEE_DPS'], -0.42, -0.08, '闇'],
  [['RANGED_DPS'], 0.71, 0.0, '闇'],
  [['TANK'], 0.09, 0.42, '闇'],
  [['HEALER', 'RANGED_DPS'], 0.01, 0.74, '炎'],
];
// 實戰來不及選闇分身位置 → 不設條件：固定把闇分身畫在正上方（＝以闇分身為北），
// 不畫場地標點與地板，避免和實際方位混淆
{
  const deg = -45; // Game8 範例的闇分身在北東，轉到正北
  const els = [boss(0, 0, 0, 56)];
  const [cx, cy] = rot([0.52, -0.52], deg);
  els.push(clone(cx * 0.95, cy * 0.95, '闇'), text('↑闇分身＝北', 0.36, -0.86, 48, PNK));
  for (const [markers, x, y, tag] of repSpots) {
    const [rx, ry] = rot([x, y], deg);
    markers.forEach((m, i) => {
      const dx = (i - (markers.length - 1) / 2) * 0.2;
      els.push(role(m, rx + dx, ry));
    });
    const nearBoss = Math.hypot(rx, ry) < 0.3; // 中央那組標籤放上方，避免壓到 BOSS
    els.push(text(tag, rx, nearBoss ? ry - 0.17 : ry + 0.17, 48, tag === '炎' ? ORG : PNK));
  }
  page('レプリ②：以闇分身為北', t(1, 0), els, { relative: true });
}// ---- ダブルソバット ----
const sobat = (who) => [
  aoeFan(0, 0, 2 * R, 180, 0),
  boss(),
  role('MT', 0, -0.4),
  text(`${who} 無敵`, 0, -0.75, 72, YEL),
  zone('safe', 0, 0.55, 240),
  text('其他人', 0, 0.55, 60, GRN),
];
const sobatAfter = () => [
  boss(),
  ...own('MT', aoeCircle(-0.42, -0.45, 200, '#e0443c', { opacity: 0.6 })),
  ...own('ST', aoeCircle(0.42, -0.45, 200, '#e0443c', { opacity: 0.6 })),
  role('MT', -0.42, -0.45),
  role('ST', 0.42, -0.45),
  text('其他人遠離坦克', 0, 0.5, 60, GRN),
];
page('ソバット①：MT無敵 其他人離開', t(1, 9), sobat('MT'));
page('轉身背面→坦克大圓分開', t(1, 16), sobatAfter());

// ---- 模倣細胞（牛子式，B 為北）----
const OFF = -90;
const mp = (m, r = 0.6) => markPos(m, OFF, r);
const mimicRoles = { 2: ['頭割', YEL], 3: ['頭割', YEL], A: ['扇', ORG], C: ['扇', ORG], 1: ['円', PNK], 4: ['円', PNK], B: ['BOSS線', GRN], D: ['不取', '#cccccc'] };
page('模倣細胞：B為北 取線', t(1, 30), [
  boss(0, 0, 0, 80),
  ...Object.entries(mimicRoles).map(([m, [w, c]]) => text(w, ...mp(m, 0.58), 56, c)),
], { offset: OFF });
page('落火：1西 4東 D南 B靠中', t(2, 7), [
  boss(...mp('B', 0.72), 0, 80),
  aoeCircle(...mp('B', 0.5), 80), text('B', ...mp('B', 0.5), 64, MARK_COLORS.B),
  aoeCircle(-0.8, 0, 180), text('1', -0.8, 0, 72, MARK_COLORS[1]),
  aoeCircle(0.8, 0, 180), text('4', 0.8, 0, 72, MARK_COLORS[4]),
  aoeCircle(0, 0.8, 180), text('D', 0, 0.8, 72, MARK_COLORS.D),
  text('以起始位置', 0, 0.15, 56, YEL),
], { offset: OFF });
page('頭割：扇A/C進目標圈', t(2, 15), [
  boss(...mp('B', 0.72), 0, 80),
  zone('safe', -0.38, -0.45, 200), text('2A1D', -0.38, -0.45, 60, YEL),
  zone('safe', 0.38, -0.45, 200), text('3C4B', 0.38, -0.45, 60, YEL),
], { offset: OFF });
page('蛇踢：B側背面', t(2, 20), [
  aoeFan(...mp('B', 0.72), 2 * R, 180, 180),
  boss(...mp('B', 0.72), 180, 80),
  text('背面', 0, -0.9, 64, GRN),
], { offset: OFF });
page('ニア/ファー誘導', t(2, 40), [
  boss(0, -0.35, 0, 80),
  zone('safe', 0, -0.35, 330, 330, { color: '#cccccc' }),
  text('2', -0.16, -0.22, 64, MARK_COLORS[2]), text('3', 0.16, -0.22, 64, MARK_COLORS[3]),
  text('A', -0.58, -0.2, 64, MARK_COLORS.A), text('C', 0.58, -0.2, 64, MARK_COLORS.C),
  text('1/4/B/D', 0, 0.12, 56, YEL),
], { offset: OFF });
page('分身頭割：在2→再到3', t(2, 48), [
  boss(0, -0.35, 0, 80),
  zone('safe', ...mp('2', 0.6), 200), text('2', ...mp('2', 0.6), 64, YEL),
  arrow(...mp('2', 0.45), ...mp('3', 0.45)),
  zone('safe', ...mp('3', 0.6), 200), text('3', ...mp('3', 0.6), 64, YEL),
  text('1/4/B/D', 0, 0.45, 60, YEL),
], { offset: OFF });

// ---- 変異細胞＋マナスフィア ----
page('変異細胞：α/β（坦克α換T）', t(3, 3), [boss(), ...lines(['α 不吃', 'β 要吃'], 0, -0.5, 80, YEL)]);
page('マナスフィア：β碰圖形', t(3, 21), [
  boss(),
  text('北：β 坦克', 0, -0.6, 64, YEL),
  text('南：β H/D ×3', 0, 0.6, 64, YEL),
]);
page('細胞変異：到先吸側', t(3, 22), [
  boss(),
  zone('safe', 0.55, -0.35, 160), zone('safe', 0.55, 0.35, 160),
  text('先吸側', 0.55, 0, 60, GRN),
]);
page('ニア/ファー：分散減傷', t(3, 49), [
  boss(),
  ...lines(['ファー', 'β外 α下'], 0, -0.7, 64, YEL),
  ...lines(['ニア', 'β下 α外'], 0, 0.42, 64, GRN),
]);
aoePage('全體 AOE：減傷', t(3, 56));
page('ソバット②：ST無敵', t(4, 6), sobat('ST'));
page('轉身背面→坦克大圓分開', t(4, 13), sobatAfter());

// ---- アルカディアンドリーム ----
page('ドリーム：記X/十字 交換', t(4, 29), [
  boss(),
  arrow(...markPos('1', 0, 0.6), ...markPos('B', 0, 0.6), { color: MARK_COLORS[1] }),
  arrow(...markPos('4', 0, 0.6), ...markPos('C', 0, 0.6), { color: MARK_COLORS[4] }),
  text('1⇔B', 0, -0.45, 72, YEL),
  text('4⇔C', 0, 0.45, 72, YEL),
], { asks: ['first'] });
page('3體分身：記住安地', t(4, 55), [
  clone(0, -0.6, '北'), clone(0, 0, '円'), clone(0, 0.6, '南'),
  text('記安地', -0.55, 0, 64, YEL),
], { asks: ['safe'] });
// 實戰來不及選 A 的分身 → 不設條件，兩種結果並列在同一張圖
page('A頭割→不動｜A円→交換', t(5, 15), [
  boss(0, 0, 0, 70),
  text('A 頭割り', 0, -0.62, 64, GRN), text('→ 不動', 0, -0.42, 80, GRN),
  text('A 円範囲', 0, 0.38, 64, ORG), text('→ 隔壁交換', 0, 0.58, 80, ORG),
]);
page('退到12側', t(5, 35), [boss(), zone('safe', 0, -0.55, 420, 260), text('12 側', 0, -0.55, 80, GRN)], { when: when('safe', 's12') });
page('退到34側（外側）', t(5, 35), [boss(), zone('safe', 0, 0.6, 420, 240), text('34 外側', 0, 0.6, 80, GRN)], { when: when('safe', 's34') });
const isles = () => [
  ...own('G1', zone('safe', -0.6, 0, 360, 360, { color: '#4a90d9' })),
  ...own('G2', zone('safe', 0.6, 0, 360, 360, { color: '#4a90d9' })),
];
// A 的分身類型改在較空閒時選（只影響 6:10 起的 P2 順序）
page('メテオ：分組上島', t(5, 43), [
  boss(0, 0, 0, 80), ...isles(),
  ...own('G1', text('MT組', -0.6, 0, 64, '#ffffff')),
  ...own('G2', text('ST組', 0.6, 0, 64, '#ffffff')),
], { asks: ['ac'] });
const towers = () => [
  ['H1', -0.78, -0.17], ['MT', -0.42, -0.17], ['D3', -0.78, 0.17], ['D1', -0.42, 0.17],
  ['D2', 0.42, -0.17], ['D4', 0.78, -0.17], ['ST', 0.42, 0.17], ['H2', 0.78, 0.17],
].map(([r, x, y]) => role(r, x, y));
page('塔預告：記住自己的塔', t(5, 49), [boss(0, 0, 0, 70), ...isles(), ...towers()]);
page('アルケイナム：光塔要換', t(5, 57), [
  boss(0, 0, 0, 70), ...isles(), ...towers(),
  text('光塔→換', 0, -0.7, 64, YEL),
]);
const p2Stack = () => [
  boss(0, 0, 0, 70),
  zone('safe', -0.55, 0, 280), text('禁止鎖', -0.55, 0, 60, YEL),
  zone('safe', 0.55, 0, 280), text('攻擊', 0.55, 0, 60, YEL),
];
const p2Circle1 = () => [
  boss(0, 0, 0, 70),
  aoeCircle(...markPos('1', 0, 0.72), 170), text('禁止①', ...markPos('1', 0, 0.72), 56, '#ffffff'),
  aoeCircle(...markPos('2', 0, 0.72), 170), text('攻擊①', ...markPos('2', 0, 0.72), 56, '#ffffff'),
  text('其他人避開', 0, 0.5, 60, GRN),
];
const p2Circle2 = () => [boss(0, 0, 0, 70), ...lines(['攻擊②', '禁止②', '離開放円'], 0, -0.6, 64, YEL), text('（方向攻略未寫）', 0, 0.55, 52, '#cccccc')];
const SF = when('ac', 'stack');
const CF = when('ac', 'circle');
page('P2-1：頭割り', t(6, 10), p2Stack(), { when: SF });
page('P2-1：円①', t(6, 10), p2Circle1(), { when: CF });
page('P2-2：円①', t(6, 15), p2Circle1(), { when: SF });
page('P2-2：頭割り', t(6, 15), p2Stack(), { when: CF });
page('P2-3：頭割り', t(6, 20), p2Stack(), { when: SF });
page('P2-3：円②', t(6, 20), p2Circle2(), { when: CF });
page('P2-4：円②', t(6, 25), p2Circle2(), { when: SF });
page('P2-4：頭割り', t(6, 25), p2Stack(), { when: CF });
page('塔：照屬性處理', t(6, 38), [
  boss(0, 0, 0, 70), ...isles(), ...towers(),
  text('炎 不動', 0, -0.7, 64, ORG),
]);
page('ニア/ファー（死宣要康復）', t(6, 49), [
  boss(0, 0, 0, 70),
  text('遠：圈上', 0, 0.3, 56, GRN),
  zone('safe', ...markPos('3', 0, 0.62), 110), zone('safe', ...markPos('4', 0, 0.62), 110),
  text('近：3/4角', 0, 0.55, 56, PNK),
  ...own('MELEE', text('無職近：南', 0, 0.8, 56, '#ffffff')),
  ...own('RANGED', text('無職遠：北', 0, -0.7, 56, '#ffffff')),
]);
page('空間裂断：記吸入＋島', t(6, 57), [
  boss(),
  ...lines(['12安地：北吸外 南吸內', '34安地：北吸內 南吸外'], 0, 0.42, 52, YEL),
  text('記吸入＋島', 0, -0.55, 64, '#ffffff'),
], { asks: ['hole', 'island'] });
const stackAt = (m1, m2) => [
  boss(),
  ...own('G1', zone('safe', ...markPos(m1, 0, 0.72), 220), text('MT組', ...markPos(m1, 0, 0.72), 56, '#ffffff')),
  ...own('G2', zone('safe', ...markPos(m2, 0, 0.72), 220), text('ST組', ...markPos(m2, 0, 0.72), 56, '#ffffff')),
];
page('頭割り：X字（1/4外側）', t(7, 20), stackAt('1', '4'), { when: when('first', 'x') });
page('頭割り：十字（A/D外側）', t(7, 20), [...stackAt('A', 'D'), text('Game8 只圖解X先', 0, 0.45, 52, '#cccccc')], { when: when('first', 'cross') });
const inOut = (ny) => [
  text('目標圈外', 0, ny, 72, GRN, { when: { op: 'or', items: [{ op: 'and', items: [when('safe', 's12'), when('hole', 'n')] }, { op: 'and', items: [when('safe', 's34'), when('hole', 's')] }] } }),
  text('目標圈內', 0, ny, 72, GRN, { when: { op: 'or', items: [{ op: 'and', items: [when('safe', 's12'), when('hole', 's')] }, { op: 'and', items: [when('safe', 's34'), when('hole', 'n')] }] } }),
];
page('全員到 B 島', t(7, 29), [
  boss(0, 0, 0, 70), zone('danger', -0.6, 0, 360), zone('safe', 0.6, 0, 360), text('全員', 0.6, 0, 72, '#ffffff'), ...inOut(-0.62),
], { when: when('island', 'd') });
page('全員到 D 島', t(7, 29), [
  boss(0, 0, 0, 70), zone('danger', 0.6, 0, 360), zone('safe', -0.6, 0, 360), text('全員', -0.6, 0, 72, '#ffffff'), ...inOut(-0.62),
], { when: when('island', 'b') });
page('頭割り：十字（A/D外側）', t(7, 41), stackAt('A', 'D'), { when: when('first', 'x') });
page('頭割り：X字（1/4外側）', t(7, 41), [...stackAt('1', '4'), text('Game8 只圖解X先', 0, 0.45, 52, '#cccccc')], { when: when('first', 'cross') });
page('最後：躲裂縫的扇', t(7, 44), [boss(), ...inOut(-0.5)]);
aoePage('境中奇夢：全體 AOE', t(7, 51));
page('ソバット③：MT無敵', t(8, 0), sobat('MT'));
page('轉身背面→坦克大圓分開', t(8, 7), sobatAfter());
aoePage('レプリ：不要減傷', t(8, 21), '不要減傷');
aoePage('ヘル①：AOE', t(8, 34));
aoePage('ヘル②：更痛', t(8, 50), '更痛 減傷');
aoePage('時間切れ', t(9, 15), '狂暴');

const now = Date.UTC(2026, 11, 13);
const plan = {
  schemaVersion: 1,
  id: 'example-m12s-p2-game8',
  name: 'M12S 後半（Game8）',
  duty: 'ヘビー級零式4層後半',
  patch: '7.4',
  strategy: 'Game8：レプリ位置固定・牛子式・ドリームワンエース式',
  pages,
  variables,
  createdAt: now,
  updatedAt: now,
};
const file = { format: 'ff14-raid-planner', schemaVersion: 1, exportedAt: now, plan, assets: [] };
const out = fileURLToPath(new URL('./M12S後半_Game8.json', import.meta.url));
writeFileSync(out, JSON.stringify(file, null, 1));
console.log(`pages=${pages.length} → ${out}`);
