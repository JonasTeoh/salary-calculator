// 报告：默认看每个月，也可以自己选日期范围
import React, { useState } from 'react';
import { Pressable, ScrollView, Share, View } from 'react-native';
import { useStore } from '../store';
import { tx, monthLabel } from '../i18n';
import { PayBreakdown } from '../PayBreakdown';
import { DayCard } from '../DayCard';
import { DailyCalendar } from '../DailyCalendar';
import Ionicons from '@expo/vector-icons/Ionicons';
import { DaySummary, addDays, buildReport, computeAll, groupByDay, dayKey, fmtDate, fmtDuration, fmtMoney, fmtTime, monthRange, reportText, weekdayName } from '../data';
import { Btn, Card, DatePicker, Header, Hero, Switcher, T, ViewToggle, useDialog, s, C } from '../ui';

// 记住上次选的是列表还是月历（这次打开 app 期间）
let lastView: 'list' | 'cal' = 'list';

function Row({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <View style={s.row}>
      <T style={{ fontSize: 21, flex: 1 }}>{label}</T>
      <View style={{ alignItems: 'flex-end' }}>
        <T style={{ fontSize: 22, fontWeight: '800', color: color ?? C.text }}>{value}</T>
        {sub ? <T style={{ fontSize: 17, color: C.sub }}>{sub}</T> : null}
      </View>
    </View>
  );
}

export function ReportScreen() {
  const { data } = useStore();
  const cur = data.settings.currency;
  const n = new Date();
  const today = dayKey(n);
  const [mode, setMode] = useState<'month' | 'custom'>('month');
  const [ym, setYm] = useState({ y: n.getFullYear(), m: n.getMonth() });
  const [range, setRange] = useState<[string, string]>([dayKey(new Date(n.getFullYear(), n.getMonth(), 1)), today]);
  const [picking, setPicking] = useState<'from' | 'to' | null>(null);
  const [view, setViewRaw] = useState<'list' | 'cal'>(lastView);
  const setView = (v: 'list' | 'cal') => { lastView = v; setViewRaw(v); };
  const dialog = useDialog();
  // 这一天的上下班时间，例如 ["8:00 AM – 5:00 PM"]，一天上几次班就有几行
  const shiftsOf = (day: string) =>
    data.entries
      .filter((e) => e.end !== null && dayKey(e.start) === day)
      .sort((a, b) => a.start - b.start)
      .map((e) => `${fmtTime(e.start)} – ${fmtTime(e.end!)}${dayKey(e.end!) !== day ? tx('（第二天）', ' (next day)') : ''}`);
  const NL = String.fromCharCode(10);
  const showDay = (d: DaySummary) =>
    dialog(
      `${fmtDate(d.day, true)} ${weekdayName(d.day)}`,
      shiftsOf(d.day).map((t) => tx('上下班 ', 'Shift ') + t).join(NL) + NL +
      tx(`工作 ${fmtDuration(d.workMin)}${d.holiday ? '（假日）' : ''}`, `Worked ${fmtDuration(d.workMin)}${d.holiday ? ' (holiday)' : ''}`) + NL +
      tx('薪水 ', 'Pay ') + fmtMoney(d.pay, cur),
    );

  const [from, to] = mode === 'month' ? monthRange(ym.y, ym.m) : range;
  const r = buildReport(data.entries, from, to);
  // 列表用：这段日子的记录（跟「记录」页一样的卡片）
  const inRange = data.entries.filter((e) => e.end !== null && dayKey(e.start) >= from && dayKey(e.start) <= to);
  const rangePays = computeAll(inRange);
  const rangeDays = groupByDay(inRange);
  const title = mode === 'month' ? monthLabel(ym.y, ym.m) : `${fmtDate(from, true)} ${tx('至', 'to')} ${fmtDate(to, true)}`;
  const isThisMonth = ym.y === n.getFullYear() && ym.m === n.getMonth();
  const move = (k: number) => { const d = new Date(ym.y, ym.m + k, 1); setYm({ y: d.getFullYear(), m: d.getMonth() }); };

  const setFrom = (k: string) => setRange(([, b]) => (k > b ? [k, k] : [k, b]));
  const setTo = (k: string) => setRange(([a]) => (k < a ? [k, k] : [a, k]));
  const lastMonth = monthRange(n.getFullYear(), n.getMonth() - 1);
  const presets: { label: string; r: [string, string] }[] = [
    { label: tx('最近7天', 'Last 7 days'), r: [addDays(today, -6), today] },
    { label: tx('上个月', 'Last month'), r: lastMonth },
    { label: tx('今年', 'This year'), r: [`${n.getFullYear()}-01-01`, today] },
    { label: tx('去年', 'Last year'), r: [`${n.getFullYear() - 1}-01-01`, `${n.getFullYear() - 1}-12-31`] },
  ];

  const share = () => Share.share({ message: reportText(r, cur, title) }).catch(() => {});

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title={tx('薪水报告', 'Salary report')} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 0, paddingBottom: 30 }}>
        <View style={[s.yesno, { marginBottom: 14 }]}>
          {(['month', 'custom'] as const).map((m) => (
            <Pressable key={m} onPress={() => setMode(m)} style={[s.yn, mode === m && { backgroundColor: C.primary, borderColor: C.primary }]}>
              <T style={[s.ynText, mode === m && { color: '#fff', fontWeight: '800' }]}>{m === 'month' ? tx('每个月', 'By month') : tx('自己选日期', 'Pick dates')}</T>
            </Pressable>
          ))}
        </View>

        {mode === 'month' ? (
          <Switcher label={monthLabel(ym.y, ym.m)} onPrev={() => move(-1)} onNext={() => move(1)} nextDisabled={isThisMonth} />
        ) : (
          <Card>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <Pressable onPress={() => setPicking('from')} style={[s.yn, { paddingVertical: 8 }]}>
                <T style={{ fontSize: 16, color: C.sub }}>{tx('从', 'From')}</T>
                <T style={{ fontSize: 17, color: C.sub }}>{tx(`${from.slice(0, 4)}年`, from.slice(0, 4))}</T>
                <T style={{ fontSize: 22, fontWeight: '800' }}>{fmtDate(from)}</T>
              </Pressable>
              <T style={{ fontSize: 20 }}>{tx('到', '→')}</T>
              <Pressable onPress={() => setPicking('to')} style={[s.yn, { paddingVertical: 8 }]}>
                <T style={{ fontSize: 16, color: C.sub }}>{tx('到', 'To')}</T>
                <T style={{ fontSize: 17, color: C.sub }}>{tx(`${to.slice(0, 4)}年`, to.slice(0, 4))}</T>
                <T style={{ fontSize: 22, fontWeight: '800' }}>{fmtDate(to)}</T>
              </Pressable>
            </View>
            <T style={[s.hint, { textAlign: 'center' }]}>{tx('点日期就可以换', 'Tap a date to change it')}</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
              {presets.map((p) => (
                <Pressable key={p.label} onPress={() => setRange(p.r)} style={({ pressed }) => [{ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, backgroundColor: C.blueSoft }, pressed && { opacity: 0.6 }]}>
                  <T style={{ fontSize: 19, color: C.blue, fontWeight: '700' }}>{p.label}</T>
                </Pressable>
              ))}
            </View>
          </Card>
        )}

        <Hero style={{ alignItems: 'center', paddingVertical: 26 }}>
          <T style={{ fontSize: 21, color: 'rgba(255,255,255,0.92)', fontWeight: '600' }}>{tx('总薪水', 'Total pay')}</T>
          <T style={{ fontSize: 46, fontWeight: '800', color: '#fff', marginTop: 4 }}>{fmtMoney(r.pay, cur)}</T>
          <T style={{ fontSize: 19, color: 'rgba(255,255,255,0.88)', marginTop: 4 }}>{tx(`工作 ${r.days} 天`, `${r.days} days worked`)} · {fmtDuration(r.workMin)}</T>
        </Hero>

        <Card style={{ paddingVertical: 6 }}>
          <Row label={tx('工作天数', 'Days worked')} value={tx(`${r.days} 天`, `${r.days}`)} />
          <Row label={tx('总工作时间', 'Total hours')} value={fmtDuration(r.workMin)} />
          <Row label={tx('平均每小时', 'Average per hour')} value={fmtMoney(r.perHour, cur)} />
          <View style={[s.row, { borderBottomWidth: 0 }]}>
            <T style={{ fontSize: 21, flex: 1 }}>{tx('平均每天', 'Average per day')}</T>
            <T style={{ fontSize: 22, fontWeight: '800' }}>{fmtMoney(r.perDay, cur)}</T>
          </View>
        </Card>

        {r.days > 0 ? (
          <Card>
            <PayBreakdown
              p={{ workMin: r.workMin, normalMin: r.normalMin, otMin: r.otMin, holMin: r.holMin, normalPay: r.normalPay, otPay: r.otPay, holPay: r.holPay, spMin: r.spMin, spPay: r.spPay, leaveMin: r.leaveMin, leavePay: r.leavePay, freeOtMin: r.freeOtMin, pay: r.pay }}
              grossMin={r.workMin}
              cur={cur}
              totalLabel={tx('总薪水', 'Total pay')}
            />
          </Card>
        ) : null}

        <Btn label={tx('把报告发给别人', 'Send this report')} icon="logo-whatsapp" kind="blue" onPress={share} />
        <T style={[s.hint, { textAlign: 'center', marginBottom: 14 }]}>{tx('可以用 WhatsApp、电邮发送，对方会收到这份报告的文字。', 'Send it by WhatsApp or email. They will get the report as text.')}</T>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <T style={[s.label, { marginBottom: 0 }]}>{tx('每天明细', 'Daily details')}</T>
          <ViewToggle value={view} onChange={setView} />
        </View>
        {r.daily.length === 0 ? (
          <Card><T style={{ fontSize: 21, color: C.sub, textAlign: 'center', paddingVertical: 12 }}>{tx('这段时间没有上班记录', 'No work records for these dates')}</T></Card>
        ) : view === 'cal' ? (
          <Card><DailyCalendar daily={r.daily} from={from} to={to} cur={cur} onPickDay={(_, d) => d && showDay(d)} /></Card>
        ) : (
          r.daily.map((d) => <DayCard key={d.day} day={d.day} list={rangeDays.get(d.day) ?? []} pays={rangePays} cur={cur} />)
        )}
      </ScrollView>

      <DatePicker
        visible={picking !== null}
        title={picking === 'from' ? tx('从哪一天开始？', 'Start from which day?') : tx('到哪一天？', 'Until which day?')}
        value={picking === 'to' ? to : from}
        onClose={() => setPicking(null)}
        onPick={(k) => (picking === 'from' ? setFrom(k) : setTo(k))}
      />
    </View>
  );
}
