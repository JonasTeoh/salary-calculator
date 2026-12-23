// 资料结构、计算薪水、格式化。所有计算都在这里，画面只负责显示。
import { Lang, tx, monthShort, FONT_SCALES } from './i18n';

export type PayMode = 'hourly' | 'monthly';

export type Rates = {
  mode: PayMode;       // 时薪还是月薪
  hourly: number;      // 时薪：正常每小时薪水
  monthly: number;     // 月薪：每个月多少
  workDays: number[];  // 月薪：哪几天做工（0 = 星期日 … 6 = 星期六）
  ot: number;          // 时薪：加班每小时薪水；月薪：加班是时薪的几倍
  holiday: number;     // 时薪：假日每小时薪水；月薪：假日是时薪的几倍
  normalHours: number; // 每天正常工作几小时，超过算加班（月薪也用它算时薪）
  breakMin: number;    // 每天休息几分钟（不算薪水）
};

export type Settings = Rates & {
  currency: string;
  satHoliday: boolean;
  sunHoliday: boolean;
  lang: Lang;
  workStart: number; // 正常上班时间（从午夜起的分钟），补登记录的默认
  workEnd: number;   // 正常下班时间
  fontScale: number; // 字体大小，FONT_SCALES 其中一个
  otMult: number;    // 月薪：加班是时薪的几倍（跟时薪的 ot 分开存，换来换去不会弄丢）
  holMult: number;   // 月薪：假日是时薪的几倍
};

export type Entry = {
  id: string;
  start: number;        // 上班时间（毫秒）
  end: number | null;   // 下班时间（毫秒）；null = 还在上班
  holiday: boolean;
  rates: Rates;         // 打卡时的薪水，之后改设置不会乱改以前的记录
  byClock?: boolean;    // 用打卡按钮记的（可以撤销）；补登或修改过的没有
  mult?: number;        // 特别日子：这一笔全部按「正常时薪 × 倍数」算
  leave?: boolean;      // 有薪假期：这段时间按正常时薪算钱（不算加班、不算假日）
  noOt?: boolean;       // 自愿加班：超过正常时间的部分照样记时间，但没有加班费
};

export type Data = {
  version: 1;
  settings: Settings;
  entries: Entry[];
  dayType: Record<string, boolean>; // 某天手动设为假日(true)/平日(false)
};

export const DEFAULT_SETTINGS: Settings = {
  mode: 'hourly',
  hourly: 0,
  monthly: 0,
  workDays: [1, 2, 3, 4, 5],
  ot: 0,
  holiday: 0,
  normalHours: 8,
  breakMin: 0,
  currency: 'RM',
  satHoliday: false,
  sunHoliday: true,
  lang: 'en',
  workStart: 8 * 60,
  workEnd: 17 * 60,
  fontScale: 0.88, // 标准
  otMult: 1.5,
  holMult: 2,
};

export const emptyData = (): Data => ({ version: 1, settings: { ...DEFAULT_SETTINGS }, entries: [], dayType: {} });

export const ratesOf = (s: Settings): Rates => ({
  mode: s.mode, hourly: s.hourly, monthly: s.monthly, workDays: [...s.workDays],
  ot: s.mode === 'monthly' ? s.otMult : s.ot,
  holiday: s.mode === 'monthly' ? s.holMult : s.holiday,
  normalHours: s.normalHours, breakMin: s.breakMin,
});

// 某个月有几个做工天（例如做一至五，2026年12月有 23 天）
export function workDaysIn(y: number, m: number, days: number[]) {
  const n = new Date(y, m + 1, 0).getDate();
  let c = 0;
  for (let d = 1; d <= n; d++) if (days.includes(new Date(y, m, d).getDay())) c++;
  return c;
}

// 某一天用的时薪。月薪 = 月薪 ÷ 那个月的做工天 ÷ 每天正常几小时
export function ratesAt(r: Rates, t: number) {
  if (r.mode !== 'monthly') return { base: r.hourly, ot: r.ot, holiday: r.holiday, daily: 0, days: 0 };
  const d = new Date(t);
  const days = workDaysIn(d.getFullYear(), d.getMonth(), r.workDays);
  const daily = days > 0 ? r.monthly / days : 0;
  const base = r.normalHours > 0 ? daily / r.normalHours : 0;
  return { base, ot: base * r.ot, holiday: base * r.holiday, daily, days };
}

// 设置好薪水了没有（打卡页用来提醒）
export const hasPay = (s: Settings) => (s.mode === 'monthly' ? s.monthly > 0 && s.workDays.length > 0 && s.normalHours > 0 : s.hourly > 0);

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// ---------- 日期 ----------
const p2 = (n: number) => String(n).padStart(2, '0');
export const dayKey = (t: number | Date) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
};
export const keyToDate = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (k: string, n: number) => {
  const d = keyToDate(k);
  d.setDate(d.getDate() + n);
  return dayKey(d);
};
export const monthRange = (y: number, m: number): [string, string] => [
  dayKey(new Date(y, m, 1)),
  dayKey(new Date(y, m + 1, 0)),
];

const WEEK = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
const WEEK_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const weekdayName = (k: string) => tx(WEEK[keyToDate(k).getDay()], WEEK_EN[keyToDate(k).getDay()]);

export function fmtDate(k: string, withYear = false) {
  const d = keyToDate(k);
  const zh = `${d.getMonth() + 1}月${d.getDate()}日`;
  const en = `${d.getDate()} ${monthShort(d.getMonth())}`;
  return withYear ? tx(`${d.getFullYear()}年${zh}`, `${en} ${d.getFullYear()}`) : tx(zh, en);
}

// 显示成 8:00 AM / 5:30 PM，简单好认
export function ampm(h: number, m: number) {
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${p2(m)} ${h < 12 ? 'AM' : 'PM'}`;
}
export function fmtTime(t: number) {
  const d = new Date(t);
  return ampm(d.getHours(), d.getMinutes());
}

export function fmtDuration(min: number) {
  min = Math.max(0, Math.round(min));
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return tx(`${m}分钟`, `${m} min`);
  if (m === 0) return tx(`${h}小时`, `${h} h`);
  return tx(`${h}小时${m}分`, `${h} h ${m} min`);
}

export function fmtMoney(v: number, currency: string) {
  const n = Math.round(v * 100) / 100;
  const s = n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${currency} ${s}`;
}

export const hoursText = (min: number) => (Math.round((min / 60) * 100) / 100).toString();

export function isDefaultHoliday(k: string, s: Settings, dayType: Record<string, boolean>) {
  if (k in dayType) return dayType[k];
  const wd = keyToDate(k).getDay();
  return (wd === 6 && s.satHoliday) || (wd === 0 && s.sunHoliday);
}

// 假日时薪是 0 = 没有假日薪水，这笔就当平日算（不然星期日会变成 RM 0）
export const isHol = (e: Entry) => !e.mult && !e.leave && e.holiday && e.rates.holiday > 0;
// 月薪：这一笔是不是在做工天以外（例如只做一至五，却在星期六来做）
export const offDay = (e: Entry) => !e.leave && e.rates.mode === 'monthly' && !e.rates.workDays.includes(new Date(e.start).getDay());

// ---------- 计算 ----------
export type EntryPay = {
  workMin: number;   // 扣除休息后的工作分钟
  normalMin: number;
  otMin: number;
  holMin: number;
  normalPay: number;
  otPay: number;
  holPay: number;
  spMin: number;     // 特别日子（自定义倍数）
  spPay: number;
  leaveMin: number;  // 有薪假期
  leavePay: number;
  freeOtMin: number; // 自愿加班（没有加班费）的时间，算在 otMin 里面
  pay: number;
};

const grossMin = (e: Entry, now = Date.now()) => Math.max(0, ((e.end ?? now) - e.start) / 60000);

// 以"天"为单位计算：休息时间每天扣一次，正常工时满了才算加班。
// includeOpen = true 时，还在上班的记录也用"现在"来估算（打卡画面用）。
export function computeDay(dayEntries: Entry[], includeOpen = false, now = Date.now()): Map<string, EntryPay> {
  const out = new Map<string, EntryPay>();
  const list = dayEntries
    .filter((e) => e.end !== null || includeOpen)
    .sort((a, b) => a.start - b.start);
  if (!list.length) return out;
  let breakLeft = list[0].rates.breakMin;
  const firstNormal = list.find((e) => !isHol(e) && !e.mult && !e.leave && !offDay(e));
  // 加班时薪是 0 = 没有加班薪水，全部当正常时间算（不然加班会变成 RM 0）
  const limit = firstNormal && firstNormal.rates.normalHours > 0 && firstNormal.rates.ot > 0 ? firstNormal.rates.normalHours * 60 : Infinity;
  let normalUsed = 0;
  for (const e of list) {
    const g = grossMin(e, now);
    const b = Math.min(g, breakLeft);
    breakLeft -= b;
    const work = g - b;
    const r: EntryPay = { workMin: work, normalMin: 0, otMin: 0, holMin: 0, normalPay: 0, otPay: 0, holPay: 0, spMin: 0, spPay: 0, leaveMin: 0, leavePay: 0, freeOtMin: 0, pay: 0 };
    const rate = ratesAt(e.rates, e.start);
    if (e.leave) {
      // 有薪假期：照正常时薪算，不占用当天的正常时间
      r.leaveMin = work;
      r.leavePay = (work / 60) * rate.base;
    } else if (e.mult && e.mult > 0) {
      // 特别日子：全部按正常时薪 × 倍数，不分加班，也不占用当天的正常时间
      r.spMin = work;
      r.spPay = (work / 60) * rate.base * e.mult;
    } else if (isHol(e)) {
      r.holMin = work;
      r.holPay = (work / 60) * rate.holiday;
    } else if (offDay(e) && rate.ot > 0) {
      // 月薪：做工天以外来做，全部算加班
      r.otMin = work;
      r.otPay = e.noOt ? 0 : (work / 60) * rate.ot;
    } else {
      const normal = Math.min(work, Math.max(0, limit - normalUsed));
      normalUsed += normal;
      r.normalMin = normal;
      r.otMin = work - normal;
      r.normalPay = (normal / 60) * rate.base;
      r.otPay = e.noOt ? 0 : (r.otMin / 60) * rate.ot;
    }
    if (e.noOt) r.freeOtMin = r.otMin;
    r.pay = r.normalPay + r.otPay + r.holPay + r.spPay + r.leavePay;
    out.set(e.id, r);
  }
  return out;
}

export function groupByDay(entries: Entry[]) {
  const m = new Map<string, Entry[]>();
  for (const e of entries) {
    const k = dayKey(e.start);
    if (!m.has(k)) m.set(k, []);
    m.get(k)!.push(e);
  }
  return m;
}

export function computeAll(entries: Entry[], includeOpen = false, now = Date.now()) {
  const all = new Map<string, EntryPay>();
  for (const list of groupByDay(entries).values()) {
    for (const [id, p] of computeDay(list, includeOpen, now)) all.set(id, p);
  }
  return all;
}

export type DaySummary = { day: string; workMin: number; pay: number; holiday: boolean; special?: boolean; leave?: boolean };

export type Report = {
  from: string;
  to: string;
  days: number;
  workMin: number;
  normalMin: number;
  otMin: number;
  holMin: number;
  normalPay: number;
  otPay: number;
  holPay: number;
  spMin: number;
  spPay: number;
  leaveMin: number;
  leavePay: number;
  freeOtMin: number;
  pay: number;
  perHour: number;
  perDay: number;
  daily: DaySummary[];
};

export function buildReport(entries: Entry[], from: string, to: string): Report {
  const inRange = entries.filter((e) => {
    const k = dayKey(e.start);
    return e.end !== null && k >= from && k <= to;
  });
  const pays = computeAll(inRange);
  const r: Report = {
    from, to, days: 0, workMin: 0, normalMin: 0, otMin: 0, holMin: 0,
    normalPay: 0, otPay: 0, holPay: 0, spMin: 0, spPay: 0, leaveMin: 0, leavePay: 0, freeOtMin: 0, pay: 0, perHour: 0, perDay: 0, daily: [],
  };
  for (const [day, list] of groupByDay(inRange)) {
    const d: DaySummary = { day, workMin: 0, pay: 0, holiday: list.some(isHol), special: list.some((e) => !!e.mult), leave: list.some((e) => !!e.leave) };
    for (const e of list) {
      const p = pays.get(e.id);
      if (!p) continue;
      d.workMin += p.workMin;
      d.pay += p.pay;
      r.normalMin += p.normalMin; r.otMin += p.otMin; r.holMin += p.holMin;
      r.normalPay += p.normalPay; r.otPay += p.otPay; r.holPay += p.holPay;
      r.spMin += p.spMin; r.spPay += p.spPay;
      r.leaveMin += p.leaveMin; r.leavePay += p.leavePay; r.freeOtMin += p.freeOtMin;
    }
    r.workMin += d.workMin;
    r.pay += d.pay;
    r.daily.push(d);
  }
  r.daily.sort((a, b) => (a.day < b.day ? -1 : 1));
  r.days = r.daily.length;
  r.perHour = r.workMin > 0 ? r.pay / (r.workMin / 60) : 0;
  r.perDay = r.days > 0 ? r.pay / r.days : 0;
  return r;
}

export function reportText(r: Report, cur: string, title: string) {
  const L = [
    tx(`【薪水报告】${title}`, `[Salary Report] ${title}`),
    tx(`日期：${fmtDate(r.from, true)} 至 ${fmtDate(r.to, true)}`, `Dates: ${fmtDate(r.from, true)} to ${fmtDate(r.to, true)}`),
    '',
    tx(`总薪水：`, `Total pay: `) + fmtMoney(r.pay, cur),
    tx(`工作天数：${r.days} 天`, `Days worked: ${r.days}`),
    tx(`总工作时间：`, `Total hours: `) + fmtDuration(r.workMin),
    tx(`正常工作：`, `Normal: `) + `${fmtDuration(r.normalMin)}  ${fmtMoney(r.normalPay, cur)}`,
    tx(`加班：`, `Overtime: `) + `${fmtDuration(r.otMin - r.freeOtMin)}  ${fmtMoney(r.otPay, cur)}`,
    ...(r.freeOtMin > 0 ? [tx(`自愿加班（没有加班费）：`, `Voluntary overtime (unpaid): `) + fmtDuration(r.freeOtMin)] : []),
    tx(`假日工作：`, `Holiday: `) + `${fmtDuration(r.holMin)}  ${fmtMoney(r.holPay, cur)}`,
    ...(r.spMin > 0 ? [tx(`特别日子：`, `Special days: `) + `${fmtDuration(r.spMin)}  ${fmtMoney(r.spPay, cur)}`] : []),
    ...(r.leaveMin > 0 ? [tx(`有薪假期：`, `Paid leave: `) + `${fmtDuration(r.leaveMin)}  ${fmtMoney(r.leavePay, cur)}`] : []),
    tx(`平均每小时：`, `Average per hour: `) + fmtMoney(r.perHour, cur),
    tx(`平均每天：`, `Average per day: `) + fmtMoney(r.perDay, cur),
  ];
  if (r.daily.length) {
    L.push('', tx('每天明细：', 'Daily details:'));
    for (const d of r.daily) {
      L.push(`${fmtDate(d.day)} ${weekdayName(d.day)}${d.holiday ? tx('(假日)', ' (holiday)') : ''}${d.special ? tx('(特别)', ' (special)') : ''}${d.leave ? tx('(有薪假)', ' (paid leave)') : ''}  ${fmtDuration(d.workMin)}  ${fmtMoney(d.pay, cur)}`);
    }
  }
  return L.join(String.fromCharCode(10));
}

// ---------- 备份 ----------
export const BACKUP_APP = 'salary-calculator';

export function toBackup(d: Data) {
  return JSON.stringify({ app: BACKUP_APP, exportedAt: new Date().toISOString(), ...d }, null, 2);
}

// 旧版的字体大小（0.8 / 0.9 / 1 / 1.15 / 1.3）对应到新版的同一级
const OLD_SCALES = [0.8, 0.9, 1, 1.15, 1.3];
const scaleOf = (v: any): number => {
  if ((FONT_SCALES as readonly number[]).includes(v)) return v;
  const i = OLD_SCALES.indexOf(v);
  return i >= 0 ? FONT_SCALES[i] : FONT_SCALES[2];
};
const mins = (v: any, def: number) => (Number.isInteger(v) && v >= 0 && v < 1440 ? v : def);
const num = (v: any, def: number) => (typeof v === 'number' && isFinite(v) && v >= 0 ? v : def);

const days = (v: any, def: number[]) =>
  Array.isArray(v) ? [...new Set(v.filter((x) => Number.isInteger(x) && x >= 0 && x <= 6))].sort() as number[] : [...def];

function cleanRates(r: any, fallback: Rates): Rates {
  r = r && typeof r === 'object' ? r : {};
  return {
    mode: r.mode === 'monthly' || r.mode === 'hourly' ? r.mode : fallback.mode,
    hourly: num(r.hourly, fallback.hourly),
    monthly: num(r.monthly, fallback.monthly),
    workDays: days(r.workDays, fallback.workDays),
    ot: num(r.ot, fallback.ot),
    holiday: num(r.holiday, fallback.holiday),
    normalHours: num(r.normalHours, fallback.normalHours),
    breakMin: num(r.breakMin, fallback.breakMin),
  };
}

// 读备份或旧资料，坏掉的部分用默认值补上。读不懂就回传 null。
export function parseData(raw: any): Data | null {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.entries)) return null;
  const s = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  const settings: Settings = {
    ...cleanRates(s, DEFAULT_SETTINGS),
    currency: typeof s.currency === 'string' && s.currency.trim() ? s.currency.trim().slice(0, 6) : 'RM',
    satHoliday: !!s.satHoliday,
    sunHoliday: s.sunHoliday === undefined ? true : !!s.sunHoliday,
    lang: s.lang === 'zh' ? 'zh' : 'en',
    workStart: mins(s.workStart, DEFAULT_SETTINGS.workStart),
    workEnd: mins(s.workEnd, DEFAULT_SETTINGS.workEnd),
    fontScale: scaleOf(s.fontScale),
    otMult: num(s.otMult, DEFAULT_SETTINGS.otMult),
    holMult: num(s.holMult, DEFAULT_SETTINGS.holMult),
  };
  const seen = new Set<string>();
  const entries: Entry[] = [];
  for (const e of raw.entries) {
    if (!e || typeof e.start !== 'number' || !isFinite(e.start)) continue;
    const end = typeof e.end === 'number' && isFinite(e.end) && e.end > e.start ? e.end : null;
    let id = typeof e.id === 'string' && e.id ? e.id : newId();
    if (seen.has(id)) id = newId();
    seen.add(id);
    entries.push({ id, start: e.start, end, holiday: !!e.holiday, rates: cleanRates(e.rates, { ...settings, mode: 'hourly' }), ...(e.byClock ? { byClock: true } : {}), ...(typeof e.mult === 'number' && e.mult > 0 && e.mult <= 20 && !e.leave ? { mult: e.mult } : {}), ...(e.leave ? { leave: true } : {}), ...(e.noOt ? { noOt: true } : {}) });
  }
  // 只能有一笔"还在上班"，留最新的那笔
  const open = entries.filter((e) => e.end === null).sort((a, b) => b.start - a.start);
  const drop = new Set(open.slice(1).map((e) => e.id));
  const dayType: Record<string, boolean> = {};
  if (raw.dayType && typeof raw.dayType === 'object') {
    for (const [k, v] of Object.entries(raw.dayType)) if (/^\d{4}-\d{2}-\d{2}$/.test(k)) dayType[k] = !!v;
  }
  return { version: 1, settings, entries: entries.filter((e) => !drop.has(e.id)), dayType };
}

export function toCsv(d: Data) {
  const done = d.entries.filter((e) => e.end !== null).sort((a, b) => a.start - b.start);
  const pays = computeAll(done);
  const cur = d.settings.currency;
  const rows = [tx(
    `日期|星期|上班|下班|假日|工作(小时)|正常(小时)|加班(小时)|假日(小时)|特别倍数|特别(小时)|有薪假(小时)|自愿加班(小时)|薪水(${cur})`,
    `Date|Day|Start|End|Holiday|Worked (h)|Normal (h)|Overtime (h)|Holiday (h)|Special ×|Special (h)|Paid leave (h)|Voluntary OT (h)|Pay (${cur})`,
  ).split('|')];
  for (const e of done) {
    const p = pays.get(e.id)!;
    const k = dayKey(e.start);
    rows.push([
      k, weekdayName(k), fmtTime(e.start), fmtTime(e.end!) + (dayKey(e.end!) !== k ? tx('(第二天)', ' (next day)') : ''),
      isHol(e) ? tx('是', 'Yes') : tx('否', 'No'), hoursText(p.workMin), hoursText(p.normalMin), hoursText(p.otMin), hoursText(p.holMin),
      e.mult ? String(e.mult) : '', hoursText(p.spMin), hoursText(p.leaveMin), hoursText(p.freeOtMin),
      p.pay.toFixed(2),
    ]);
  }
  return '﻿' + rows.map((r) => r.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(',')).join('\r\n');
}

// 找出时间重叠的记录（同一段时间不能记两次）。end = null 表示还在上班，用"现在"算。
export function findOverlap(entries: Entry[], start: number, end: number | null, excludeId?: string): Entry | null {
  const now = Date.now();
  const e1 = end ?? Math.max(now, start + 60000);
  for (const e of entries) {
    if (e.id === excludeId) continue;
    const s2 = e.start;
    const e2 = e.end ?? Math.max(now, e.start + 60000);
    if (start < e2 && s2 < e1) return e;
  }
  return null;
}
