import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Lang, setLang, setFontScale } from './i18n';
import { Data, Entry, Settings, emptyData, parseData, newId, ratesOf, dayKey, isDefaultHoliday } from './data';

const KEY = 'salary-data-v1';

type Store = {
  data: Data;
  clockIn: (at: number) => void;
  clockOut: (at: number) => void;
  saveEntry: (e: Entry) => void;
  deleteEntry: (id: string) => void;
  toggleTodayHoliday: () => void;
  saveSettings: (s: Settings, applyFrom: string | null) => void; // applyFrom: 从哪天起的记录也改用新薪水
  replaceAll: (d: Data) => void;
  setLanguage: (l: Lang) => void;
  setTextSize: (k: number) => void;
  // 撤销：一直可以退回去，直到今天还没打卡。kind = 要撤销的是上班还是下班打卡
  undo: { kind: 'in' | 'out'; at: number; run: () => void } | null;
};

const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<Data | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        let d: Data | null = null;
        try { d = raw ? parseData(JSON.parse(raw)) : null; } catch {}
        setData(d ?? emptyData());
      })
      .catch(() => setData(emptyData()));
  }, []);

  useEffect(() => {
    if (data) AsyncStorage.setItem(KEY, JSON.stringify(data)).catch(() => {});
  }, [data]);


  if (!data) return null;
  setLang(data.settings.lang); // 画面用 tx() 之前先设好语言
  setFontScale(data.settings.fontScale);

  const update = (fn: (d: Data) => Data) => setData((d) => fn(d!));

  // 找出今天最后一个打卡动作：还在上班 → 撤销上班打卡；否则 → 撤销今天最后一次下班打卡
  const today = dayKey(Date.now());
  const openE = data.entries.find((e) => e.end === null);
  let undo: Store['undo'] = null;
  if (openE) {
    if (openE.byClock) {
      undo = { kind: 'in', at: openE.start, run: () => update((d) => ({ ...d, entries: d.entries.filter((x) => x.id !== openE.id) })) };
    }
  } else {
    const last = data.entries
      .filter((e) => e.byClock && e.end !== null && (dayKey(e.end) === today || dayKey(e.start) === today))
      .sort((a, b) => b.end! - a.end!)[0];
    if (last) {
      undo = { kind: 'out', at: last.end!, run: () => update((d) => ({ ...d, entries: d.entries.map((x) => (x.id === last.id ? { ...x, end: null } : x)) })) };
    }
  }

  const store: Store = {
    data,
    clockIn: (now) => {
      if (data.entries.some((e) => e.end === null)) return;
      const e: Entry = {
        id: newId(), start: now, end: null,
        holiday: isDefaultHoliday(dayKey(now), data.settings, data.dayType),
        rates: ratesOf(data.settings),
        byClock: true,
      };
      update((d) => ({ ...d, entries: [...d.entries, e] }));
    },
    clockOut: (now) => {
      if (!data.entries.some((e) => e.end === null)) return;
      update((d) => ({
        ...d,
        entries: d.entries.map((e) => (e.end === null ? { ...e, end: Math.max(now, e.start + 60000) } : e)),
      }));
    },
    saveEntry: (e) =>
      update((d) => {
        const exists = d.entries.some((x) => x.id === e.id);
        return { ...d, entries: exists ? d.entries.map((x) => (x.id === e.id ? e : x)) : [...d.entries, e] };
      }),
    deleteEntry: (id) => update((d) => ({ ...d, entries: d.entries.filter((x) => x.id !== id) })),
    toggleTodayHoliday: () =>
      update((d) => {
        const k = dayKey(Date.now());
        const v = !isDefaultHoliday(k, d.settings, d.dayType);
        return {
          ...d,
          dayType: { ...d.dayType, [k]: v },
          entries: d.entries.map((e) => (dayKey(e.start) === k ? { ...e, holiday: v } : e)),
        };
      }),
    saveSettings: (s, applyFrom) =>
      update((d) => {
        const r = ratesOf(s);
        return {
          ...d,
          settings: s,
          entries: d.entries.map((e) =>
            e.end === null || (applyFrom !== null && dayKey(e.start) >= applyFrom) ? { ...e, rates: r } : e,
          ),
        };
      }),
    replaceAll: (nd) => update(() => nd),
    setLanguage: (l) => update((d) => ({ ...d, settings: { ...d.settings, lang: l } })),
    setTextSize: (k) => update((d) => ({ ...d, settings: { ...d.settings, fontScale: k } })),
    undo,
  };

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
