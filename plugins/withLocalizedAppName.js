// 手机桌面上的 app 名字跟着手机系统的语言：
//   中文手机 → 薪水计算机（res/values-zh/strings.xml）
//   其他语言 → app.json 的 "name"（Salary Calculator）
const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

module.exports = function withLocalizedAppName(config, names = {}) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const res = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res');
      for (const [locale, name] of Object.entries(names)) {
        const dir = path.join(res, `values-${locale}`);
        fs.mkdirSync(dir, { recursive: true });
        const xml = `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n  <string name="app_name">${name}</string>\n</resources>\n`;
        fs.writeFileSync(path.join(dir, 'strings.xml'), xml, 'utf8');
      }
      return cfg;
    },
  ]);
};
