// 报告的月历模式：每一格显示那天赚多少，一眼看出哪天有做、做了多少
import React from 'react';
import { Pressable, View } from 'react-native';
import { DaySummary, dayKey, keyToDate } from './data';
import { tx, monthLabel } from './i18n';
import { T, C } from './ui';

// 格子很小，钱用短的写法：76、1.2k
const short = (v: number) => (v >= 1000 ? `${(Math.round(v / 100) / 10).toString()}k` : Math.round(v).toString());

export function DailyCalendar({ daily, from, to, cur, onPickDay, tapEmpty, hint }: {
  daily: DaySummary[]; from: string; to: string; cur: string; onPickDay: (day: string, d?: DaySummary) => void;
  tapEmpty?: boolean; // 没记录的日子也可以点（记录页用来补登）
  hint?: string;
}) {
  const byDay = new Map(daily.map((d) => [d.day, d]));
  const today = dayKey(Date.now());

  // 日期范围里的每一个月都画一个月历
  const months: { y: number; m: number }[] = [];
  const a = keyToDate(from);
  const b = keyToDate(to);
  for (let y = a.getFullYear(), m = a.getMonth(); y < b.getFullYear() || (y === b.getFullYear() && m <= b.getMonth()); m++) {
    if (m > 11) { m = 0; y++; }
    months.push({ y, m });
    if (months.length > 36) break;
  }

  return (
    <View>
      {months.map(({ y, m }) => {
        const first = new Date(y, m, 1).getDay();
        const daysIn = new Date(y, m + 1, 0).getDate();
        const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: daysIn }, (_, i) => i + 1)];
        while (cells.length % 7) cells.push(null);
        const monthPay = daily.filter((d) => keyToDate(d.day).getFullYear() === y && keyToDate(d.day).getMonth() === m).reduce((t, d) => t + d.pay, 0);
        return (
          <View key={`${y}-${m}`} style={{ marginBottom: 14 }}>
            {months.length > 1 ? (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
                <T style={{ fontSize: 20, fontWeight: '800' }}>{monthLabel(y, m)}</T>
                <T style={{ fontSize: 18, fontWeight: '700', color: C.green }}>{cur} {monthPay.toFixed(2)}</T>
              </View>
            ) : null}
            <View style={{ flexDirection: 'row' }}>
              {(tx('日一二三四五六', 'SMTWTFS')).split('').map((w, i) => (
                <T key={i} style={{ flex: 1, textAlign: 'center', fontSize: 16, color: i === 0 || i === 6 ? C.red : C.sub, paddingVertical: 4 }}>{w}</T>
              ))}
            </View>
            {Array.from({ length: cells.length / 7 }, (_, r) => (
              <View key={r} style={{ flexDirection: 'row' }}>
                {cells.slice(r * 7, r * 7 + 7).map((n, i) => {
                  if (n === null) return <View key={i} style={{ flex: 1, margin: 2 }} />;
                  const k = dayKey(new Date(y, m, n));
                  const d = byDay.get(k);
                  const out = k < from || k > to;
                  const bg = d ? (d.leave ? C.tealSoft : d.special ? C.purpleSoft : d.holiday ? C.orangeSoft : C.greenSoft) : 'transparent';
                  const fg = d ? (d.leave ? C.teal : d.special ? C.purple : d.holiday ? C.orange : C.green) : C.text;
                  return (
                    <Pressable
                      key={i}
                      disabled={!d && (!tapEmpty || out || k > today)}
                      onPress={() => onPickDay(k, d)}
                      accessibilityLabel={d ? `${n}: ${cur} ${d.pay.toFixed(2)}` : String(n)}
                      style={({ pressed }) => [{
                        flex: 1, margin: 2, minHeight: 54, borderRadius: 10, backgroundColor: bg,
                        alignItems: 'center', justifyContent: 'center', opacity: out ? 0.3 : pressed ? 0.6 : 1,
                        borderWidth: k === today ? 2 : 0, borderColor: C.primary,
                      }]}
                    >
                      <T style={{ fontSize: 16, color: d || (tapEmpty && !out && k <= today) ? C.text : C.faint, fontWeight: d ? '700' : '400' }}>{n}</T>
                      {d ? (
                        <T numberOfLines={1} style={{ fontSize: 14, fontWeight: '800', color: fg }}>{short(d.pay)}</T>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        );
      })}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6, justifyContent: 'center', marginBottom: 8 }}>
        {[
          { c: C.greenSoft, l: tx('平日', 'Normal day') },
          { c: C.orangeSoft, l: tx('假日', 'Holiday') },
          { c: C.purpleSoft, l: tx('特别日子', 'Special day') },
          { c: C.tealSoft, l: tx('有薪假期', 'Paid leave') },
        ].map((x) => (
          <View key={x.l} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: x.c, marginRight: 6 }} />
            <T style={{ fontSize: 16, color: C.sub }}>{x.l}</T>
          </View>
        ))}
      </View>
      <T style={{ fontSize: 16, color: C.sub, textAlign: 'center', marginBottom: 6 }}>{hint ?? tx(`格子里是那天赚的 ${cur}，点一下看详细`, `Each box shows the ${cur} earned that day. Tap for details.`)}</T>
    </View>
  );
}
