// 「有什么新功能」：更新后第一次打开会自己跳出来，设置页最下面也可以打开
import React from 'react';
import { View } from 'react-native';
import { RELEASES } from './release';
import { tx } from './i18n';
import { fmtDate } from './data';
import { Btn, Card, Sheet, T, C } from './ui';

export function WhatsNew({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Sheet
      visible={visible}
      title={tx('有什么新功能', "What's new")}
      onClose={onClose}
      footer={<Btn label={tx('知道了', 'Got it')} kind="blue" onPress={onClose} />}
    >
      {RELEASES.map((r, i) => (
        <Card key={r.version} style={i === 0 ? { borderWidth: 2, borderColor: C.primary } : undefined}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
            <T style={{ fontSize: 22, fontWeight: '800' }}>{tx(`版本 ${r.version}`, `Version ${r.version}`)}</T>
            <T style={{ fontSize: 17, color: C.sub }}>{fmtDate(r.date, true)}</T>
          </View>
          {r.notes().map((n, j) => (
            <View key={j} style={{ flexDirection: 'row', marginTop: 8 }}>
              <T style={{ fontSize: 19, color: C.primary, marginRight: 8 }}>•</T>
              <T style={{ fontSize: 19, flex: 1, lineHeight: 28 }}>{n}</T>
            </View>
          ))}
        </Card>
      ))}
    </Sheet>
  );
}
