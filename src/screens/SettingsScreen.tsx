// 设置：薪水多少、加班、假日，还有备份
import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { StorageAccessFramework, writeAsStringAsync } from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { useStore } from '../store';
import { tx, fontScale, FONT_SCALES } from '../i18n';
import { APP_VERSION } from '../release';
import { WhatsNew } from '../WhatsNew';
import { PayMode, Settings, dayKey, fmtMoney, parseData, ratesAt, ratesOf, toBackup, toCsv, BACKUP_APP } from '../data';
import { Btn, Card, Header, T, TimeField, YesNo, useDialog, s, C } from '../ui';

const toStr = (n: number) => (n ? String(n) : '');
const toNum = (t: string) => {
  const v = parseFloat(t.replace(/[^0-9.]/g, ''));
  return isFinite(v) && v >= 0 ? v : 0;
};
const round2 = (n: number) => Math.round(n * 100) / 100;

function NumField({ label, value, onChange, unit, hint, extra }: {
  label: string; value: string; onChange: (t: string) => void; unit: string; hint?: string; extra?: React.ReactNode;
}) {
  return (
    <Card>
      <T style={s.label}>{label}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <TextInput
          value={value}
          onChangeText={(t) => onChange(t.replace(/[^0-9.]/g, ''))}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor={C.faint}
          maxFontSizeMultiplier={1.3}
          style={{ flex: 1, minWidth: 0, width: '100%', fontSize: 30 * fontScale(), fontWeight: '800', color: C.text, borderWidth: 2, borderColor: C.line, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: C.bg }}
        />
        <T style={{ fontSize: 21, marginLeft: 12, color: C.sub, minWidth: 60 }}>{unit}</T>
      </View>
      {hint ? <T style={s.hint}>{hint}</T> : null}
      {extra}
    </Card>
  );
}

// 提示字：这一格还没填时，告诉他一般是几倍、等于多少钱
function Hint({ times, base, value, cur }: { times: number; base: number; value: string; cur: string }) {
  if (base <= 0 || value.trim() !== '') return null;
  const amt = `${cur} ${round2(base * times).toFixed(2)}`;
  return <T style={s.hint}>{tx(`一般是正常薪水的 ${times} 倍，也就是 ${amt}`, `Usually ${times}× the normal pay, which is ${amt}`)}</T>;
}

const NL = String.fromCharCode(10);

// 换字体大小 / 语言时整个画面会重新挂载。记住离页面底部多远，重新挂载后滚回原地，
// 不会跳回最上面（字体变大变小，页面长度会变，所以用「离底部多远」来记）
let restoreFromBottom: number | null = null;

export function SettingsScreen({ onDirty }: { onDirty?: (dirty: boolean) => void }) {
  const { data, saveSettings, replaceAll, setLanguage, setTextSize } = useStore();
  const dialog = useDialog();
  const [newOpen, setNewOpen] = useState(false);
  const st = data.settings;
  const [f, setF] = useState({
    hourly: toStr(st.hourly), ot: toStr(st.ot), holiday: toStr(st.holiday),
    normalHours: toStr(st.normalHours), breakMin: toStr(st.breakMin), currency: st.currency,
    satHoliday: st.satHoliday, sunHoliday: st.sunHoliday,
    workStart: st.workStart, workEnd: st.workEnd,
    mode: st.mode as PayMode, monthly: toStr(st.monthly), workDays: st.workDays,
    otMult: String(st.otMult), holMult: String(st.holMult),
  });
  const set = (k: keyof typeof f) => (v: any) => setF((o) => ({ ...o, [k]: v }));

  const next: Settings = {
    ...st, // 先放原本的，字段顺序一样，比较才准
    hourly: toNum(f.hourly), ot: toNum(f.ot), holiday: toNum(f.holiday),
    normalHours: Math.min(24, toNum(f.normalHours)), breakMin: Math.min(600, Math.round(toNum(f.breakMin))),
    currency: f.currency.trim().slice(0, 6) || 'RM',
    satHoliday: f.satHoliday, sunHoliday: f.sunHoliday,
    lang: st.lang,
    workStart: f.workStart, workEnd: f.workEnd,
    fontScale: st.fontScale,
    mode: f.mode, monthly: toNum(f.monthly), workDays: [...f.workDays].sort(),
    otMult: toNum(f.otMult), holMult: toNum(f.holMult),
  };
  const monthlyMode = f.mode === 'monthly';
  const nr = ratesOf(next); // 实际用来算钱的（月薪时 ot / holiday 是倍数）
  const changed = JSON.stringify(next) !== JSON.stringify(st);
  // 告诉外面「有没有还没保存的改动」，换页时要提醒
  useEffect(() => { onDirty?.(changed); }, [changed]);
  useEffect(() => () => onDirty?.(false), []);
  const ratesChanged = JSON.stringify(nr) !== JSON.stringify(ratesOf(st));

  const saved = tx('已经保存了', 'Saved');
  const save = () => {
    if (monthlyMode && (next.workDays.length === 0 || next.normalHours <= 0)) {
      dialog(tx('还差一点', 'Almost there'), tx('月薪要选做工天，也要填每天正常做几个小时，才能算出时薪。', 'For a monthly salary, pick your work days and enter normal hours per day so the hourly pay can be worked out.'));
      return;
    }
    const done = data.entries.filter((e) => e.end !== null);
    if (!ratesChanged || done.length === 0) {
      saveSettings(next, null);
      dialog(saved);
      return;
    }
    const n = new Date();
    const monthStart = dayKey(new Date(n.getFullYear(), n.getMonth(), 1));
    dialog(tx('新的薪水从什么时候开始算？', 'When does the new pay start?'), tx('以前的记录要不要也用新的薪水重新计算？', 'Should older records also be worked out again with the new pay?'), [
      { text: tx('从今天开始', 'From today'), kind: 'green', onPress: () => { saveSettings(next, dayKey(n)); dialog(saved, tx('今天和以后的记录用新的薪水。', 'Today and later records use the new pay.')); } },
      { text: tx('这个月的记录也一起改', 'Also this month’s records'), onPress: () => { saveSettings(next, monthStart); dialog(saved, tx('这个月所有的记录都用新的薪水。', 'All records this month use the new pay.')); } },
      { text: tx('全部记录都改', 'All records'), onPress: () => { saveSettings(next, '0000-00-00'); dialog(saved, tx('全部记录都用新的薪水重新计算。', 'All records were worked out again with the new pay.')); } },
      { text: tx('取消', 'Cancel') },
    ]);
  };

  const scrollRef = useRef<any>(null);
  const pos = useRef({ y: 0, viewH: 0, contentH: 0 });
  const keepPlace = () => { const p = pos.current; restoreFromBottom = Math.max(0, p.contentH - p.y - p.viewH); };
  const onContentSize = (_: number, h: number) => {
    pos.current.contentH = h;
    if (restoreFromBottom !== null && pos.current.viewH > 0) {
      const y = Math.max(0, h - pos.current.viewH - restoreFromBottom);
      restoreFromBottom = null;
      scrollRef.current?.scrollTo({ y, animated: false });
    }
  };

  // 换语言：马上生效。设置有改动还没保存的话，先请他保存，免得改动不见
  const pickLang = (l: 'zh' | 'en') => {
    if (l === st.lang) return;
    if (changed) {
      dialog(tx('请先保存设置', 'Please save first'), tx('你改了设置还没保存。先按「保存设置」，再换语言。', 'You have unsaved changes. Tap "Save settings" first, then change the language.'));
      return;
    }
    keepPlace();
    setLanguage(l);
  };

  // 换字体大小：跟换语言一样马上生效
  const pickSize = (k: number) => {
    if (k === st.fontScale) return;
    if (changed) {
      dialog(tx('请先保存设置', 'Please save first'), tx('你改了设置还没保存。先按「保存设置」，再换字体大小。', 'You have unsaved changes. Tap "Save settings" first, then change the text size.'));
      return;
    }
    keepPlace();
    setTextSize(k);
  };

  // ---------- 备份 ----------
  const stamp = dayKey(Date.now());
  const saveFile = async (name: string, content: string, mime: string, ext: string) => {
    try {
      if (Platform.OS === 'android') {
        dialog(tx('选一个地方保存', 'Choose where to save'), tx('等一下会打开文件夹，建议选「Download / 下载」，然后按下面的「使用此文件夹」。', 'A folder picker will open. Choose "Download", then tap "Use this folder" at the bottom.'), [
          {
            text: tx('好，打开文件夹', 'OK, open folders'), kind: 'green', onPress: async () => {
              try {
                const perm = await StorageAccessFramework.requestDirectoryPermissionsAsync();
                if (!perm.granted) return;
                const uri = await StorageAccessFramework.createFileAsync(perm.directoryUri, name, mime);
                await writeAsStringAsync(uri, content);
                dialog(tx('保存好了', 'Saved'), tx(`文件「${name}.${ext}」已经保存在你选的文件夹。`, `The file "${name}.${ext}" was saved in the folder you chose.`));
              } catch (e: any) {
                dialog(tx('保存失败', 'Could not save'), String(e?.message ?? e));
              }
            },
          },
          { text: tx('取消', 'Cancel') },
        ]);
      } else {
        const file = new File(Paths.document, `${name}.${ext}`);
        if (file.exists) file.delete();
        file.create();
        file.write(content);
        if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri, { mimeType: mime });
        else dialog(tx('保存好了', 'Saved'), file.uri);
      }
    } catch (e: any) {
      dialog(tx('保存失败', 'Could not save'), String(e?.message ?? e));
    }
  };

  const backupName = tx(`薪水备份-${stamp}`, `salary-backup-${stamp}`);
  const shareBackup = async () => {
    try {
      const file = new File(Paths.cache, `${backupName}.json`);
      if (file.exists) file.delete();
      file.create();
      file.write(toBackup(data));
      await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: tx('把备份传到 WhatsApp / 电邮 / Google Drive', 'Send the backup to WhatsApp / email / Google Drive') });
    } catch (e: any) {
      dialog(tx('分享失败', 'Could not share'), String(e?.message ?? e));
    }
  };

  const exportBackup = () =>
    dialog(tx('导出备份', 'Export backup'), tx('备份里有全部的上班记录和薪水设置。换手机时可以用来导入。', 'The backup has all your work records and pay settings. Use it to bring everything to a new phone.'), [
      { text: tx('保存到手机', 'Save to phone'), kind: 'green', onPress: () => saveFile(backupName, toBackup(data), 'application/json', 'json') },
      { text: tx('分享（WhatsApp / 电邮）', 'Share (WhatsApp / email)'), onPress: shareBackup },
      { text: tx('取消', 'Cancel') },
    ]);

  const importBackup = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
      if (res.canceled || !res.assets?.[0]) return;
      let text = '';
      try { text = await new File(res.assets[0].uri).text(); } catch {}
      let parsed: any = null;
      try { parsed = JSON.parse(text.replace(/^﻿/, '')); } catch {}
      const nd = parsed && parsed.app === BACKUP_APP ? parseData(parsed) : null;
      if (!nd) {
        dialog(tx('不能导入', 'Cannot import'), tx('这个文件不是「薪水计算机」的备份。请选之前导出的 .json 备份文件。', 'This file is not a backup from this app. Please choose a .json backup you exported before.'));
        return;
      }
      // 导入时保留现在选的语言
      nd.settings.lang = st.lang;
      const done = nd.entries.filter((e) => e.end !== null).length;
      dialog(tx('导入备份？', 'Import backup?'), tx(`备份里有 ${done} 笔上班记录。${NL}${NL}导入后，手机里现在的记录会被备份取代。`, `The backup has ${done} work records.${NL}${NL}Importing replaces the records on this phone with the backup.`), [
        { text: tx('导入', 'Import'), kind: 'red', onPress: () => { replaceAll(nd); dialog(tx('导入好了', 'Imported')); } },
        { text: tx('取消', 'Cancel') },
      ]);
    } catch (e: any) {
      dialog(tx('导入失败', 'Import failed'), String(e?.message ?? e));
    }
  };

  const exportCsv = () => saveFile(tx(`上班记录-${stamp}`, `work-records-${stamp}`), toCsv(data), 'text/csv', 'csv');

  const LangBtn = ({ l, label }: { l: 'zh' | 'en'; label: string }) => (
    <Pressable onPress={() => pickLang(l)} style={[s.yn, st.lang === l && { backgroundColor: C.primary, borderColor: C.primary }]} accessibilityRole="radio" accessibilityState={{ selected: st.lang === l }}>
      <T style={[s.ynText, st.lang === l && { color: '#fff', fontWeight: '800' }]}>{label}</T>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title={tx('设置', 'Settings')} />
      <ScrollView
        ref={scrollRef}
        onScroll={(e) => { pos.current.y = e.nativeEvent.contentOffset.y; }}
        scrollEventThrottle={32}
        onLayout={(e) => { pos.current.viewH = e.nativeEvent.layout.height; if (restoreFromBottom !== null) onContentSize(0, pos.current.contentH); }}
        onContentSizeChange={onContentSize}
        contentContainerStyle={{ padding: 16, paddingTop: 0, paddingBottom: changed ? 120 : 40 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* 最上面：时薪还是月薪 */}
        <Card>
          <T style={s.label}>{tx('薪水方式', 'How are you paid?')}</T>
          <View style={s.yesno}>
            {(['hourly', 'monthly'] as const).map((m) => (
              <Pressable key={m} onPress={() => set('mode')(m)} accessibilityRole="radio" accessibilityState={{ selected: f.mode === m }} style={[s.yn, f.mode === m && { backgroundColor: C.primary, borderColor: C.primary }]}>
                <T style={[s.ynText, f.mode === m && { color: '#fff', fontWeight: '800' }]}>{m === 'hourly' ? tx('时薪', 'Hourly') : tx('月薪', 'Monthly')}</T>
              </Pressable>
            ))}
          </View>
        </Card>

        {monthlyMode ? (
          <>
            <NumField label={tx('月薪', 'Monthly salary')} value={f.monthly} onChange={set('monthly')} unit={next.currency} />
            <Card>
              <T style={s.label}>{tx('哪几天做工？', 'Which days do you work?')}</T>
              <View style={{ flexDirection: 'row', gap: 5 }}>
                {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                  const on = f.workDays.includes(d);
                  return (
                    <Pressable
                      key={d}
                      onPress={() => set('workDays')(on ? f.workDays.filter((x) => x !== d) : [...f.workDays, d])}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      style={{ flex: 1, height: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: on ? C.primary : C.line, backgroundColor: on ? C.primary : C.card }}
                    >
                      <T style={{ fontSize: 19, fontWeight: '800', color: on ? '#fff' : d === 0 || d === 6 ? C.red : C.text }}>{tx('日一二三四五六', 'SMTWTFS')[d]}</T>
                    </Pressable>
                  );
                })}
              </View>
              {/* 快捷：只留一至五、一至六 */}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                {[{ l: tx('一至五', 'Mon–Fri'), v: [1, 2, 3, 4, 5] }, { l: tx('一至六', 'Mon–Sat'), v: [1, 2, 3, 4, 5, 6] }].map((q) => (
                  <Pressable key={q.l} onPress={() => set('workDays')(q.v)} style={({ pressed }) => [{ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, backgroundColor: C.blueSoft }, pressed && { opacity: 0.6 }]}>
                    <T style={{ fontSize: 18, color: C.primary, fontWeight: '700' }}>{q.l}</T>
                  </Pressable>
                ))}
              </View>
            </Card>
            <NumField
              label={tx('每天正常做几个小时', 'Normal hours per day')}
              value={f.normalHours}
              onChange={set('normalHours')}
              unit={tx('小时', 'hours')}
              hint={tx('用来算时薪，超过这个时间就算加班。', 'Used to work out the hourly pay. Anything above this counts as overtime.')}
            />
            {(() => {
              // 例子：这个月有几个做工天，每天、每小时多少
              const now = Date.now();
              const r = ratesAt(nr, now);
              const d = new Date(now);
              if (!(next.monthly > 0) || r.days === 0) return null;
              return (
                <Card style={{ backgroundColor: C.blueSoft }}>
                  <T style={{ fontSize: 19, lineHeight: 28 }}>
                    {tx(`这个月（${d.getMonth() + 1}月）有 ${r.days} 个做工天`, `This month has ${r.days} work days`)}
                  </T>
                  <T style={{ fontSize: 21, fontWeight: '800', marginTop: 4 }}>{tx('每天 ', 'Per day ')}{fmtMoney(r.daily, next.currency)}</T>
                  {r.base > 0 ? <T style={{ fontSize: 21, fontWeight: '800' }}>{tx('每小时 ', 'Per hour ')}{fmtMoney(r.base, next.currency)}</T> : null}
                  <T style={[s.hint, { marginTop: 6 }]}>{tx('每个月的做工天不一样，每天和每小时的薪水会按那个月自动算。', 'Work days differ each month, so the daily and hourly pay are worked out for each month.')}</T>
                </Card>
              );
            })()}
            <NumField
              label={tx('加班是时薪的几倍', 'Overtime: times the hourly pay')}
              value={f.otMult}
              onChange={set('otMult')}
              unit={tx('倍', '×')}
              hint={tx('一般是 1.5 倍。填 0 就不算加班。', 'Usually 1.5. Enter 0 for no overtime.')}
            />
            <NumField
              label={tx('假日是时薪的几倍', 'Holiday: times the hourly pay')}
              value={f.holMult}
              onChange={set('holMult')}
              unit={tx('倍', '×')}
              hint={tx('一般是 2 倍。填 0 就不分假日。', 'Usually 2. Enter 0 if there is no holiday pay.')}
            />
          </>
        ) : (
          <>
        <NumField label={tx('正常每小时薪水', 'Normal pay per hour')} value={f.hourly} onChange={set('hourly')} unit={next.currency} />
        <NumField
          label={tx('加班每小时薪水', 'Overtime pay per hour')}
          value={f.ot}
          onChange={set('ot')}
          unit={next.currency}
          hint={tx('填 0 就不算加班，全部当正常时间算。', 'Enter 0 if you have no overtime pay; all hours count as normal.')}
          extra={<Hint times={1.5} base={next.hourly} value={f.ot} cur={next.currency} />}
        />
        <NumField
          label={tx('假日每小时薪水', 'Holiday pay per hour')}
          value={f.holiday}
          onChange={set('holiday')}
          unit={next.currency}
          hint={tx('填 0 就不分假日，每天都当平日算。', 'Enter 0 if you have no holiday pay; every day counts as a normal day.')}
          extra={<Hint times={2} base={next.hourly} value={f.holiday} cur={next.currency} />}
        />
          </>
        )}
        <Card>
          <T style={s.label}>{tx('正常上班时间', 'Usual start time')}</T>
          <TimeField minutes={f.workStart} onChange={set('workStart')} title={tx('正常上班时间', 'Usual start time')} />
          <T style={[s.label, { marginTop: 16 }]}>{tx('正常下班时间', 'Usual end time')}</T>
          <TimeField minutes={f.workEnd} onChange={set('workEnd')} title={tx('正常下班时间', 'Usual end time')} />
          <T style={s.hint}>{tx('补登记录时会先填这两个时间。', 'New records you add start with these times.')}</T>
        </Card>
        {!monthlyMode && next.ot > 0 ? (
        <NumField
          label={tx('每天正常做几个小时', 'Normal hours per day')}
          value={f.normalHours}
          onChange={set('normalHours')}
          unit={tx('小时', 'hours')}
          hint={tx('超过这个时间就算加班。填 0 就不算加班。', 'Anything above this counts as overtime. Enter 0 for no overtime.')}
        />
        ) : null}
        <NumField
          label={tx('每天休息时间（不算钱）', 'Unpaid break per day')}
          value={f.breakMin}
          onChange={set('breakMin')}
          unit={tx('分钟', 'min')}
          hint={tx('例如午餐休息1小时就填 60。不扣就填 0。', 'For a 1-hour lunch break, enter 60. Enter 0 for none.')}
        />

        {nr.holiday > 0 ? (
        <Card>
          <T style={s.label}>{tx('星期六算假日吗？', 'Is Saturday a holiday?')}</T>
          <YesNo value={f.satHoliday} onChange={set('satHoliday')} yes={tx('算假日', 'Holiday')} no={tx('不算', 'No')} />
          <T style={[s.label, { marginTop: 16 }]}>{tx('星期日算假日吗？', 'Is Sunday a holiday?')}</T>
          <YesNo value={f.sunHoliday} onChange={set('sunHoliday')} yes={tx('算假日', 'Holiday')} no={tx('不算', 'No')} />
          <T style={s.hint}>{tx('公共假期可以在「打卡」页面按「是假日」。', 'For a public holiday, tap "Holiday" on the Clock page.')}</T>
        </Card>
        ) : null}

        <Card>
          <T style={s.label}>{tx('钱的单位', 'Currency')}</T>
          <TextInput
            value={f.currency}
            onChangeText={set('currency')}
            maxLength={6}
            maxFontSizeMultiplier={1.3}
            style={{ fontSize: 26 * fontScale(), fontWeight: '800', color: C.text, borderWidth: 2, borderColor: C.line, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: C.bg }}
          />
          <T style={s.hint}>{tx('一般用 RM。', 'Usually RM.')}</T>
        </Card>

        <View style={{ height: 14 }} />

        <T style={[s.label, { fontSize: 24, marginBottom: 12 }]}>{tx('资料备份', 'Backup')}</T>
        <Card>
          <T style={{ fontSize: 19, color: C.sub, lineHeight: 27, marginBottom: 6 }}>
            {tx('所有记录都保存在这台手机里，会一直留着。换手机或怕手机坏，可以先导出备份。', 'All records are kept on this phone and stay there. Export a backup before changing phones, or in case the phone breaks.')}
          </T>
          <Btn label={tx('导出备份', 'Export backup')} icon="cloud-upload-outline" onPress={exportBackup} style={{ marginTop: 10 }} />
          <Btn label={tx('导入备份', 'Import backup')} icon="cloud-download-outline" onPress={importBackup} style={{ marginTop: 12 }} />
          <Btn label={tx('导出成 Excel 表格', 'Export to Excel')} icon="document-text-outline" onPress={exportCsv} style={{ marginTop: 12 }} />
        </Card>

        <T style={[s.label, { fontSize: 24, marginBottom: 12, marginTop: 10 }]}>{tx('字体大小', 'Text size')}</T>
        <Card>
          <View style={[s.yesno, { gap: 6 }]}>
            {FONT_SCALES.map((k, i) => [k, [tx('特小', 'X-Small'), tx('小', 'Small'), tx('标准', 'Normal'), tx('大', 'Large'), tx('特大', 'X-Large')][i]] as const).map(([k, label]) => {
              const on = st.fontScale === k;
              return (
                <Pressable key={k} onPress={() => pickSize(k)} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[s.yn, { paddingVertical: 6, paddingHorizontal: 2 }, on && { backgroundColor: C.primary, borderColor: C.primary }]}>
                  {/* 每个按钮的「字」用那个大小显示，看得出差别 */}
                  <Text maxFontSizeMultiplier={1.3} style={{ fontSize: 22 * k, fontWeight: '800', color: on ? '#fff' : C.text }}>{tx('字', 'Aa')}</Text>
                  <Text maxFontSizeMultiplier={1.2} numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 14, color: on ? '#fff' : C.sub }}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <T style={[s.label, { fontSize: 24, marginBottom: 12, marginTop: 10 }]}>{tx('语言', 'Language')}</T>
        <Card>
          <View style={s.yesno}>
            <LangBtn l="en" label="English" />
            <LangBtn l="zh" label="中文" />
          </View>
        </Card>

        <Pressable onPress={() => setNewOpen(true)} style={({ pressed }) => [{ alignItems: 'center', paddingVertical: 12, marginTop: 6 }, pressed && { opacity: 0.6 }]}>
          <T style={{ fontSize: 18, color: C.primary, fontWeight: '700' }}>{tx("有什么新功能？", "What's new?")}</T>
          <T style={{ color: C.faint, fontSize: 16, marginTop: 4 }}>
            {tx(`薪水计算机 ${APP_VERSION} · 共 ${data.entries.length} 笔记录`, `Salary Calculator ${APP_VERSION} · ${data.entries.length} records`)}
          </T>
        </Pressable>
        <WhatsNew visible={newOpen} onClose={() => setNewOpen(false)} />
      </ScrollView>
      {/* 有改动才浮出来，放在底部最显眼的地方 */}
      {changed ? (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, paddingHorizontal: 16, backgroundColor: 'rgba(244,246,251,0.96)', borderTopWidth: 1, borderColor: C.line }}>
          <T style={{ fontSize: 17, color: C.orange, textAlign: 'center', marginBottom: 6, fontWeight: '700' }}>{tx('设置改了，还没保存', 'Settings changed, not saved yet')}</T>
          <Btn label={tx('保存设置', 'Save settings')} kind="green" icon="checkmark" onPress={save} />
        </View>
      ) : null}
    </View>
  );
}
