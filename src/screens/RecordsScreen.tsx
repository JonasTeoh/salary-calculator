// 记录：按月份看每天的上班时间，可以补登和修改。右上角可以换成月历看。
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useStore } from '../store';
import { tx, monthLabel } from '../i18n';
import { DaySummary, Entry, isHol, computeAll, dayKey, fmtDate, fmtMoney, fmtTime, groupByDay, monthRange, weekdayName } from '../data';
import { Btn, Card, Header, Switcher, T, ViewToggle, useDialog, s, C } from '../ui';
import { EntryEditor } from '../EntryEditor';
import { DayCard } from '../DayCard';
import { DailyCalendar } from '../DailyCalendar';

let lastView: 'list' | 'cal' = 'list';

export function RecordsScreen() {
  const { data } = useStore();
  const dialog = useDialog();
  const cur = data.settings.currency;
  const n = new Date();
  const [ym, setYm] = useState({ y: n.getFullYear(), m: n.getMonth() });
  const [editing, setEditing] = useState<{ entry: Entry | null; day?: string } | null>(null);
  const [view, setViewRaw] = useState<'list' | 'cal'>(lastView);
  const setView = (v: 'list' | 'cal') => { lastView = v; setViewRaw(v); };
  const [from, to] = monthRange(ym.y, ym.m);
  const inMonth = data.entries.filter((e) => { const k = dayKey(e.start); return k >= from && k <= to; });
  const pays = computeAll(inMonth);
  const groups = groupByDay(inMonth);
  const days = [...groups.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  const total = inMonth.reduce((t, e) => t + (pays.get(e.id)?.pay ?? 0), 0);
  const isThisMonth = ym.y === n.getFullYear() && ym.m === n.getMonth();
  const move = (k: number) => { const d = new Date(ym.y, ym.m + k, 1); setYm({ y: d.getFullYear(), m: d.getMonth() }); };

  // 月历用的每天合计
  const daily: DaySummary[] = days.map(([day, list]) => ({
    day,
    workMin: list.reduce((t, e) => t + (pays.get(e.id)?.workMin ?? 0), 0),
    pay: list.reduce((t, e) => t + (pays.get(e.id)?.pay ?? 0), 0),
    holiday: list.some(isHol),
    special: list.some((e) => !!e.mult),
    leave: list.some((e) => !!e.leave),
  }));

  // 月历里点一天：有记录 → 选要修改哪一笔；没有记录 → 直接补登这一天
  const pickDay = (day: string) => {
    const list = (groups.get(day) ?? []).slice().sort((a, b) => a.start - b.start);
    if (!list.length) { setEditing({ entry: null, day }); return; }
    dialog(`${fmtDate(day, true)} ${weekdayName(day)}`, tx('要做什么？', 'What would you like to do?'), [
      ...list.map((e) => ({
        text: tx('修改 ', 'Edit ') + `${fmtTime(e.start)} – ${e.end ? fmtTime(e.end) : tx('上班中', 'at work')}`,
        kind: 'blue' as const,
        onPress: () => setEditing({ entry: e }),
      })),
      { text: tx('这天再补登一笔', 'Add another record this day'), onPress: () => setEditing({ entry: null, day }) },
      { text: tx('取消', 'Cancel') },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title={tx('上班记录', 'Work records')} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 0, paddingBottom: 30 }}>
        <Switcher label={monthLabel(ym.y, ym.m)} sub={`${tx(`${days.length} 天`, `${days.length} days`)} · ${fmtMoney(total, cur)}`} onPrev={() => move(-1)} onNext={() => move(1)} nextDisabled={isThisMonth} />
        <Btn label={tx('补登记录（忘记打卡）', 'Add a record (forgot to clock)')} icon="add-circle-outline" kind="blue" onPress={() => setEditing({ entry: null })} style={{ marginBottom: 14 }} />

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <T style={[s.label, { marginBottom: 0 }]}>{tx('每天记录', 'Daily records')}</T>
          <ViewToggle value={view} onChange={setView} />
        </View>

        {view === 'cal' ? (
          <Card>
            <DailyCalendar
              daily={daily}
              from={from}
              to={to}
              cur={cur}
              tapEmpty
              onPickDay={pickDay}
              hint={tx('点有记录的日子可以修改，点空的日子可以补登。', 'Tap a day with a record to edit it, or an empty day to add one.')}
            />
          </Card>
        ) : days.length === 0 ? (
          <Card><T style={{ fontSize: 21, color: C.sub, textAlign: 'center', paddingVertical: 20 }}>{tx('这个月还没有记录', 'No records this month')}</T></Card>
        ) : (
          days.map(([day, list]) => <DayCard key={day} day={day} list={list} pays={pays} cur={cur} onEdit={(e) => setEditing({ entry: e })} />)
        )}
      </ScrollView>
      {editing ? (
        <EntryEditor
          entry={editing.entry}
          defaultDay={editing.day ?? (isThisMonth ? dayKey(Date.now()) : to)}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </View>
  );
}
