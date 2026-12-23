// 一天的卡片：日期 + 当天薪水，下面每次上下班一行。「记录」和「报告」都用这个，样子一样。
import React from 'react';
import { Pressable, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Entry, EntryPay, dayKey, fmtDate, fmtDuration, fmtMoney, fmtTime, isHol, weekdayName } from './data';
import { tx } from './i18n';
import { Card, T, C } from './ui';

export function DayCard({ day, list, pays, cur, onEdit }: {
  day: string; list: Entry[]; pays: Map<string, EntryPay>; cur: string; onEdit?: (e: Entry) => void;
}) {
  const sorted = [...list].sort((a, b) => a.start - b.start);
  const dayPay = sorted.reduce((t, e) => t + (pays.get(e.id)?.pay ?? 0), 0);
  return (
    <Card style={{ paddingVertical: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <T style={{ fontSize: 22, fontWeight: '800', flexShrink: 1 }}>
          {fmtDate(day)} {weekdayName(day)}
          {sorted.some(isHol) ? <T style={{ color: C.orange, fontSize: 19, fontWeight: '700' }}>{tx('  假日', '  Holiday')}</T> : null}
        </T>
        <T numberOfLines={1} style={{ fontSize: 22, fontWeight: '800', color: C.green, flexShrink: 0, marginLeft: 8 }}>{fmtMoney(dayPay, cur)}</T>
      </View>
      {sorted.map((e) => {
        const p = pays.get(e.id);
        const body = (
          <View style={{ flex: 1 }}>
            <T style={{ fontSize: 20 }}>
              {fmtTime(e.start)} – {e.end ? fmtTime(e.end) + (dayKey(e.end) !== day ? tx('(第二天)', ' (next day)') : '') : tx('上班中', 'at work')}
            </T>
            {e.leave || e.mult ? (
              <View style={{ alignSelf: 'flex-start', marginTop: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, backgroundColor: e.leave ? C.tealSoft : C.purpleSoft }}>
                <T style={{ fontSize: 16, fontWeight: '800', color: e.leave ? C.teal : C.purple }}>
                  {e.leave ? tx('有薪假期', 'Paid leave') : tx(`特别 ${e.mult}倍`, `Special ${e.mult}×`)}
                </T>
              </View>
            ) : null}
            {p ? (
              <T style={{ fontSize: 17, color: C.sub, marginTop: 2 }}>
                {fmtDuration(p.workMin)}{p.otMin > 0 ? (e.noOt ? tx(`（自愿加班 ${fmtDuration(p.otMin)}，没有加班费）`, ` (voluntary overtime ${fmtDuration(p.otMin)}, unpaid)`) : tx(`（加班 ${fmtDuration(p.otMin)}）`, ` (overtime ${fmtDuration(p.otMin)})`)) : ''}
              </T>
            ) : null}
          </View>
        );
        const rowStyle = { flexDirection: 'row' as const, alignItems: 'center' as const, paddingVertical: 10, borderTopWidth: 1, borderColor: C.line };
        return onEdit ? (
          <Pressable key={e.id} onPress={() => onEdit(e)} style={({ pressed }) => [rowStyle, pressed && { opacity: 0.6 }]}>
            {body}
            <T style={{ fontSize: 17, color: C.blue, marginRight: 2 }}>{tx('修改', 'Edit')}</T>
            <Ionicons name="chevron-forward" size={22} color={C.blue} />
          </Pressable>
        ) : (
          <View key={e.id} style={rowStyle}>{body}</View>
        );
      })}
    </Card>
  );
}
