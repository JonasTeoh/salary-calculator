// 共用的大字体、大按钮、对话框、日期和时间选择。
import React, { createContext, useContext, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextProps, View, ViewStyle, StyleProp } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addDays, ampm, dayKey, fmtDate, keyToDate, weekdayName } from './data';
import { tx, monthLabel, fontScale } from './i18n';

// 沿用 Budget Planner 的浅色色系
export const C = {
  bg: '#F4F6FB',
  card: '#FFFFFF',
  text: '#0F172A',
  sub: '#475569',
  faint: '#94A3B8',
  line: '#E6EAF2',
  primary: '#2563EB',
  primaryDeep: '#1D4ED8',
  green: '#059669',
  greenSoft: '#E6F7F1',
  red: '#DC2626',
  redSoft: '#FCEAEA',
  orange: '#D97706',
  orangeSoft: '#FEF3E2',
  blue: '#2563EB',
  blueSoft: '#EAF1FF',
  purple: '#7C3AED',     // 特别日子
  purpleSoft: '#F1EAFE',
  teal: '#0E7490',       // 有薪假期
  tealSoft: '#E0F4F8',
};

const shadowSm = { shadowColor: '#2563EB', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 2 };

// 手机字体调很大时，限制最多放大 1.3 倍，免得画面挤爆
// 设置里的「字体大小」也在这里放大
export function T({ style, ...p }: TextProps) {
  const k = fontScale();
  if (k === 1) return <Text maxFontSizeMultiplier={1.3} {...p} style={[s.t, style]} />;
  const f = StyleSheet.flatten([s.t, style]) as any;
  return (
    <Text
      maxFontSizeMultiplier={1.3}
      {...p}
      style={[f, { fontSize: (f.fontSize ?? 20) * k }, f.lineHeight ? { lineHeight: f.lineHeight * k } : null]}
    />
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

type BtnKind = 'green' | 'red' | 'plain' | 'blue' | 'orange';
export function Btn({
  label, onPress, kind = 'plain', icon, big, style, disabled,
}: {
  label: string; onPress: () => void; kind?: BtnKind; icon?: any; big?: boolean;
  style?: StyleProp<ViewStyle>; disabled?: boolean;
}) {
  const bg = { green: C.green, red: C.red, blue: C.primary, orange: C.orange, plain: C.card }[kind];
  const fg = kind === 'plain' ? C.text : '#FFFFFF';
  const content = (
    <>
      {icon ? <Ionicons name={icon} size={big ? 40 : 26} color={fg} style={{ marginRight: 10 }} /> : null}
      <T style={[s.btnText, big && s.btnTextBig, { color: fg }]}>{label}</T>
    </>
  );
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        { borderRadius: big ? 28 : 16, opacity: disabled ? 0.4 : pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
        style,
      ]}
    >
      <View style={[s.btn, big && s.btnBig, { backgroundColor: bg }, kind === 'plain' && { borderWidth: 1.5, borderColor: C.line }]}>{content}</View>
    </Pressable>
  );
}

// 蓝色大卡片（主要资料放这里）
export function Hero({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.hero, style]}>{children}</View>;
}

// 大大的 ‹ 中间 › 切换器（换月份、换日期都用这个）
export function Switcher({ label, sub, onPrev, onNext, onPressLabel, nextDisabled }: {
  label: string; sub?: string; onPrev: () => void; onNext: () => void; onPressLabel?: () => void; nextDisabled?: boolean;
}) {
  return (
    <View style={s.switcher}>
      <Pressable onPress={onPrev} style={s.arrow} accessibilityLabel={tx('上一个', 'Previous')} hitSlop={8}>
        <View style={s.arrowIn}><Ionicons name="chevron-back" size={30} color={C.primary} /></View>
      </Pressable>
      <Pressable onPress={onPressLabel} disabled={!onPressLabel} style={{ flex: 1, alignItems: 'center' }}>
        <T style={s.switchLabel}>{label}</T>
        {sub ? <T style={s.switchSub}>{sub}</T> : null}
      </Pressable>
      <Pressable onPress={onNext} disabled={nextDisabled} style={[s.arrow, nextDisabled && { opacity: 0.25 }]} accessibilityLabel={tx('下一个', 'Next')} hitSlop={8}>
        <View style={s.arrowIn}><Ionicons name="chevron-forward" size={30} color={C.primary} /></View>
      </Pressable>
    </View>
  );
}

// 列表 / 月历 切换（记录和报告的右上角）
export function ViewToggle({ value, onChange }: { value: 'list' | 'cal'; onChange: (v: 'list' | 'cal') => void }) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: C.card, borderRadius: 12, padding: 3, borderWidth: 1, borderColor: C.line }}>
      {(['list', 'cal'] as const).map((v) => (
        <Pressable
          key={v}
          onPress={() => onChange(v)}
          accessibilityRole="tab"
          accessibilityState={{ selected: value === v }}
          style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10, backgroundColor: value === v ? C.primary : 'transparent' }}
        >
          <Ionicons name={v === 'list' ? 'list' : 'calendar'} size={20} color={value === v ? '#fff' : C.sub} />
          <T style={{ fontSize: 16, marginLeft: 4, fontWeight: '700', color: value === v ? '#fff' : C.sub }}>{v === 'list' ? tx('列表', 'List') : tx('月历', 'Calendar')}</T>
        </Pressable>
      ))}
    </View>
  );
}

export function Header({ title }: { title: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.header, { paddingTop: insets.top + 10 }]}>
      <T style={s.headerText}>{title}</T>
    </View>
  );
}

// ---------- 对话框 ----------
type DlgBtn = { text: string; onPress?: () => void; kind?: BtnKind };
type DlgState = { title: string; message?: string; buttons: DlgBtn[] } | null;
const DlgCtx = createContext<(title: string, message?: string, buttons?: DlgBtn[]) => void>(() => {});
export const useDialog = () => useContext(DlgCtx);

export function DialogProvider({ children }: { children: React.ReactNode }) {
  const [d, setD] = useState<DlgState>(null);
  const show = (title: string, message?: string, buttons?: DlgBtn[]) =>
    setD({ title, message, buttons: buttons?.length ? buttons : [{ text: tx('知道了', 'OK'), kind: 'green' }] });
  return (
    <DlgCtx.Provider value={show}>
      {children}
      {/* 要显示时才挂上去：后挂上的窗口会盖在「修改记录」等页面上面，不会被挡住 */}
      {d ? (
      <Modal visible transparent animationType="fade" onRequestClose={() => setD(null)}>
        <View style={s.dim}>
          <View style={s.dialog}>
            <T style={s.dlgTitle}>{d?.title}</T>
            {d?.message ? <T style={s.dlgMsg}>{d.message}</T> : null}
            {d?.buttons.map((b, i) => (
              <Btn
                key={i}
                label={b.text}
                kind={b.kind ?? 'plain'}
                style={{ marginTop: 12 }}
                onPress={() => { setD(null); b.onPress?.(); }}
              />
            ))}
          </View>
        </View>
      </Modal>
      ) : null}
    </DlgCtx.Provider>
  );
}

// ---------- 底部弹出的全页面 ----------
export function Sheet({ visible, title, onClose, children, footer }: {
  visible: boolean; title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={[s.sheetHead, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={onClose} style={s.closeBtn} accessibilityLabel={tx('关闭', 'Close')} hitSlop={8}>
            <Ionicons name="close" size={32} color={C.text} />
            <T style={{ fontSize: 20, marginLeft: 2 }}>{tx('关闭', 'Close')}</T>
          </Pressable>
          <T style={s.sheetTitle}>{title}</T>
          <View style={{ width: 90 }} />
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: footer ? 30 : insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
        {/* 固定在底部的按钮（例如「保存」），不用滑到最下面才找得到 */}
        {footer ? (
          <View style={{ padding: 12, paddingHorizontal: 16, paddingBottom: insets.bottom + 12, backgroundColor: C.card, borderTopWidth: 1, borderColor: C.line }}>
            {footer}
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

// ---------- 选日期 ----------
export function DatePicker({ visible, value, onClose, onPick, title = tx('选择日期', 'Pick a date') }: {
  visible: boolean; value: string; onClose: () => void; onPick: (k: string) => void; title?: string;
}) {
  const [cur, setCur] = useState(value);
  const [shown, setShown] = useState(false);
  if (visible && !shown) { setShown(true); setCur(value); }
  if (!visible && shown) setShown(false);

  const d = keyToDate(cur);
  const y = d.getFullYear();
  const m = d.getMonth();
  const first = new Date(y, m, 1).getDay();
  const daysIn = new Date(y, m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: daysIn }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const today = dayKey(Date.now());
  const moveMonth = (n: number) => {
    const nd = new Date(y, m + n, 1);
    const last = new Date(nd.getFullYear(), nd.getMonth() + 1, 0).getDate();
    nd.setDate(Math.min(d.getDate(), last));
    setCur(dayKey(nd));
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.dim}>
        <View style={[s.dialog, { paddingHorizontal: 14 }]}>
          <T style={s.dlgTitle}>{title}</T>
          <Switcher label={monthLabel(y, m)} onPrev={() => moveMonth(-1)} onNext={() => moveMonth(1)} />
          <View style={s.calRow}>
            {(tx('日一二三四五六', 'SMTWTFS')).split('').map((w, i) => (
              <T key={i} style={[s.calHead, (i === 0 || i === 6) && { color: C.red }]}>{w}</T>
            ))}
          </View>
          {Array.from({ length: cells.length / 7 }, (_, r) => (
            <View key={r} style={s.calRow}>
              {cells.slice(r * 7, r * 7 + 7).map((n, i) => {
                if (n === null) return <View key={i} style={s.calCell} />;
                const k = dayKey(new Date(y, m, n));
                const sel = k === cur;
                return (
                  <Pressable key={i} onPress={() => setCur(k)} style={[s.calCell, sel && { backgroundColor: C.primary, borderRadius: 10 }]}>
                    <T style={[s.calNum, k === today && !sel && { color: C.primary, fontWeight: '800' }, sel && { color: '#fff', fontWeight: '800' }]}>{n}</T>
                  </Pressable>
                );
              })}
            </View>
          ))}
          <T style={{ textAlign: 'center', fontSize: 20, marginVertical: 8, color: C.sub }}>
            {tx('已选：', 'Selected: ')}{fmtDate(cur, true)} {weekdayName(cur)}
          </T>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn label={tx('取消', 'Cancel')} onPress={onClose} style={{ flex: 1 }} />
            <Btn label={tx('确定', 'OK')} kind="blue" onPress={() => { onPick(cur); onClose(); }} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ---------- 一次选好几天（补登记录用）----------
// 点一下选，再点一下取消。已经有记录的日子下面有小点，未来的日子不能选。
export function MultiDatePicker({ visible, value, marked, onClose, onPick }: {
  visible: boolean; value: string[]; marked?: Set<string>; onClose: () => void; onPick: (ks: string[]) => void;
}) {
  const [sel, setSel] = useState<string[]>(value);
  const [view, setView] = useState(value[0] ?? dayKey(Date.now()));
  const [shown, setShown] = useState(false);
  if (visible && !shown) { setShown(true); setSel(value); setView(value[value.length - 1] ?? dayKey(Date.now())); }
  if (!visible && shown) setShown(false);

  const d = keyToDate(view);
  const y = d.getFullYear();
  const m = d.getMonth();
  const first = new Date(y, m, 1).getDay();
  const daysIn = new Date(y, m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: daysIn }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const today = dayKey(Date.now());
  const toggle = (k: string) => setSel((o) => (o.includes(k) ? o.filter((x) => x !== k) : [...o, k].sort()));
  const moveMonth = (n: number) => setView(dayKey(new Date(y, m + n, 1)));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.dim}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
          <View style={[s.dialog, { paddingHorizontal: 14 }]}>
            <T style={s.dlgTitle}>{tx('选日期（可以选很多天）', 'Pick dates (you can pick many)')}</T>
            <T style={{ textAlign: 'center', fontSize: 17, color: C.sub, marginBottom: 8 }}>
              {tx('点一下选，再点一下取消', 'Tap to pick, tap again to remove')}
            </T>
            <Switcher label={monthLabel(y, m)} onPrev={() => moveMonth(-1)} onNext={() => moveMonth(1)} />
            <View style={s.calRow}>
              {(tx('日一二三四五六', 'SMTWTFS')).split('').map((w, i) => (
                <T key={i} style={[s.calHead, (i === 0 || i === 6) && { color: C.red }]}>{w}</T>
              ))}
            </View>
            {Array.from({ length: cells.length / 7 }, (_, r) => (
              <View key={r} style={s.calRow}>
                {cells.slice(r * 7, r * 7 + 7).map((n, i) => {
                  if (n === null) return <View key={i} style={s.calCell} />;
                  const k = dayKey(new Date(y, m, n));
                  const on = sel.includes(k);
                  const future = k > today;
                  const has = marked?.has(k);
                  return (
                    <Pressable
                      key={i}
                      disabled={future}
                      onPress={() => toggle(k)}
                      accessibilityState={{ selected: on, disabled: future }}
                      style={[s.calCell, on && { backgroundColor: C.primary, borderRadius: 10 }]}
                    >
                      <T style={[s.calNum, future && { color: C.line }, k === today && !on && { color: C.primary, fontWeight: '800' }, on && { color: '#fff', fontWeight: '800' }]}>{n}</T>
                      {has ? <View style={{ position: 'absolute', bottom: 4, width: 6, height: 6, borderRadius: 3, backgroundColor: on ? '#fff' : C.orange }} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            ))}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 6 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.orange, marginRight: 6 }} />
              <T style={{ fontSize: 16, color: C.sub }}>{tx('已经有记录的日子', 'Days that already have a record')}</T>
            </View>
            <T style={{ textAlign: 'center', fontSize: 20, marginVertical: 8, fontWeight: '700' }}>
              {tx(`已选 ${sel.length} 天`, `${sel.length} ${sel.length === 1 ? 'day' : 'days'} picked`)}
            </T>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Btn label={tx('取消', 'Cancel')} onPress={onClose} style={{ flex: 1 }} />
              <Btn label={tx('确定', 'OK')} kind="blue" disabled={sel.length === 0} onPress={() => { onPick(sel); onClose(); }} style={{ flex: 1 }} />
            </View>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

// 日期按钮：‹ 12月23日 星期三 ›，中间按下去可以开日历
export function DateField({ value, onChange, title }: { value: string; onChange: (k: string) => void; title?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Switcher
        label={fmtDate(value, true)}
        sub={`${weekdayName(value)}  · ${tx('点这里选日期', 'tap to pick a date')}`}
        onPrev={() => onChange(addDays(value, -1))}
        onNext={() => onChange(addDays(value, 1))}
        onPressLabel={() => setOpen(true)}
      />
      <DatePicker visible={open} value={value} title={title} onClose={() => setOpen(false)} onPick={onChange} />
    </>
  );
}

// ---------- 调时间：点一下打开圆形时钟 ----------
export const minutesText = (m: number) => ampm(Math.floor(m / 60), m % 60);

const DIAL = 280;
function Dial({ items, selected, onPick }: { items: { label: string; value: number }[]; selected: number; onPick: (v: number) => void }) {
  const R = DIAL / 2;
  const r = R - 34;
  const idx = items.findIndex((i) => i.value === selected);
  const angle = idx >= 0 ? idx * 30 : null;
  return (
    <View style={{ width: DIAL, height: DIAL, borderRadius: R, backgroundColor: C.bg, alignSelf: 'center', marginVertical: 10 }}>
      {angle !== null ? (
        <View pointerEvents="none" style={{ position: 'absolute', width: DIAL, height: DIAL, transform: [{ rotate: `${angle}deg` }] }}>
          <View style={{ position: 'absolute', left: R - 2, top: R - r, width: 4, height: r, backgroundColor: C.primary, borderRadius: 2 }} />
        </View>
      ) : null}
      <View pointerEvents="none" style={{ position: 'absolute', left: R - 7, top: R - 7, width: 14, height: 14, borderRadius: 7, backgroundColor: C.primary }} />
      {items.map((it, i) => {
        const t = (i * 30 * Math.PI) / 180;
        const x = R + r * Math.sin(t);
        const y = R - r * Math.cos(t);
        const on = it.value === selected;
        return (
          <Pressable
            key={it.value}
            onPress={() => onPick(it.value)}
            accessibilityLabel={it.label}
            style={{ position: 'absolute', left: x - 28, top: y - 28, width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.primary : 'transparent' }}
          >
            <T style={{ fontSize: 24, fontWeight: on ? '800' : '600', color: on ? '#fff' : C.text }}>{it.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function TimeDialog({ visible, title, minutes, onClose, onPick }: {
  visible: boolean; title: string; minutes: number; onClose: () => void; onPick: (m: number) => void;
}) {
  const [m, setM] = useState(minutes);
  const [mode, setMode] = useState<'hour' | 'minute'>('hour');
  const [shown, setShown] = useState(false);
  if (visible && !shown) { setShown(true); setM(minutes); setMode('hour'); }
  if (!visible && shown) setShown(false);

  const h = Math.floor(m / 60);
  const mm = m % 60;
  const pm = h >= 12;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const setPm = (v: boolean) => { if (v !== pm) setM((m + (v ? 720 : -720) + 1440) % 1440); };
  const hours = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => ({ label: String(n), value: n }));
  const mins = Array.from({ length: 12 }, (_, i) => ({ label: String(i * 5).padStart(2, '0'), value: i * 5 }));
  const fine = (d: number) => setM((m + d + 1440) % 1440);

  const Seg = ({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) => (
    <Pressable onPress={onPress} style={[s.yn, on && { backgroundColor: C.primary, borderColor: C.primary }]}>
      <T style={[s.ynText, on && { color: '#fff', fontWeight: '800' }]}>{label}</T>
    </Pressable>
  );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.dim}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
          <View style={[s.dialog, { paddingHorizontal: 16 }]}>
            <T style={s.dlgTitle}>{title}</T>
            <View style={s.yesno}>
              <Seg on={!pm} label="AM" onPress={() => setPm(false)} />
              <Seg on={pm} label="PM" onPress={() => setPm(true)} />
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 12 }}>
              <Pressable onPress={() => setMode('hour')} style={[s.timePart, mode === 'hour' && s.timePartOn]}>
                <T style={[s.timePartText, mode === 'hour' && { color: C.primary }]}>{h12}</T>
              </Pressable>
              <T style={{ fontSize: 44, fontWeight: '800', marginHorizontal: 4 }}>:</T>
              <Pressable onPress={() => setMode('minute')} style={[s.timePart, mode === 'minute' && s.timePartOn]}>
                <T style={[s.timePartText, mode === 'minute' && { color: C.primary }]}>{String(mm).padStart(2, '0')}</T>
              </Pressable>
            </View>
            <T style={{ textAlign: 'center', fontSize: 19, color: C.sub, marginTop: 4 }}>
              {minutesText(m)} · {mode === 'hour' ? tx('请选几点', 'pick the hour') : tx('请选几分', 'pick the minute')}
            </T>
            {mode === 'hour' ? (
              <Dial items={hours} selected={h12} onPick={(n) => { setM(((n % 12) + (pm ? 12 : 0)) * 60 + mm); setMode('minute'); }} />
            ) : (
              <Dial items={mins} selected={mm % 5 === 0 ? mm : -1} onPick={(n) => setM(h * 60 + n)} />
            )}
            {mode === 'minute' ? (
              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 4 }}>
                <Btn label={tx('少1分钟', '− 1 min')} onPress={() => fine(-1)} style={{ flex: 1, minHeight: 52 }} />
                <Btn label={tx('多1分钟', '+ 1 min')} onPress={() => fine(1)} style={{ flex: 1, minHeight: 52 }} />
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
              <Btn label={tx('取消', 'Cancel')} onPress={onClose} style={{ flex: 1 }} />
              <Btn label={tx('确定', 'OK')} kind="blue" onPress={() => { onPick(m); onClose(); }} style={{ flex: 1 }} />
            </View>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

// 时间按钮：显示大大的时间，按下去打开圆形时钟
export function TimeField({ minutes, onChange, title = tx('选择时间', 'Pick a time') }: { minutes: number; onChange: (m: number) => void; title?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityLabel={`${title}: ${minutesText(minutes)}`}
        style={({ pressed }) => [s.timeBox, pressed && { opacity: 0.7 }]}
      >
        <Ionicons name="time-outline" size={34} color={C.primary} style={{ marginRight: 10 }} />
        <T style={s.timeBig}>{minutesText(minutes)}</T>
      </Pressable>
      <T style={[s.hint, { textAlign: 'center' }]}>{tx('点上面的时间就可以改', 'Tap the time to change it')}</T>
      <TimeDialog visible={open} title={title} minutes={minutes} onClose={() => setOpen(false)} onPick={onChange} />
    </>
  );
}

// 是 / 否 的大开关
export function YesNo({ value, onChange, yes = tx('是', 'Yes'), no = tx('不是', 'No') }: {
  value: boolean; onChange: (v: boolean) => void; yes?: string; no?: string;
}) {
  return (
    <View style={s.yesno}>
      {[true, false].map((v) => (
        <Pressable
          key={String(v)}
          onPress={() => onChange(v)}
          style={[s.yn, value === v && { backgroundColor: v ? C.orange : C.green }]}
          accessibilityRole="radio"
          accessibilityState={{ selected: value === v }}
        >
          <T style={[s.ynText, value === v && { color: '#fff', fontWeight: '800' }]}>{v ? yes : no}</T>
        </Pressable>
      ))}
    </View>
  );
}

export const s = StyleSheet.create({
  t: { fontSize: 20, color: C.text },
  card: { backgroundColor: C.card, borderRadius: 22, padding: 18, marginBottom: 14, ...shadowSm },
  btn: { minHeight: 62, borderRadius: 16, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', overflow: 'hidden' },
  btnBig: { minHeight: 104, borderRadius: 24 },
  btnText: { fontSize: 22, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
  btnTextBig: { fontSize: 36, fontWeight: '800', letterSpacing: 4 },
  switcher: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 20, paddingVertical: 10, paddingHorizontal: 4, marginBottom: 14, ...shadowSm },
  arrowIn: { width: 50, height: 50, borderRadius: 25, backgroundColor: C.blueSoft, alignItems: 'center', justifyContent: 'center' },
  hero: { borderRadius: 22, padding: 22, marginBottom: 14, backgroundColor: C.primary },
  arrow: { width: 64, height: 56, alignItems: 'center', justifyContent: 'center' },
  switchLabel: { fontSize: 24, fontWeight: '800' },
  switchSub: { fontSize: 16, color: C.sub, marginTop: 2 },
  header: { paddingHorizontal: 20, paddingBottom: 12, backgroundColor: C.bg },
  headerText: { fontSize: 30, fontWeight: '800' },
  dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 18 },
  dialog: { backgroundColor: C.card, borderRadius: 22, padding: 22 },
  dlgTitle: { fontSize: 26, fontWeight: '800', marginBottom: 8, textAlign: 'center' },
  dlgMsg: { fontSize: 21, lineHeight: 31, color: C.sub, marginBottom: 6 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, paddingBottom: 10, borderBottomWidth: 1, borderColor: C.line, backgroundColor: C.card },
  closeBtn: { flexDirection: 'row', alignItems: 'center', width: 90, height: 52 },
  sheetTitle: { fontSize: 24, fontWeight: '800' },
  calRow: { flexDirection: 'row' },
  calHead: { flex: 1, textAlign: 'center', fontSize: 18, color: C.sub, paddingVertical: 6 },
  calCell: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center' },
  calNum: { fontSize: 21 },
  timeBig: { fontSize: 38, fontWeight: '800' },
  timeBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: C.primary, backgroundColor: C.blueSoft, borderRadius: 18, paddingVertical: 14 },
  timePart: { paddingHorizontal: 14, paddingVertical: 2, borderRadius: 14, backgroundColor: C.bg },
  timePartOn: { backgroundColor: C.blueSoft },
  timePartText: { fontSize: 48, fontWeight: '800' },
  yesno: { flexDirection: 'row', gap: 10 },
  yn: { flex: 1, minHeight: 58, borderRadius: 14, borderWidth: 1.5, borderColor: C.line, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card },
  ynText: { fontSize: 22, color: C.text },
  label: { fontSize: 21, fontWeight: '700', marginBottom: 8 },
  hint: { fontSize: 17, color: C.sub, marginTop: 6, lineHeight: 24 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderColor: C.line },
});
