// 版本号和「有什么新功能」。出新版时：改 APP_VERSION（也改 app.json 的 version 和 versionCode），
// 再在 RELEASES 最前面加一条。
import { tx } from './i18n';

export const APP_VERSION = '1.0.1';

export type Release = { version: string; date: string; notes: () => string[] };

export const RELEASES: Release[] = [
  {
    version: '1.0.1',
    date: '2026-12-24',
    notes: () => [
      tx('可以选「月薪」：选好做工天，每个月会自动算出每天和每小时的薪水。在做工天以外上班，全部算加班。', 'Monthly salary: pick your work days and the daily and hourly pay are worked out for each month. Work outside your work days counts as overtime.'),
      tx('特别日子：补登或修改记录时，可以设定这一笔是时薪的几倍。', 'Special days: when adding or editing a record, set it to a custom multiple of the hourly pay.'),
      tx('有薪假期：选好时间，照正常时薪算钱。', 'Paid leave: pick the times and they are paid at the normal hourly rate.'),
      tx('自愿加班：记录里把「有加班费」的勾拿掉，加班时间照样记，但不算钱。', 'Voluntary overtime: untick "Overtime is paid" on a record; the time is kept but not paid.'),
      tx('记录和报告可以换成月历看每天赚多少。', 'Records and reports can be shown as a calendar with each day’s pay.'),
      tx('补登记录可以一次选很多天。', 'Add one record to many days at once.'),
      tx('设置里可以填正常上班、下班时间，补登时会先填好。', 'Set your usual start and end times; new records start with them.'),
      tx('字体大小有五级，换的时候画面不会跳。', 'Five text sizes, and changing size no longer makes the screen jump.'),
      tx('手机桌面上的名字跟着手机的语言。', 'The home-screen name follows your phone’s language.'),
    ],
  },
  {
    version: '1.0.0',
    date: '2026-12-23',
    notes: () => [
      tx('第一版：打卡、记录、报告、备份。', 'First version: clock in, records, reports and backup.'),
    ],
  },
];
