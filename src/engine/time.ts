/** 時間格式工具：秒 ↔ 「m:ss」或「m:ss.s」 */

export function formatTime(sec: number, withTenths = false): string {
  const neg = sec < 0;
  const abs = Math.abs(sec);
  const m = Math.floor(abs / 60);
  const s = abs - m * 60;
  const ss = withTenths ? s.toFixed(1).padStart(4, '0') : String(Math.floor(s)).padStart(2, '0');
  return `${neg ? '-' : ''}${String(m).padStart(2, '0')}:${ss}`;
}

/** 解析「90」「1:30」「01:30.5」；無效時回傳 null */
export function parseTime(text: string): number | null {
  const t = text.trim();
  if (t === '') return null;
  const m = /^(\d+):(\d{1,2}(?:\.\d+)?)$/.exec(t);
  if (m) {
    const s = Number(m[2]);
    if (s >= 60) return null;
    return Number(m[1]) * 60 + s;
  }
  if (/^\d+(\.\d+)?$/.test(t)) return Number(t);
  return null;
}
