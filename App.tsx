// 薪水计算机 — 给长辈用的打卡算薪水 app
import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StoreProvider, useStore } from './src/store';
import { C, DialogProvider, T, useDialog } from './src/ui';
import { ClockScreen } from './src/screens/ClockScreen';
import { RecordsScreen } from './src/screens/RecordsScreen';
import { ReportScreen } from './src/screens/ReportScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { tx } from './src/i18n';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { APP_VERSION } from './src/release';
import { WhatsNew } from './src/WhatsNew';
import { hasPay } from './src/data';

type Tab = 'clock' | 'records' | 'report' | 'settings';
const TABS: { key: Tab; label: () => string; icon: any; iconOn: any }[] = [
  { key: 'clock', label: () => tx('打卡', 'Clock'), icon: 'finger-print-outline', iconOn: 'finger-print' },
  { key: 'records', label: () => tx('记录', 'Records'), icon: 'calendar-outline', iconOn: 'calendar' },
  { key: 'report', label: () => tx('报告', 'Report'), icon: 'stats-chart-outline', iconOn: 'stats-chart' },
  { key: 'settings', label: () => tx('设置', 'Settings'), icon: 'settings-outline', iconOn: 'settings' },
];

function Main({ tab, setTabRaw }: { tab: Tab; setTabRaw: (t: Tab) => void }) {
  const dialog = useDialog();
  const settingsDirty = useRef(false);
  // 设置改了还没保存就要离开：先问一下
  const setTab = (t: Tab) => {
    if (t === tab) return;
    if (tab === 'settings' && settingsDirty.current) {
      dialog(tx('设置还没保存', 'Settings not saved'), tx('你改了设置，但是还没按「保存设置」。', 'You changed the settings but have not tapped "Save settings" yet.'), [
        { text: tx('回去保存', 'Go back and save'), kind: 'blue' },
        { text: tx('不保存，离开', 'Leave without saving'), onPress: () => { settingsDirty.current = false; setTabRaw(t); } },
      ]);
      return;
    }
    setTabRaw(t);
  };
  const insets = useSafeAreaInsets();
  const { data } = useStore();
  // 导入备份后设置页要重新读取；换语言 / 字体大小不用（不然页面会跳）
  const { lang: _l, fontScale: _f, ...formSettings } = data.settings;
  const formKey = JSON.stringify(formSettings);

  // 按手机的「返回」键：不在打卡页就先回到打卡页
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (tab !== 'clock') { setTab('clock'); return true; }
      return false;
    });
    return () => sub.remove();
  }, [tab]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flex: 1 }}>
        {tab === 'clock' && <ClockScreen goSettings={() => setTab('settings')} />}
        {tab === 'records' && <RecordsScreen />}
        {tab === 'report' && <ReportScreen />}
        {/* key：导入备份后，设置页面重新读取新的设置 */}
        {tab === 'settings' && <SettingsScreen key={formKey} onDirty={(v) => { settingsDirty.current = v; }} />}
      </View>
      <View style={{ flexDirection: 'row', backgroundColor: C.card, borderTopWidth: 1, borderColor: C.line, paddingBottom: insets.bottom }}>
        {TABS.map((t) => {
          const on = t.key === tab;
          return (
            <Pressable
              key={t.key}
              onPress={() => setTab(t.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={t.label()}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 10, minHeight: 78 }}
            >
              <View style={{ paddingHorizontal: 18, paddingVertical: 4, borderRadius: 16, backgroundColor: on ? C.blueSoft : 'transparent' }}>
                <Ionicons name={on ? t.iconOn : t.icon} size={32} color={on ? C.primary : C.sub} />
              </View>
              <T style={{ fontSize: 19, marginTop: 2, color: on ? C.primary : C.sub, fontWeight: on ? '800' : '500' }}>{t.label()}</T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// 换语言 / 字体大小时整个画面重画（不重新挂载），停在原地不会跳
function LangRoot() {
  const { data } = useStore();
  // 现在在哪一页放在这里，换语言重新挂载后还留在同一页
  const [tab, setTab] = useState<Tab>('clock');
  // 更新到新版本后第一次打开：自动显示「有什么新功能」。刚装好的新用户不用看
  const [showNew, setShowNew] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem('seenVersion').then((v) => {
      const fresh = v === null && data.entries.length === 0 && !hasPay(data.settings);
      if (v !== APP_VERSION && !fresh) setShowNew(true);
      else if (v !== APP_VERSION) AsyncStorage.setItem('seenVersion', APP_VERSION).catch(() => {});
    }).catch(() => {});
  }, []);
  const closeNew = () => { setShowNew(false); AsyncStorage.setItem('seenVersion', APP_VERSION).catch(() => {}); };
  return (
    <DialogProvider>
      <Main tab={tab} setTabRaw={setTab} />
      <WhatsNew visible={showNew} onClose={closeNew} />
    </DialogProvider>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <StoreProvider>
        <LangRoot />
      </StoreProvider>
    </SafeAreaProvider>
  );
}
