// 打卡：每天只要按一个大按钮
import React, { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useStore } from '../store';
import { hasPay, ratesOf, computeAll, dayKey, fmtDate, fmtDuration, fmtMoney, fmtTime, isDefaultHoliday, weekdayName, findOverlap } from '../data';
import { Btn, Card, T, TimeDialog, YesNo, useDialog, s, C, minutesText } from '../ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PayBreakdown, sumPays } from '../PayBreakdown';
import { tx } from '../i18n';

export function ClockScreen({ goSettings }: { goSettings: () => void }) {
  const { data, clockIn, clockOut, toggleTodayHoliday, undo } = useStore();
  const cur = data.settings.currency;
  const dialog = useDialog();
  const insets = useSafeAreaInsets();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(t);
  }, []);

  const today = dayKey(now);
  const open = data.entries.find((e) => e.end === null) ?? null;
  const todays = data.entries.filter((e) => dayKey(e.start) === today || e === open).sort((a, b) => a.start - b.start);
  const pays = computeAll(todays, true, now);
  const todayPay = todays.reduce((t, e) => t + (pays.get(e.id)?.pay ?? 0), 0);
  const todayMin = todays.reduce((t, e) => t + (pays.get(e.id)?.workMin ?? 0), 0);
  const hasHolPay = ratesOf(data.settings).holiday > 0; // 没有假日薪水就不用问是不是假日
  const holiday = hasHolPay && isDefaultHoliday(today, data.settings, data.dayType);
  const noRate = !hasPay(data.settings);
  const openLong = open && now - open.start > 16 * 3600 * 1000;

  // 按打卡：先弹出时钟选时间（默认现在），确定了才记录
  const [picking, setPicking] = useState(false);
  const nowMin = (() => { const d = new Date(now); return d.getHours() * 60 + d.getMinutes(); })();
  const onPick = (m: number) => {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setMinutes(m);
    const at = d.getTime();
    const clash = findOverlap(data.entries, open ? open.start : at, open ? at : null, open?.id);
    if (clash) {
      const when = `${fmtTime(clash.start)} – ${clash.end ? fmtTime(clash.end) : tx('现在', 'now')}`;
      dialog(tx('时间重叠了', 'Times overlap'), tx(`今天 ${when} 已经有记录了，同一段时间不能记两次。`, `There is already a record today for ${when}. The same time cannot be recorded twice.`), [
        { text: tx('重新选时间', 'Pick again'), kind: 'blue', onPress: () => setPicking(true) },
        { text: tx('取消', 'Cancel') },
      ]);
      return;
    }
    if (!open) { clockIn(at); return; }
    if (at <= open.start) {
      dialog(tx('下班时间不对', 'End time is wrong'), tx(`下班时间（${minutesText(m)}）比上班时间（${fmtTime(open.start)}）还早，请重新选。`, `The end time (${minutesText(m)}) is earlier than the start time (${fmtTime(open.start)}). Please pick again.`), [
        { text: tx('重新选时间', 'Pick again'), kind: 'blue', onPress: () => setPicking(true) },
        { text: tx('取消', 'Cancel') },
      ]);
      return;
    }
    clockOut(at);
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: 30 }}>
      {/* 今天的状态：一眼看到上班中 / 已下班 / 还没上班，还有上下班时间 */}
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <T style={{ fontSize: 21, fontWeight: '700', color: C.sub }}>{fmtDate(today)} {weekdayName(today)}{holiday ? tx(' · 假日', ' · Holiday') : ''}</T>
          <View style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, backgroundColor: open ? C.greenSoft : todays.length ? C.blueSoft : C.line }}>
            <T style={{ fontSize: 20, fontWeight: '800', color: open ? C.green : todays.length ? C.primary : C.sub }}>
              {open ? tx('● 上班中', '● At work') : todays.length ? tx('已经下班', 'Finished') : tx('还没上班', 'Not started')}
            </T>
          </View>
        </View>
        {todays.length === 0 ? (
          <T style={{ fontSize: 20, color: C.sub, paddingVertical: 8 }}>{tx('上班时按下面的蓝色按钮打卡。', 'When you start work, tap the blue button below.')}</T>
        ) : (
          <>
            {todays.length === 1 ? (
              <>
                <View style={s.row}>
                  <T style={{ fontSize: 21, color: C.sub }}>{tx('上班时间', 'Start')}</T>
                  <T style={{ fontSize: 23, fontWeight: '800' }}>
                    {dayKey(todays[0].start) === today ? '' : `${fmtDate(dayKey(todays[0].start))} `}{fmtTime(todays[0].start)}
                  </T>
                </View>
                <View style={s.row}>
                  <T style={{ fontSize: 21, color: C.sub }}>{tx('下班时间', 'End')}</T>
                  <T style={{ fontSize: 23, fontWeight: '800', color: todays[0].end ? C.text : C.faint }}>{todays[0].end ? fmtTime(todays[0].end) : tx('还没下班', 'Not yet')}</T>
                </View>
              </>
            ) : (
              todays.map((e, i) => (
                <View key={e.id} style={s.row}>
                  <T style={{ fontSize: 19, color: C.sub }}>{tx(`第${i + 1}次`, `Shift ${i + 1}`)}</T>
                  <T style={{ fontSize: 21, fontWeight: '700' }}>
                    {fmtTime(e.start)} – {e.end ? fmtTime(e.end) : <T style={{ fontSize: 21, color: C.green, fontWeight: '800' }}>{tx('上班中', 'at work')}</T>}
                  </T>
                </View>
              ))
            )}
            <View style={s.row}>
              <T style={{ fontSize: 21, color: C.sub }}>{open ? tx('已经做了', 'Worked so far') : tx('今天做了', 'Worked today')}</T>
              <T style={{ fontSize: 23, fontWeight: '800' }}>{fmtDuration(todayMin)}</T>
            </View>
            {!noRate ? (
              <View style={{ marginTop: 10, padding: 12, borderRadius: 14, backgroundColor: C.bg }}>
                <PayBreakdown
                  p={sumPays(todays.map((e) => pays.get(e.id)))}
                  grossMin={todays.reduce((t, e) => t + Math.max(0, ((e.end ?? now) - e.start) / 60000), 0)}
                  cur={cur}
                  totalLabel={open ? tx('到现在为止', 'So far') : tx('今天薪水', 'Pay today')}
                />
              </View>
            ) : null}
          </>
        )}
      </Card>

      {noRate ? (
        <Card style={{ backgroundColor: C.orangeSoft }}>
          <T style={{ fontSize: 21, lineHeight: 30 }}>{tx('还没有设置薪水。请先填写每小时薪水多少，才能算钱。', 'Your pay is not set yet. Enter your hourly pay first so the app can work out your salary.')}</T>
          <Btn label={tx('去设置薪水', 'Set my pay')} kind="orange" icon="settings-outline" onPress={goSettings} style={{ marginTop: 12 }} />
        </Card>
      ) : null}

      {openLong ? (
        <Card style={{ backgroundColor: C.orangeSoft }}>
          <T style={{ fontSize: 20, lineHeight: 28 }}>{tx('已经上班超过16小时了，是不是忘记打卡下班？如果下班时间不对，按完下班后可以到「记录」修改。', 'You have been clocked in for over 16 hours. Did you forget to clock out? If the end time is wrong, you can fix it on the Records page afterwards.')}</T>
        </Card>
      ) : null}

      <Btn
        big
        kind={open ? 'red' : 'blue'}
        icon={open ? 'log-out-outline' : 'log-in-outline'}
        label={open ? tx('下班打卡', 'Clock out') : tx('上班打卡', 'Clock in')}
        onPress={() => { setNow(Date.now()); setPicking(true); }}
      />
      <TimeDialog
        visible={picking}
        title={open ? tx('几点下班？', 'What time did you finish?') : tx('几点上班？', 'What time did you start?')}
        minutes={nowMin}
        onClose={() => setPicking(false)}
        onPick={onPick}
      />

      {undo ? (
        <Btn
          label={undo.kind === 'out'
            ? tx(`按错了？撤销下班打卡（${fmtTime(undo.at)}）`, `Mistake? Undo clock out (${fmtTime(undo.at)})`)
            : tx(`按错了？撤销上班打卡（${fmtTime(undo.at)}）`, `Mistake? Undo clock in (${fmtTime(undo.at)})`)}
          icon="arrow-undo-outline"
          onPress={undo.run}
          style={{ marginTop: 12 }}
        />
      ) : null}

      {hasHolPay ? (
      <Card style={{ marginTop: 16 }}>
        <T style={s.label}>{tx('今天是假日吗？', 'Is today a holiday?')}</T>
        <YesNo
          value={holiday}
          yes={tx('是假日', 'Holiday')}
          no={tx('平日', 'Normal day')}
          onChange={(v) => {
            if (v === holiday) return;
            toggleTodayHoliday();
            if (v) dialog(tx('今天算假日', 'Today is a holiday'), tx('今天的工作会用假日薪水来算。', 'Work today will be paid at the holiday rate.'));
          }}
        />
      </Card>
      ) : null}

    </ScrollView>
  );
}
