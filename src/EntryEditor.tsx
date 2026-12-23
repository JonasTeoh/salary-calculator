// 补登 / 修改一笔上班记录。补登时可以一次选很多天，用同一个上下班时间。
import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Entry, EntryPay, dayKey, keyToDate, fmtDuration, fmtMoney, fmtTime, fmtDate, weekdayName, computeDay, ratesOf, newId, isDefaultHoliday, findOverlap } from './data';
import { useStore } from './store';
import { PayBreakdown, sumPays } from './PayBreakdown';
import { tx, fontScale } from './i18n';
import { Btn, Card, DateField, MultiDatePicker, Sheet, T, TimeField, YesNo, useDialog, s, C } from './ui';

const minsOf = (t: number) => { const d = new Date(t); return d.getHours() * 60 + d.getMinutes(); };
const at = (k: string, m: number) => { const d = keyToDate(k); d.setMinutes(m); return d.getTime(); };
const NL = String.fromCharCode(10);
const DAY_MS = 24 * 3600 * 1000;

export function EntryEditor({ entry, defaultDay, onClose }: { entry: Entry | null; defaultDay?: string; onClose: () => void }) {
  const { data, saveEntry, deleteEntry } = useStore();
  const cur = data.settings.currency;
  const dialog = useDialog();
  const isNew = !entry;
  const isOpen = entry?.end === null;
  const startDay = entry ? dayKey(entry.start) : defaultDay ?? dayKey(Date.now());
  const defHol = (k: string) => isDefaultHoliday(k, data.settings, data.dayType);

  const [days, setDays] = useState<string[]>([startDay]);
  const [startMin, setStartMin] = useState(entry ? minsOf(entry.start) : data.settings.workStart);
  const [endMin, setEndMin] = useState(entry?.end ? minsOf(entry.end) : data.settings.workEnd);
  // 一天：这天是不是假日。很多天：true = 全部算假日，false = 按星期自动（例如星期日）
  const [holiday, setHoliday] = useState(entry ? entry.holiday : defHol(startDay));
  const [picking, setPicking] = useState(false);
  // 特别日子：自定义倍数（null = 不是特别日子）
  const [multText, setMultText] = useState(entry?.mult ? String(entry.mult) : '');
  const [special, setSpecial] = useState(!!entry?.mult);
  // 有薪假期：一样挑上下班时间，按正常时薪算钱
  const [leave, setLeave] = useState(!!entry?.leave);
  // 有没有加班费（自愿加班就没有）
  const [otPaid, setOtPaid] = useState(!entry?.noOt);
  const multNum = parseFloat(multText);
  const mult = !leave && special && isFinite(multNum) && multNum > 0 ? Math.min(20, multNum) : null;
  const [initial] = useState(() => JSON.stringify({ days: [startDay], startMin, endMin, holiday, mult, leave, otPaid }));
  const dirty = JSON.stringify({ days, startMin, endMin, holiday, mult, leave, otPaid }) !== initial;

  const multi = days.length > 1;
  // 没有假日薪水（假日时薪是 0）就不用问是不是假日
  const hasHolPay = (entry?.rates ?? ratesOf(data.settings)).holiday > 0;
  // 加班时薪 / 倍数是 0 就没有加班费可言，不用问
  const hasOtPay = (entry?.rates ?? ratesOf(data.settings)).ot > 0;
  const nextDay = endMin <= startMin;
  const length = ((endMin - startMin + 1440) % 1440 || 1440) * 60000; // 一笔多长（毫秒）

  const changeDays = (ks: string[]) => {
    setDays(ks);
    if (isNew) setHoliday(ks.length === 1 ? defHol(ks[0]) : false);
  };

  const drafts: Entry[] = days.map((k, i) => {
    const start = at(k, startMin);
    return {
      id: i === 0 && entry ? entry.id : newId() + i,
      start,
      end: isOpen ? null : start + length,
      holiday: multi ? holiday || defHol(k) : holiday,
      ...(mult ? { mult } : {}),
      ...(leave ? { leave: true } : {}),
      ...(!otPaid && !leave && !mult ? { noOt: true } : {}),
      rates: entry?.rates ?? ratesOf(data.settings),
    };
  });

  // 预览：跟同一天的其他记录一起算（加班要看全天）
  const previews: EntryPay[] = drafts.map((dr) => {
    const k = dayKey(dr.start);
    const sameDay = data.entries.filter((e) => e.id !== dr.id && dayKey(e.start) === k);
    return computeDay([...sameDay, dr], isOpen).get(dr.id)!;
  });
  const first = previews[0];
  const otherOnSameDay = data.entries.some((e) => e.id !== drafts[0].id && e.end !== null && dayKey(e.start) === days[0]);
  const marked = new Set(data.entries.filter((e) => e.id !== entry?.id).map((e) => dayKey(e.start)));

  const doSave = (list: Entry[]) => {
    for (const e of list) saveEntry(e);
    onClose();
  };

  const save = () => {
    if (!leave && special && !mult) {
      dialog(tx('请填倍数', 'Enter the multiplier'), tx('特别日子要填几倍，例如 2。', 'For a special day, enter how many times the pay, for example 2.'));
      return;
    }
    if (!isOpen && length > 20 * 3600 * 1000) {
      const d = fmtDuration(length / 60000);
      dialog(tx('时间太长了', 'That is too long'), tx(`一笔是 ${d}，请检查上班和下班时间。`, `Each record would be ${d}. Please check the start and end times.`));
      return;
    }
    const future = drafts.filter((e) => e.start > Date.now());
    if (future.length) {
      dialog(tx('日期还没到', 'That date has not come yet'), tx(`${fmtDate(dayKey(future[0].start))} 的上班时间在未来，请检查日期和时间。`, `The start time on ${fmtDate(dayKey(future[0].start))} is in the future. Please check the date and time.`));
      return;
    }
    // 检查重叠：跟已有的记录比，也跟这次一起补登的其他日子比（做通宵可能碰到隔天）
    const ok: Entry[] = [];
    const clashes: string[] = [];
    for (const dr of drafts) {
      const c = findOverlap([...data.entries, ...ok], dr.start, dr.end, dr.id);
      if (c) clashes.push(`${fmtDate(dayKey(dr.start))} (${fmtTime(c.start)} – ${c.end ? fmtTime(c.end) : tx('现在', 'now')})`);
      else ok.push(dr);
    }
    if (clashes.length && ok.length === 0) {
      dialog(
        tx('时间重叠了', 'Times overlap'),
        tx(`这些时间已经有记录了：${NL}${clashes.join(NL)}${NL}${NL}同一段时间不能记两次，请改一下时间或日期。`, `These times already have a record:${NL}${clashes.join(NL)}${NL}${NL}The same time cannot be recorded twice. Please change the time or dates.`),
        [{ text: tx('回去改', 'Go back and change'), kind: 'blue' }],
      );
      return;
    }
    if (clashes.length) {
      dialog(
        tx('有些日子已经有记录', 'Some days already have a record'),
        tx(`这些日子的时间重叠了：${NL}${clashes.join(NL)}${NL}${NL}要跳过这些日子，只保存其他 ${ok.length} 天吗？`, `These days overlap:${NL}${clashes.join(NL)}${NL}${NL}Skip them and save the other ${ok.length} ${ok.length === 1 ? 'day' : 'days'}?`),
        [
          { text: tx(`跳过，保存其他 ${ok.length} 天`, `Skip them, save ${ok.length}`), kind: 'green', onPress: () => doSave(ok) },
          { text: tx('回去改', 'Go back and change') },
        ],
      );
      return;
    }
    doSave(ok);
  };

  // 按关闭 / 返回键：有改动还没保存就先问
  const requestClose = () => {
    if (!dirty) { onClose(); return; }
    dialog(tx('还没保存', 'Not saved yet'), tx('你改了这笔记录，但是还没按「保存」。', 'You made changes but have not tapped "Save" yet.'), [
      { text: tx('回去保存', 'Go back and save'), kind: 'blue' },
      { text: tx('不保存，离开', 'Leave without saving'), onPress: onClose },
    ]);
  };

  const del = () =>
    dialog(tx('删除这笔记录？', 'Delete this record?'), tx('删除了就找不回来。', 'Once deleted, it cannot be brought back.'), [
      { text: tx('删除', 'Delete'), kind: 'red', onPress: () => { deleteEntry(drafts[0].id); onClose(); } },
      { text: tx('不要删除', 'Keep it') },
    ]);

  const total = sumPays(previews);

  return (
    <Sheet
      visible
      title={isNew ? tx('补登记录', 'Add a record') : tx('修改记录', 'Edit record')}
      onClose={requestClose}
      footer={<Btn label={multi ? tx(`保存 ${days.length} 天`, `Save ${days.length} days`) : tx('保存', 'Save')} kind="green" icon="checkmark" onPress={save} />}
    >
      <T style={s.label}>{isNew ? tx('哪一天？（可以选很多天）', 'Which day? (you can pick many)') : tx('哪一天？', 'Which day?')}</T>
      {isNew && multi ? (
        <Card>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {days.map((k) => (
              <Pressable
                key={k}
                onPress={() => changeDays(days.filter((x) => x !== k))}
                accessibilityLabel={tx(`取消 ${fmtDate(k)}`, `Remove ${fmtDate(k)}`)}
                style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 12, paddingRight: 8, paddingVertical: 8, borderRadius: 12, backgroundColor: C.blueSoft }}
              >
                <T style={{ fontSize: 18, fontWeight: '700', color: C.primary }}>{fmtDate(k)} {weekdayName(k)}</T>
                <Ionicons name="close-circle" size={22} color={C.primary} style={{ marginLeft: 4 }} />
              </Pressable>
            ))}
          </View>
          <T style={[s.hint, { marginTop: 8 }]}>{tx('点日期上的 × 可以拿掉那一天', 'Tap × on a date to remove it')}</T>
        </Card>
      ) : (
        <DateField value={days[0]} onChange={(k) => changeDays([k])} />
      )}
      {isNew ? (
        <Btn
          label={tx('从月历选很多天', 'Pick many days from calendar')}
          icon="calendar-outline"
          kind="blue"
          onPress={() => setPicking(true)}
          style={{ marginBottom: 14 }}
        />
      ) : null}
      <MultiDatePicker visible={picking} value={days} marked={marked} onClose={() => setPicking(false)} onPick={changeDays} />


      <Card>
        <T style={s.label}>{tx('上班时间', 'Start time')}</T>
        <TimeField minutes={startMin} onChange={setStartMin} title={tx('上班时间', 'Start time')} />
      </Card>

      {isOpen ? (
        <Card style={{ backgroundColor: C.greenSoft }}>
          <T style={{ fontSize: 21 }}>{tx('还在上班中，下班时请到「打卡」按下班。', 'Still at work. When you finish, tap clock out on the Clock page.')}</T>
        </Card>
      ) : (
        <Card>
          <T style={s.label}>{tx('下班时间', 'End time')}</T>
          <TimeField minutes={endMin} onChange={setEndMin} title={tx('下班时间', 'End time')} />
          {nextDay ? <T style={[s.hint, { color: C.orange, fontWeight: '700' }]}>{tx('下班是第二天（做通宵）', 'Ends the next day (overnight)')}</T> : null}
        </Card>
      )}

      {/* 这笔是上班还是有薪假期 */}
      {!isOpen ? (
        <Card style={leave ? { backgroundColor: C.tealSoft } : undefined}>
          <T style={s.label}>{tx('这笔是什么？', 'What is this record?')}</T>
          <View style={s.yesno}>
            {[false, true].map((v) => (
              <Pressable
                key={String(v)}
                onPress={() => setLeave(v)}
                accessibilityRole="radio"
                accessibilityState={{ selected: leave === v }}
                style={[s.yn, leave === v && { backgroundColor: v ? C.teal : C.primary, borderColor: v ? C.teal : C.primary }]}
              >
                <T style={[s.ynText, leave === v && { color: '#fff', fontWeight: '800' }]}>{v ? tx('有薪假期', 'Paid leave') : tx('上班', 'Work')}</T>
              </Pressable>
            ))}
          </View>
          {leave ? <T style={s.hint}>{tx('一样选时间，这段时间照正常时薪算钱。', 'Pick the times as usual; they are paid at the normal hourly rate.')}</T> : null}
        </Card>
      ) : null}

      {hasHolPay && !mult && !leave ? (
      <Card>
        {multi ? (
          <>
            <T style={s.label}>{tx('这些日子是假日吗？', 'Are these days holidays?')}</T>
            <YesNo value={holiday} onChange={setHoliday} yes={tx('全部都是假日', 'All holidays')} no={tx('按星期自动', 'Auto by weekday')} />
            {!holiday ? <T style={s.hint}>{tx('按设置里的星期六 / 星期日来判断。', 'Uses your Saturday / Sunday setting.')}</T> : null}
          </>
        ) : (
          <>
            <T style={s.label}>{tx('这天是假日吗？', 'Is this day a holiday?')}</T>
            <YesNo value={holiday} onChange={setHoliday} yes={tx('是假日', 'Holiday')} no={tx('平日', 'Normal day')} />
          </>
        )}
      </Card>
      ) : null}

      {/* 有没有加班费：自愿加班就拿掉勾。只有加班时薪 / 倍数不是 0 才出现 */}
      {hasOtPay && !isOpen && !leave && !mult ? (
        <Card>
          <Pressable
            onPress={() => setOtPaid(!otPaid)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: otPaid }}
            style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center' }, pressed && { opacity: 0.6 }]}
          >
            <Ionicons name={otPaid ? 'checkbox' : 'square-outline'} size={34} color={otPaid ? C.primary : C.sub} />
            <T style={{ fontSize: 21, fontWeight: '700', marginLeft: 10, flex: 1 }}>{tx('有加班费', 'Overtime is paid')}</T>
          </Pressable>
          <T style={s.hint}>
            {otPaid
              ? tx('自愿加班、没有加班费的话，把勾拿掉。', 'If this was voluntary overtime with no overtime pay, untick this.')
              : tx('自愿加班：超过正常时间的部分照样记时间，但不算钱。', 'Voluntary overtime: time above the normal hours is still recorded but not paid.')}
          </T>
        </Card>
      ) : null}

      {/* 最下面：特别日子（自定义倍数），时薪月薪都可以用 */}
      {!isOpen && !leave ? (
        <Card style={special ? { backgroundColor: C.purpleSoft } : undefined}>
          <T style={s.label}>{tx('特别日子（自定义倍数）', 'Special day (custom rate)')}</T>
          <YesNo
            value={special}
            onChange={(v) => { setSpecial(v); if (v && !multText) setMultText('2'); }}
            yes={tx('是特别日子', 'Special day')}
            no={tx('不是', 'No')}
          />
          {special ? (
            <>
              <T style={[s.label, { marginTop: 14 }]}>{tx('时薪的几倍？', 'How many times the hourly pay?')}</T>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                {['1.5', '2', '3'].map((v) => (
                  <Pressable
                    key={v}
                    onPress={() => setMultText(v)}
                    style={[s.yn, multText === v && { backgroundColor: C.purple, borderColor: C.purple }]}
                  >
                    <T style={[s.ynText, multText === v && { color: '#fff', fontWeight: '800' }]}>{tx(`${v} 倍`, `${v}×`)}</T>
                  </Pressable>
                ))}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <T style={{ fontSize: 19, color: C.sub, marginRight: 10 }}>{tx('自己填：', 'Or type:')}</T>
                <TextInput
                  value={multText}
                  onChangeText={(t) => setMultText(t.replace(/[^0-9.]/g, ''))}
                  keyboardType="decimal-pad"
                  placeholder="2"
                  placeholderTextColor={C.faint}
                  maxFontSizeMultiplier={1.3}
                  style={{ flex: 1, minWidth: 0, fontSize: 26 * fontScale(), fontWeight: '800', color: C.text, borderWidth: 2, borderColor: C.line, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: C.card }}
                />
                <T style={{ fontSize: 21, color: C.sub, marginLeft: 10 }}>{tx('倍', '×')}</T>
              </View>
              <T style={s.hint}>{tx('这一笔全部按「正常时薪 × 倍数」算，不分加班和假日。', 'All of this record is paid at normal hourly pay × this number, with no overtime or holiday split.')}</T>
            </>
          ) : null}
        </Card>
      ) : null}

      {first && !isOpen ? (
        <Card style={{ backgroundColor: C.blueSoft }}>
          {multi ? (
            <>
              <PayBreakdown p={total} grossMin={(length / 60000) * days.length} cur={cur} totalLabel={tx(`${days.length} 天合计`, `Total for ${days.length} days`)} />
              <T style={{ fontSize: 16, color: C.sub, marginTop: 8, lineHeight: 23 }}>
                {tx(`每天 ${fmtDuration(length / 60000)}，${days.length} 天加起来。`, `${fmtDuration(length / 60000)} each day, ${days.length} days added together.`)}
              </T>
            </>
          ) : (
            <PayBreakdown p={first} grossMin={length / 60000} cur={cur} totalLabel={tx('这一笔薪水', 'Pay for this record')} mult={mult ?? undefined} />
          )}
          {!multi && first.otMin > 0 && otherOnSameDay ? (
            <T style={{ fontSize: 16, color: C.sub, marginTop: 8, lineHeight: 23 }}>
              {tx('这天还有别的记录，每天正常时间是合起来算的，超过的部分算加班。', 'This day has other records. Normal hours are counted for the whole day; anything above them is overtime.')}
            </T>
          ) : null}
        </Card>
      ) : null}

      {!isNew ? <Btn label={tx('删除这笔记录', 'Delete this record')} kind="red" icon="trash-outline" onPress={del} style={{ marginTop: 14 }} /> : null}
    </Sheet>
  );
}
