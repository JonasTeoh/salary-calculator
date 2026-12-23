// 语言：中文 / English。tx('中文', 'English') 按目前的语言回传其中一个。
// 目前的语言由 StoreProvider 按设置更新；换语言时整个画面会重新挂载。
export type Lang = 'en' | 'zh';

let current: Lang = 'en';
export const setLang = (l: Lang) => { current = l; };
export const getLang = () => current;
export const tx = (zh: string, en: string) => (current === 'zh' ? zh : en);

// 字体大小：0.8 = 特小，0.9 = 小，1 = 标准，1.15 = 大，1.3 = 特大。所有字都乘上这个数
export const FONT_SCALES = [0.6, 0.73, 0.88, 1.07, 1.3] as const; // 特小 / 小 / 标准 / 大 / 特大
let scale = 1;
export const setFontScale = (k: number) => { scale = k; };
export const fontScale = () => scale;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthLabel = (y: number, m: number) => tx(`${y}年${m + 1}月`, `${MONTHS[m]} ${y}`);
export const monthShort = (m: number) => MONTHS_SHORT[m];
