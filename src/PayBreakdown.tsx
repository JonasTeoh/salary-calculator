// 薪水怎么算出来的：正常 / 加班 / 假日 各自 时间 × 时薪 = 多少钱
import React from 'react';
import { View } from 'react-native';
import { EntryPay, fmtDuration, fmtMoney } from './data';
import { T, C } from './ui';
import { tx } from './i18n';

export function sumPays(list: (EntryPay | undefined)[]): EntryPay {
  const t: EntryPay = { workMin: 0, normalMin: 0, otMin: 0, holMin: 0, normalPay: 0, otPay: 0, holPay: 0, spMin: 0, spPay: 0, leaveMin: 0, leavePay: 0, freeOtMin: 0, pay: 0 };
  for (const p of list) {
    if (!p) continue;
    t.workMin += p.workMin; t.normalMin += p.normalMin; t.otMin += p.otMin; t.holMin += p.holMin;
    t.normalPay += p.normalPay; t.otPay += p.otPay; t.holPay += p.holPay; t.spMin += p.spMin; t.spPay += p.spPay; t.leaveMin += p.leaveMin; t.leavePay += p.leavePay; t.freeOtMin += p.freeOtMin; t.pay += p.pay;
  }
  return t;
}

function Line({ label, min, pay, cur, color }: { label: string; min: number; pay: number; cur: string; color?: string }) {
  // 时薪用 钱 ÷ 时间 算回来，就算几笔记录的时薪不同也对得上
  const rate = min > 0 ? pay / (min / 60) : 0;
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: 5 }}>
      <T style={{ fontSize: 18, color: C.sub, flex: 1, paddingRight: 8 }}>
        <T style={{ fontSize: 18, fontWeight: '800', color: color ?? C.text }}>{label}</T>  {fmtDuration(min)} × {fmtMoney(rate, cur)}
      </T>
      <T style={{ fontSize: 18, fontWeight: '700' }}>{fmtMoney(pay, cur)}</T>
    </View>
  );
}

export function PayBreakdown({ p, grossMin, cur, totalLabel = tx('合计', 'Total'), mult }: { p: EntryPay; grossMin: number; cur: string; totalLabel?: string; mult?: number }) {
  const breakMin = Math.round(grossMin - p.workMin);
  return (
    <View>
      <T style={{ fontSize: 18, fontWeight: '700', color: C.sub, marginBottom: 2 }}>{tx('薪水怎么算', 'How the pay is worked out')}</T>
      {breakMin >= 1 ? (
        <T style={{ fontSize: 17, color: C.sub, paddingVertical: 4 }}>
          {tx(`上班 ${fmtDuration(grossMin)}，扣休息 ${fmtDuration(breakMin)}，算钱的时间 ${fmtDuration(p.workMin)}`, `At work ${fmtDuration(grossMin)}, minus ${fmtDuration(breakMin)} break = ${fmtDuration(p.workMin)} paid`)}
        </T>
      ) : null}
      {p.normalMin > 0 || (p.otMin === 0 && p.holMin === 0 && p.spMin === 0 && p.leaveMin === 0) ? <Line label={tx('正常', 'Normal')} min={p.normalMin} pay={p.normalPay} cur={cur} /> : null}
      {p.otMin - p.freeOtMin > 0 ? <Line label={tx('加班', 'Overtime')} min={p.otMin - p.freeOtMin} pay={p.otPay} cur={cur} color={C.orange} /> : null}
      {p.freeOtMin > 0 ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 }}>
          <T style={{ fontSize: 18, color: C.sub, flex: 1, paddingRight: 8 }}>
            <T style={{ fontSize: 18, fontWeight: '800', color: C.sub }}>{tx('自愿加班', 'Voluntary OT')}</T>  {fmtDuration(p.freeOtMin)} {tx('（没有加班费）', '(unpaid)')}
          </T>
          <T style={{ fontSize: 18, fontWeight: '700', color: C.sub }}>{fmtMoney(0, cur)}</T>
        </View>
      ) : null}
      {p.holMin > 0 ? <Line label={tx('假日', 'Holiday')} min={p.holMin} pay={p.holPay} cur={cur} color={C.orange} /> : null}
      {p.spMin > 0 ? <Line label={mult ? tx(`特别 ${mult}倍`, `Special ${mult}×`) : tx('特别日子', 'Special days')} min={p.spMin} pay={p.spPay} cur={cur} color={C.purple} /> : null}
      {p.leaveMin > 0 ? <Line label={tx('有薪假期', 'Paid leave')} min={p.leaveMin} pay={p.leavePay} cur={cur} color={C.teal} /> : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderColor: C.line, marginTop: 6, paddingTop: 8 }}>
        <T style={{ fontSize: 21, fontWeight: '700' }}>{totalLabel}</T>
        <T style={{ fontSize: 25, fontWeight: '800', color: C.green }}>{fmtMoney(p.pay, cur)}</T>
      </View>
    </View>
  );
}
