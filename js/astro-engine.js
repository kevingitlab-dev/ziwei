import * as iztroPkg from 'iztro';

/**
 * astro-engine.js
 * Precision Zi Wei Dou Shu astrolabe engine wrapping `iztro` ('zh-TW').
 * Strictly delegates all lunar conversion, leap-month resolution, and star placement to iztro.
 */

export const CANONICAL_PALACES = [
  '命宮', '兄弟', '夫妻', '子女', '財帛', '疾厄',
  '遷移', '僕役', '官祿', '田宅', '福德', '父母',
];

export const BRANCH_ORDER = ['寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑'];

export const MUTAGEN_TYPES = ['祿', '權', '科', '忌'];

export const SIX_AUSPICIOUS = new Set(['左輔', '右弼', '文昌', '文曲', '天魁', '天鉞']);
export const SIX_MALEFIC = new Set(['擎羊', '陀羅', '火星', '鈴星', '地空', '地劫']);

const PALACE_ALIAS_MAP = {
  '命': '命宮',
  '命宮': '命宮',
  '兄弟': '兄弟',
  '兄弟宮': '兄弟',
  '夫妻': '夫妻',
  '夫妻宮': '夫妻',
  '子女': '子女',
  '子女宮': '子女',
  '財帛': '財帛',
  '財帛宮': '財帛',
  '疾厄': '疾厄',
  '疾厄宮': '疾厄',
  '遷移': '遷移',
  '遷移宮': '遷移',
  '僕役': '僕役',
  '僕役宮': '僕役',
  '交友': '僕役',
  '交友宮': '僕役',
  '奴僕': '僕役',
  '奴僕宮': '僕役',
  '官祿': '官祿',
  '官祿宮': '官祿',
  '事業': '官祿',
  '事業宮': '官祿',
  '田宅': '田宅',
  '田宅宮': '田宅',
  '福德': '福德',
  '福德宮': '福德',
  '父母': '父母',
  '父母宮': '父母',
};

const PALACE_SHORT_MAP = {
  '命宮': '命',
  '兄弟': '兄',
  '夫妻': '夫',
  '子女': '子',
  '財帛': '財',
  '疾厄': '疾',
  '遷移': '遷',
  '僕役': '僕',
  '官祿': '官',
  '田宅': '田',
  '福德': '福',
  '父母': '父',
};

/**
 * Normalize palace names to the exact 12 canonical keys used by iztro zh-TW.
 * @param {string} rawName
 * @returns {string}
 */
export function toCanonicalPalace(rawName) {
  const cleaned = String(rawName || '').trim();
  return PALACE_ALIAS_MAP[cleaned] || cleaned.replace(/宮$/, '') || '命宮';
}

/**
 * Format display title ensuring every palace ends with 宮 consistently.
 * @param {string} name
 * @returns {string}
 */
export function formatPalaceTitle(name) {
  const canonical = toCanonicalPalace(name);
  return canonical.endsWith('宮') ? canonical : `${canonical}宮`;
}

/**
 * Format short role label for chart overlay pills (e.g. 大命, 流官, 月財).
 * @param {string} prefix
 * @param {string} palaceName
 * @returns {string}
 */
export function toShortRoleName(prefix, palaceName) {
  const canonical = toCanonicalPalace(palaceName);
  return `${prefix}${PALACE_SHORT_MAP[canonical] || canonical.charAt(0)}`;
}

/**
 * Complete 13 Chinese double-hours separating early Rat (0) and late Rat (12).
 */
export const CHINESE_HOURS = [
  { index: 0, branch: '子', label: '早子時', range: '00:00–00:59', note: '當日干支' },
  { index: 1, branch: '丑', label: '丑時', range: '01:00–02:59', note: '' },
  { index: 2, branch: '寅', label: '寅時', range: '03:00–04:59', note: '' },
  { index: 3, branch: '卯', label: '卯時', range: '05:00–06:59', note: '' },
  { index: 4, branch: '辰', label: '辰時', range: '07:00–08:59', note: '' },
  { index: 5, branch: '巳', label: '巳時', range: '09:00–10:59', note: '' },
  { index: 6, branch: '午', label: '午時', range: '11:00–12:59', note: '' },
  { index: 7, branch: '未', label: '未時', range: '13:00–14:59', note: '' },
  { index: 8, branch: '申', label: '申時', range: '15:00–16:59', note: '' },
  { index: 9, branch: '酉', label: '酉時', range: '17:00–18:59', note: '' },
  { index: 10, branch: '戌', label: '戌時', range: '19:00–20:59', note: '' },
  { index: 11, branch: '亥', label: '亥時', range: '21:00–22:59', note: '' },
  { index: 12, branch: '子', label: '晚子時', range: '23:00–23:59', note: '夜子換日' },
];

/**
 * Major cities across Taiwan and Asia for True Solar Time calibration.
 */
export const CITY_PRESETS = [
  { id: 'taipei', name: '台北', group: '台灣主要縣市', longitude: 121.56, utcOffset: 8 },
  { id: 'new_taipei', name: '新北', group: '台灣主要縣市', longitude: 121.47, utcOffset: 8 },
  { id: 'keelung', name: '基隆', group: '台灣主要縣市', longitude: 121.74, utcOffset: 8 },
  { id: 'taoyuan', name: '桃園', group: '台灣主要縣市', longitude: 121.30, utcOffset: 8 },
  { id: 'hsinchu', name: '新竹', group: '台灣主要縣市', longitude: 120.97, utcOffset: 8 },
  { id: 'taichung', name: '台中', group: '台灣主要縣市', longitude: 120.68, utcOffset: 8 },
  { id: 'changhua', name: '彰化', group: '台灣主要縣市', longitude: 120.54, utcOffset: 8 },
  { id: 'nantou', name: '南投', group: '台灣主要縣市', longitude: 120.69, utcOffset: 8 },
  { id: 'chiayi', name: '嘉義', group: '台灣主要縣市', longitude: 120.45, utcOffset: 8 },
  { id: 'tainan', name: '台南', group: '台灣主要縣市', longitude: 120.21, utcOffset: 8 },
  { id: 'kaohsiung', name: '高雄', group: '台灣主要縣市', longitude: 120.30, utcOffset: 8 },
  { id: 'pingtung', name: '屏東', group: '台灣主要縣市', longitude: 120.49, utcOffset: 8 },
  { id: 'yilan', name: '宜蘭', group: '台灣主要縣市', longitude: 121.75, utcOffset: 8 },
  { id: 'hualien', name: '花蓮', group: '台灣主要縣市', longitude: 121.60, utcOffset: 8 },
  { id: 'taitung', name: '台東', group: '台灣主要縣市', longitude: 121.14, utcOffset: 8 },
  { id: 'penghu', name: '澎湖', group: '台灣主要縣市', longitude: 119.57, utcOffset: 8 },
  { id: 'kinmen', name: '金門', group: '台灣主要縣市', longitude: 118.32, utcOffset: 8 },
  { id: 'matsu', name: '馬祖', group: '台灣主要縣市', longitude: 119.95, utcOffset: 8 },
  { id: 'hong_kong', name: '香港', group: '亞洲主要城市', longitude: 114.17, utcOffset: 8 },
  { id: 'macau', name: '澳門', group: '亞洲主要城市', longitude: 113.54, utcOffset: 8 },
  { id: 'singapore', name: '新加坡', group: '亞洲主要城市', longitude: 103.82, utcOffset: 8 },
  { id: 'kuala_lumpur', name: '吉隆坡', group: '亞洲主要城市', longitude: 101.69, utcOffset: 8 },
  { id: 'tokyo', name: '東京', group: '亞洲主要城市', longitude: 139.69, utcOffset: 9 },
  { id: 'osaka', name: '大阪', group: '亞洲主要城市', longitude: 135.50, utcOffset: 9 },
  { id: 'seoul', name: '首爾', group: '亞洲主要城市', longitude: 126.98, utcOffset: 9 },
  { id: 'shanghai', name: '上海', group: '亞洲主要城市', longitude: 121.47, utcOffset: 8 },
  { id: 'beijing', name: '北京', group: '亞洲主要城市', longitude: 116.41, utcOffset: 8 },
  { id: 'chengdu', name: '成都', group: '亞洲主要城市', longitude: 104.07, utcOffset: 8 },
  { id: 'guangzhou', name: '廣州', group: '亞洲主要城市', longitude: 113.26, utcOffset: 8 },
  { id: 'custom', name: '自訂經度／UTC 時區（海外出生地）', group: '自訂與海外', longitude: 121.56, utcOffset: 8 },
];

export const HEAVENLY_STEMS_ORDER = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];

export const MUTAGEN_CANDIDATE_STARS = [
  '紫微', '天機', '太陽', '武曲', '天同', '廉貞', '天府',
  '太陰', '貪狼', '巨門', '天相', '天梁', '七殺', '破軍',
  '左輔', '右弼', '文昌', '文曲',
];
const MUTAGEN_STAR_WHITELIST = new Set(MUTAGEN_CANDIDATE_STARS);

/**
 * Standard 10 Heavenly Stems Four Mutagens table [祿, 權, 科, 忌].
 */
export const STEM_MUTAGENS_BASE = {
  '甲': ['廉貞', '破軍', '武曲', '太陽'],
  '乙': ['天機', '天梁', '紫微', '太陰'],
  '丙': ['天同', '天機', '文昌', '廉貞'],
  '丁': ['太陰', '天同', '天機', '巨門'],
  '戊': ['貪狼', '太陰', '右弼', '天機'],
  '己': ['武曲', '貪狼', '天梁', '文曲'],
  '庚': ['太陽', '武曲', '太陰', '天同'],
  '辛': ['巨門', '太陽', '文曲', '文昌'],
  '壬': ['天梁', '紫微', '左輔', '武曲'],
  '癸': ['破軍', '巨門', '太陰', '貪狼'],
};

export const LUNAR_MONTH_NAMES = ['', '正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '臘'];
export const LUNAR_DAY_NAMES = [
  '', '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
  '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
  '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十',
];

const CHINESE_DIGITS = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

/**
 * Format a traditional Chinese lunar date string strictly from iztro rawDates.lunarDate.
 * Guarantees the 「月」 character is always present and prevents simplified 闰/腊 characters.
 * Also repairs malformed fallback strings like 「一九八九年八十七」 -> 「一九八九年八月十七」.
 * @param {object|null} rawLunar
 * @param {string} fallbackStr
 * @returns {string}
 */
export function formatTraditionalLunarDate(rawLunar, fallbackStr = '') {
  if (
    rawLunar
    && Number.isInteger(rawLunar.lunarYear)
    && Number.isInteger(rawLunar.lunarMonth)
    && Number.isInteger(rawLunar.lunarDay)
  ) {
    const yearZh = String(rawLunar.lunarYear)
      .split('')
      .map((ch) => CHINESE_DIGITS[Number(ch)] ?? ch)
      .join('');
    const leapPrefix = rawLunar.isLeap ? '閏' : '';
    const monthName = LUNAR_MONTH_NAMES[rawLunar.lunarMonth] || String(rawLunar.lunarMonth);
    const dayName = LUNAR_DAY_NAMES[rawLunar.lunarDay] || String(rawLunar.lunarDay);
    return `${yearZh}年${leapPrefix}${monthName}月${dayName}`;
  }
  const normalized = String(fallbackStr || '')
    .replace(/闰/g, '閏')
    .replace(/腊/g, '臘')
    .replace(/年(閏)?(正|二|三|四|五|六|七|八|九|十|十一|十二|臘)(?!月)(初|十|廿|二|三)/, '年$1$2月$3');
  return normalized;
}

/**
 * Convert a solar YYYY-MM-DD string to lunar { lunarYear, lunarMonth, lunarDay, isLeap } via iztro.
 * Passing timeIndex = 12 (晚子時 23:00–23:59) automatically returns the rolled-over lunar date.
 */
export function solarToLunar(solarDateStr, timeIndex = 6) {
  const { astro } = getIztro();
  const normalized = padDateString(solarDateStr);
  const tIdx = Math.max(0, Math.min(12, Number(timeIndex) || 0));
  const res = astro.bySolar(normalized, tIdx, '男', true, 'zh-TW');
  const ld = res.rawDates && res.rawDates.lunarDate;
  if (!ld) throw new Error('無法換算農曆日期');
  return {
    lunarYear: ld.lunarYear,
    lunarMonth: ld.lunarMonth,
    lunarDay: ld.lunarDay,
    isLeap: Boolean(ld.isLeap),
  };
}

/**
 * Preview calendar conversion including late-Rat (23:00–23:59) automatic next-day rollover.
 */
export function previewCalendarConversion({
  calendarType = 'solar',
  dateStr = '1989-09-16',
  lunarYear = 1989,
  lunarMonth = 8,
  lunarDay = 17,
  isLeap = false,
  timeIndex = 6,
  fixLeap = true,
} = {}) {
  const { astro } = getIztro();
  const tIdx = Math.max(0, Math.min(12, Number(timeIndex) || 0));
  const isLateRatRollover = tIdx === 12;

  if (calendarType === 'lunar') {
    const baseSolar = lunarToSolar({ lunarYear, lunarMonth, lunarDay, isLeap });
    const res = astro.byLunar(
      `${lunarYear}-${lunarMonth}-${baseSolar.clampedDay}`,
      tIdx,
      '男',
      Boolean(isLeap),
      fixLeap !== false,
      'zh-TW',
    );
    const ld = res.rawDates && res.rawDates.lunarDate;
    return {
      calendarType: 'lunar',
      isLateRatRollover,
      solarDateStr: baseSolar.solarDateStr,
      maxDays: baseSolar.maxDays,
      lunarLabel: ld ? formatLunarDateLabel(`${ld.lunarYear}-${ld.lunarMonth}-${ld.lunarDay}`, ld.isLeap) : '',
      traditionalLunarStr: formatTraditionalLunarDate(ld, res.lunarDate),
    };
  }

  const normalized = padDateString(dateStr);
  const res = astro.bySolar(normalized, tIdx, '男', fixLeap !== false, 'zh-TW');
  const ld = res.rawDates && res.rawDates.lunarDate;
  return {
    calendarType: 'solar',
    isLateRatRollover,
    solarDateStr: normalized,
    lunarLabel: ld ? formatLunarDateLabel(`${ld.lunarYear}-${ld.lunarMonth}-${ld.lunarDay}`, ld.isLeap) : '',
    traditionalLunarStr: formatTraditionalLunarDate(ld, res.lunarDate),
  };
}

/**
 * Return all valid lunar months (12 normal + optional leap month) for a given lunar year.
 */
export function getLunarYearMonths(lunarYear) {
  const { astro } = getIztro();
  const y = Number(lunarYear) || 1990;
  const months = [];
  for (let m = 1; m <= 12; m += 1) {
    months.push({
      month: m,
      isLeap: false,
      value: `${m}`,
      label: `${LUNAR_MONTH_NAMES[m]}月`,
    });
    try {
      const check = astro.byLunar(`${y}-${m}-1`, 6, '男', true, true, 'zh-TW');
      if (check.rawDates?.lunarDate?.isLeap) {
        months.push({
          month: m,
          isLeap: true,
          value: `${m}-leap`,
          label: `閏${LUNAR_MONTH_NAMES[m]}月`,
        });
      }
    } catch {
      // No leap month for this month index
    }
  }
  return months;
}

/**
 * Determine whether a specific lunar month has 29 or 30 days via iztro.
 */
export function getLunarMonthMaxDays(lunarYear, lunarMonth, isLeap = false) {
  const { astro } = getIztro();
  const y = Number(lunarYear) || 1990;
  const m = Number(lunarMonth) || 1;
  try {
    const check = astro.byLunar(`${y}-${m}-30`, 6, '男', Boolean(isLeap), true, 'zh-TW');
    if (check.rawDates?.lunarDate?.lunarDay === 30) return 30;
  } catch {
    // 29-day small month
  }
  return 29;
}

/**
 * Convert lunar { lunarYear, lunarMonth, lunarDay, isLeap } to padded solar YYYY-MM-DD via iztro.
 */
export function lunarToSolar({ lunarYear, lunarMonth, lunarDay, isLeap = false }) {
  const { astro } = getIztro();
  const y = Number(lunarYear) || 1990;
  const m = Number(lunarMonth) || 1;
  const maxDays = getLunarMonthMaxDays(y, m, isLeap);
  const clampedDay = Math.max(1, Math.min(Number(lunarDay) || 1, maxDays));
  const res = astro.byLunar(`${y}-${m}-${clampedDay}`, 6, '男', Boolean(isLeap), true, 'zh-TW');
  return {
    solarDateStr: padDateString(res.solarDate),
    clampedDay,
    maxDays,
  };
}

/**
 * Format a Date object into local YYYY-MM-DD (avoids UTC drift in early morning hours).
 * @param {Date} now
 * @returns {string}
 */
export function getLocalTodayDateStr(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Format lunar profile date cleanly in Traditional Chinese.
 */
export function formatLunarDateLabel(dateStr, isLeapMonth = false) {
  const parts = padDateString(dateStr).split('-').map(Number);
  if (parts.length !== 3) return dateStr;
  const [y, m, d] = parts;
  return `${y}年${isLeapMonth ? '閏' : ''}${LUNAR_MONTH_NAMES[m] || m}月${LUNAR_DAY_NAMES[d] || d}`;
}

/**
 * Supported Sect Four-Mutagen presets applied via iztro.astro.config.
 */
export const SECT_PRESETS = {
  default: {
    id: 'default',
    label: '三合主流派（全書標準）',
    shortLabel: '全書三合',
    algorithm: 'default',
    mutagens: {},
    summary: '採用《紫微斗數全書》標準四化（庚干：陽武陰同；壬干：梁紫左武），為當代最通行之基礎體系。',
    scopeNote: '實際生效範圍：十干四化表（標準安星）。',
  },
  zhongzhou: {
    id: 'zhongzhou',
    label: '中州派（王亭之體系）',
    shortLabel: '中州派',
    algorithm: 'zhongzhou',
    mutagens: {
      '庚': ['太陽', '武曲', '天同', '太陰'],
      '壬': ['天梁', '紫微', '天府', '武曲'],
    },
    summary: '啟用中州派歲前十二神（歲破）規則，並採庚干「陽武同陰」、壬干「梁紫府武」四化配置。',
    scopeNote: '實際生效範圍：歲前十二神（歲破）＋庚／壬干四化表差異。',
  },
  beipai: {
    id: 'beipai',
    label: '北派／欽天四化參考',
    shortLabel: '北派參考',
    algorithm: 'default',
    mutagens: {
      '庚': ['太陽', '武曲', '天同', '太陰'],
    },
    summary: '保留標準安星並將庚干調整為「陽武同陰」（天同化科、太陰化忌），另於盤面顯示「來因」與「↑離心／↓向心」標記。',
    scopeNote: '實際生效範圍：庚干四化表＋盤面來因宮／離心自化(↑)／向心自化(↓射入對宮)標示。',
  },
  custom: {
    id: 'custom',
    label: '自訂十干四化（命理師微調）',
    shortLabel: '自訂四化',
    algorithm: 'default',
    mutagens: {},
    summary: '可自由微調甲～癸任一天干之祿權科忌星曜（特別適合甲、戊、庚、壬、癸干各派比較），儲存於瀏覽器本機。',
    scopeNote: '實際生效範圍：套用您於「編輯十干四化」儲存的自訂四化表。',
  },
};

const RULES_STORAGE_KEY = 'ziwei_astro_divide_v1';
const CUSTOM_MUTAGENS_STORAGE_KEY = 'ziwei_custom_mutagens_v1';

export const DEFAULT_DIVIDE_RULES = {
  yearDivide: 'normal',
  horoscopeDivide: 'normal',
  ageDivide: 'normal',
};

function sanitizeDivideRules(raw = {}) {
  return {
    yearDivide: raw.yearDivide === 'exact' ? 'exact' : 'normal',
    horoscopeDivide: raw.horoscopeDivide === 'exact' ? 'exact' : 'normal',
    ageDivide: raw.ageDivide === 'birthday' ? 'birthday' : 'normal',
  };
}

function sanitizeCustomMutagens(raw = {}) {
  const clean = {};
  if (!raw || typeof raw !== 'object') return clean;
  HEAVENLY_STEMS_ORDER.forEach((stem) => {
    const arr = raw[stem];
    if (Array.isArray(arr) && arr.length === 4 && arr.every((s) => MUTAGEN_STAR_WHITELIST.has(s))) {
      if (new Set(arr).size === 4) {
        clean[stem] = [...arr];
      }
    }
  });
  return clean;
}

export const RulesStore = {
  get() {
    const raw = readRawStorage(RULES_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_DIVIDE_RULES };
    try {
      return sanitizeDivideRules(JSON.parse(raw));
    } catch {
      return { ...DEFAULT_DIVIDE_RULES };
    }
  },
  save(rules) {
    const clean = sanitizeDivideRules(rules);
    writeRawStorage(RULES_STORAGE_KEY, JSON.stringify(clean));
    return clean;
  },
};

export const CustomMutagensStore = {
  get() {
    const raw = readRawStorage(CUSTOM_MUTAGENS_STORAGE_KEY);
    if (!raw) return {};
    try {
      return sanitizeCustomMutagens(JSON.parse(raw));
    } catch {
      return {};
    }
  },
  getFullTable(baseSectId = 'default') {
    const saved = this.get();
    const out = {};
    HEAVENLY_STEMS_ORDER.forEach((stem) => {
      out[stem] = saved[stem]
        ? [...saved[stem]]
        : [...((SECT_PRESETS[baseSectId] && SECT_PRESETS[baseSectId].mutagens[stem]) || STEM_MUTAGENS_BASE[stem])];
    });
    return out;
  },
  save(table) {
    const clean = sanitizeCustomMutagens(table);
    writeRawStorage(CUSTOM_MUTAGENS_STORAGE_KEY, JSON.stringify(clean));
    return clean;
  },
};

/**
 * Get the 4 mutagens [祿, 權, 科, 忌] for a given Heavenly Stem under the active sect.
 * @param {string} stem
 * @param {string} sectId
 * @param {object|null} customOverrides
 * @returns {string[]}
 */
export function getStemMutagens(stem, sectId = 'default', customOverrides = null) {
  if (sectId === 'custom') {
    const merged = customOverrides || CustomMutagensStore.get();
    if (merged && Array.isArray(merged[stem]) && merged[stem].length === 4) {
      return [...merged[stem]];
    }
  }
  const sect = SECT_PRESETS[sectId] || SECT_PRESETS.default;
  if (sect.mutagens && sect.mutagens[stem]) {
    return [...sect.mutagens[stem]];
  }
  return [...(STEM_MUTAGENS_BASE[stem] || [])];
}

/**
 * Built-in curated sample profiles for immediate first-time exploration.
 */
export const SAMPLE_PROFILES = [
  {
    id: 'sample_leader_male',
    isSample: true,
    name: '範例一｜跨界領航型（國曆男）',
    nickname: '王先生（範例）',
    gender: '男',
    calendarType: 'solar',
    dateStr: '1989-09-16',
    timeIndex: 6,
    isLeapMonth: false,
    fixLeap: true,
    sect: 'default',
    useTrueSolarTime: false,
    clockTime: '12:15',
    cityId: 'taipei',
    longitude: 121.56,
    utcOffset: 8,
  },
  {
    id: 'sample_strategist_female',
    isSample: true,
    name: '範例二｜智策溫潤型（農曆女）',
    nickname: '林小姐（範例）',
    gender: '女',
    calendarType: 'lunar',
    dateStr: '1994-05-15',
    timeIndex: 5,
    isLeapMonth: false,
    fixLeap: true,
    sect: 'default',
    useTrueSolarTime: false,
    clockTime: '09:45',
    cityId: 'taichung',
    longitude: 120.68,
    utcOffset: 8,
  },
];

function getIztro() {
  const bundled = iztroPkg?.astro ? iztroPkg : (iztroPkg?.default?.astro ? iztroPkg.default : null);
  const lib = bundled || globalThis.iztro;
  if (!lib || !lib.astro) {
    throw new Error('找不到 iztro 排盤核心，請確認套件已正確載入並重新整理頁面。');
  }
  return lib;
}

/**
 * Map brightness character to semantic tier.
 * @param {string} brightness
 * @returns {'high'|'mid'|'low'|'none'}
 */
export function getBrightnessTier(brightness) {
  if (brightness === '廟' || brightness === '旺') return 'high';
  if (brightness === '得' || brightness === '利' || brightness === '平') return 'mid';
  if (brightness === '不' || brightness === '陷') return 'low';
  return 'none';
}

/**
 * Normalize YYYY-M-D or YYYY-MM-DD into zero-padded YYYY-MM-DD.
 * @param {string} dateStr
 * @returns {string}
 */
export function padDateString(dateStr) {
  const parts = String(dateStr || '').trim().split(/[-/]/).map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return String(dateStr || '').trim();
  }
  const [y, m, d] = parts;
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/**
 * Compute Chinese hour timeIndex (0..12) from hour (0..23).
 * @param {number} hour
 * @returns {number}
 */
export function hourToTimeIndex(hour) {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h === 0) return 0;
  if (h === 23) return 12;
  return Math.floor((h + 1) / 2);
}

/**
 * Detect whether a solar date falls within historical Taiwan or Mainland China Daylight Saving Time ranges.
 */
export function detectHistoricalDstHint(solarDateStr, cityId = 'taipei') {
  const normalized = padDateString(solarDateStr);
  const parts = normalized.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const [y, m] = parts;
  const isSummer = m >= 4 && m <= 9;
  if (!isSummer) return null;

  const isChinaCity = ['shanghai', 'beijing', 'chengdu', 'guangzhou'].includes(cityId);
  const isTaiwanCity = !isChinaCity && cityId !== 'custom' && !['hong_kong', 'macau', 'singapore', 'kuala_lumpur', 'tokyo', 'osaka', 'seoul'].includes(cityId);

  const inTaiwanDst = (y >= 1945 && y <= 1961) || y === 1974 || y === 1975 || y === 1979;
  const inChinaDst = y >= 1986 && y <= 1991;

  if (inTaiwanDst && (isTaiwanCity || cityId === 'custom')) {
    return `提醒：${y} 年台灣曾於夏季實施夏令時間（日光節約時間），若出生證明為當時鐘錶時間，建議確認是否勾選「夏令時間（-60 分鐘）」。`;
  }
  if (inChinaDst && (isChinaCity || cityId === 'custom')) {
    return `提醒：${y} 年中國大陸曾於夏季實施夏令時間（1986–1991），若為當時鐘錶時間，建議確認是否勾選「夏令時間（-60 分鐘）」。`;
  }
  return null;
}

/**
 * Astronomical True Solar Time calibration using DST (-60m), longitude offset, and Equation of Time.
 * Handles midnight crossover and early/late Rat hour switching cleanly.
 */
export function calculateTrueSolarTime({ solarDateStr, clockTime = '12:00', longitude = 121.56, utcOffset = 8, isDst = false }) {
  const normalizedDate = padDateString(solarDateStr);
  const [y, m, d] = normalizedDate.split('-').map(Number);
  const [hh, mm] = String(clockTime || '12:00').split(':').map((v) => Number(v) || 0);

  const dayStartUtc = Date.UTC(y, m - 1, d);
  const yearStartUtc = Date.UTC(y, 0, 1);
  const dayOfYear = Math.floor((dayStartUtc - yearStartUtc) / 86400000) + 1;

  const B = (2 * Math.PI * (dayOfYear - 81)) / 365;
  const eotMinutes = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const meridian = Number(utcOffset) * 15;
  const lonDiffMinutes = (Number(longitude) - meridian) * 4;
  const dstOffsetMinutes = isDst ? -60 : 0;
  const totalDeltaMinutes = dstOffsetMinutes + lonDiffMinutes + eotMinutes;

  const baseUtcMs = Date.UTC(y, m - 1, d, hh, mm, 0);
  const adjustedDateObj = new Date(baseUtcMs + Math.round(totalDeltaMinutes * 60000));

  const adjY = adjustedDateObj.getUTCFullYear();
  const adjM = adjustedDateObj.getUTCMonth() + 1;
  const adjD = adjustedDateObj.getUTCDate();
  const adjH = adjustedDateObj.getUTCHours();
  const adjMin = adjustedDateObj.getUTCMinutes();

  const adjustedDayUtc = Date.UTC(adjY, adjM - 1, adjD);
  const dayShift = Math.round((adjustedDayUtc - dayStartUtc) / 86400000);
  const adjustedTimeIndex = hourToTimeIndex(adjH);
  const hourInfo = CHINESE_HOURS[adjustedTimeIndex];

  return {
    originalDateStr: normalizedDate,
    originalTimeStr: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`,
    adjustedDateStr: `${String(adjY).padStart(4, '0')}-${String(adjM).padStart(2, '0')}-${String(adjD).padStart(2, '0')}`,
    adjustedTimeStr: `${String(adjH).padStart(2, '0')}:${String(adjMin).padStart(2, '0')}`,
    adjustedTimeIndex,
    hourLabel: hourInfo.label,
    hourRange: hourInfo.range,
    longitude: Number(longitude),
    utcOffset: Number(utcOffset),
    isDst: Boolean(isDst),
    dstOffsetMinutes,
    lonDiffMinutes: Number(lonDiffMinutes.toFixed(1)),
    eotMinutes: Number(eotMinutes.toFixed(1)),
    deltaMinutes: Number(totalDeltaMinutes.toFixed(1)),
    dayShift,
  };
}

/**
 * Shift a profile forward (+1) or backward (-1) by one Chinese double-hour (shichen) for chart rectification.
 * Handles chronological early-Rat (0) <-> late-Rat (12) midnight rollover cleanly.
 */
export function shiftProfileShichen(profile, delta = 1) {
  const step = delta >= 0 ? 1 : -1;
  const next = { ...profile };

  const addSolarDays = (solarStr, days) => {
    const [y, m, d] = padDateString(solarStr).split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + days));
    return `${String(dt.getUTCFullYear()).padStart(4, '0')}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
  };

  if (next.useTrueSolarTime) {
    const baseSolar = next.calendarType === 'lunar'
      ? lunarToSolar({
          lunarYear: Number(next.dateStr.split('-')[0]),
          lunarMonth: Number(next.dateStr.split('-')[1]),
          lunarDay: Number(next.dateStr.split('-')[2]),
          isLeap: Boolean(next.isLeapMonth),
        }).solarDateStr
      : padDateString(next.dateStr);
    const [y, m, d] = baseSolar.split('-').map(Number);
    const [hh, mm] = String(next.clockTime || '12:00').split(':').map((v) => Number(v) || 0);
    const shifted = new Date(Date.UTC(y, m - 1, d, hh + step * 2, mm, 0));
    const newSolar = `${String(shifted.getUTCFullYear()).padStart(4, '0')}-${String(shifted.getUTCMonth() + 1).padStart(2, '0')}-${String(shifted.getUTCDate()).padStart(2, '0')}`;
    const newClock = `${String(shifted.getUTCHours()).padStart(2, '0')}:${String(shifted.getUTCMinutes()).padStart(2, '0')}`;
    next.clockTime = newClock;
    if (next.calendarType === 'lunar') {
      const l = solarToLunar(newSolar, 6);
      next.dateStr = `${String(l.lunarYear).padStart(4, '0')}-${String(l.lunarMonth).padStart(2, '0')}-${String(l.lunarDay).padStart(2, '0')}`;
      next.isLeapMonth = Boolean(l.isLeap);
    } else {
      next.dateStr = newSolar;
    }
    const tst = calculateTrueSolarTime({
      solarDateStr: newSolar,
      clockTime: newClock,
      longitude: Number(next.longitude ?? 121.56),
      utcOffset: Number(next.utcOffset ?? 8),
      isDst: Boolean(next.isDst),
    });
    next.timeIndex = tst.adjustedTimeIndex;
    return next;
  }

  let dayShift = 0;
  let nextTimeIndex = Number(next.timeIndex) || 0;
  if (step === 1) {
    if (nextTimeIndex === 12) {
      nextTimeIndex = 0;
      dayShift = 1;
    } else {
      nextTimeIndex += 1;
    }
  } else {
    if (nextTimeIndex === 0) {
      nextTimeIndex = 12;
      dayShift = -1;
    } else {
      nextTimeIndex -= 1;
    }
  }
  next.timeIndex = nextTimeIndex;

  if (dayShift !== 0) {
    if (next.calendarType === 'lunar') {
      const [ly, lm, ld] = padDateString(next.dateStr).split('-').map(Number);
      const baseSolar = lunarToSolar({ lunarYear: ly, lunarMonth: lm, lunarDay: ld, isLeap: Boolean(next.isLeapMonth) }).solarDateStr;
      const newSolar = addSolarDays(baseSolar, dayShift);
      const newLunar = solarToLunar(newSolar, 6);
      next.dateStr = `${String(newLunar.lunarYear).padStart(4, '0')}-${String(newLunar.lunarMonth).padStart(2, '0')}-${String(newLunar.lunarDay).padStart(2, '0')}`;
      next.isLeapMonth = Boolean(newLunar.isLeap);
    } else {
      next.dateStr = addSolarDays(next.dateStr, dayShift);
    }
  }
  return next;
}

function normalizeStar(star, extra = {}) {
  const brightness = star.brightness || '';
  return {
    name: star.name,
    type: star.type || 'adjective',
    scope: star.scope || 'origin',
    brightness,
    brightnessTier: getBrightnessTier(brightness),
    mutagen: star.mutagen || '',
    ...extra,
  };
}

/**
 * Find which palace index holds a given star name (major or minor stars).
 * @param {Array} palaces
 * @param {string} starName
 * @returns {number}
 */
function findStarPalaceIndex(palaces, starName) {
  for (let i = 0; i < palaces.length; i += 1) {
    const p = palaces[i];
    if (p.majorStars.some((s) => s.name === starName)) return i;
    if (p.minorStars.some((s) => s.name === starName)) return i;
  }
  return -1;
}

/**
 * Apply sect and divide-rule configuration cleanly before invoking iztro.
 */
function applySectConfig(sectId, rulesConfig = null, customMutagens = null) {
  const { astro } = getIztro();
  const sect = SECT_PRESETS[sectId] || SECT_PRESETS.default;
  const rules = sanitizeDivideRules(rulesConfig || RulesStore.get());
  const mutagens = sectId === 'custom'
    ? sanitizeCustomMutagens(customMutagens || CustomMutagensStore.get())
    : (sect.mutagens || {});

  astro.resetConfig();
  astro.config({
    language: 'zh-TW',
    algorithm: sect.algorithm,
    mutagens,
    yearDivide: rules.yearDivide,
    horoscopeDivide: rules.horoscopeDivide,
    ageDivide: rules.ageDivide,
  });
  return { sect, rules, mutagens };
}

/**
 * Generate a complete, normalized Zi Wei Dou Shu chart from user profile input.
 * @param {object} profileInput
 * @returns {object} NormalizedChart
 */
export function generateChart(profileInput = {}) {
  const { astro } = getIztro();
  const profile = {
    ...SAMPLE_PROFILES[0],
    ...profileInput,
  };
  profile.dateStr = padDateString(profile.dateStr);
  profile.timeIndex = Math.max(0, Math.min(12, Number(profile.timeIndex) || 0));
  profile.gender = profile.gender === '女' ? '女' : '男';
  profile.fixLeap = profile.fixLeap !== false;
  profile.isLeapMonth = Boolean(profile.isLeapMonth);
  profile.sect = SECT_PRESETS[profile.sect] ? profile.sect : 'default';

  const storedRules = RulesStore.get();
  profile.yearDivide = profile.yearDivide || storedRules.yearDivide;
  profile.horoscopeDivide = profile.horoscopeDivide || storedRules.horoscopeDivide;
  profile.ageDivide = profile.ageDivide || storedRules.ageDivide;
  profile.isDst = Boolean(profile.isDst);

  const activeCustomMutagens = profile.sect === 'custom'
    ? (profile.customMutagens || CustomMutagensStore.get())
    : null;
  const { sect: sectInfo, rules: divideRules } = applySectConfig(profile.sect, profile, activeCustomMutagens);

  let effectiveDateStr = profile.dateStr;
  let effectiveTimeIndex = profile.timeIndex;
  let trueSolarInfo = null;
  let astrolabe;

  if (profile.useTrueSolarTime) {
    let baseSolarDate = profile.dateStr;
    if (profile.calendarType === 'lunar') {
      const prelim = astro.byLunar(
        profile.dateStr,
        6,
        profile.gender,
        profile.isLeapMonth,
        profile.fixLeap,
        'zh-TW',
      );
      baseSolarDate = prelim.solarDate;
    }
    trueSolarInfo = calculateTrueSolarTime({
      solarDateStr: baseSolarDate,
      clockTime: profile.clockTime || '12:00',
      longitude: Number(profile.longitude ?? 121.56),
      utcOffset: Number(profile.utcOffset ?? 8),
      isDst: Boolean(profile.isDst),
    });
    effectiveDateStr = trueSolarInfo.adjustedDateStr;
    effectiveTimeIndex = trueSolarInfo.adjustedTimeIndex;
    astrolabe = astro.bySolar(
      effectiveDateStr,
      effectiveTimeIndex,
      profile.gender,
      profile.fixLeap,
      'zh-TW',
    );
  } else if (profile.calendarType === 'lunar') {
    astrolabe = astro.byLunar(
      profile.dateStr,
      profile.timeIndex,
      profile.gender,
      profile.isLeapMonth,
      profile.fixLeap,
      'zh-TW',
    );
  } else {
    astrolabe = astro.bySolar(
      profile.dateStr,
      profile.timeIndex,
      profile.gender,
      profile.fixLeap,
      'zh-TW',
    );
  }

  // First pass: normalize all 12 palaces
  const palaces = astrolabe.palaces.map((p) => {
    const canonicalName = toCanonicalPalace(p.name);
    const majorStars = (p.majorStars || []).map((s) => normalizeStar(s));
    const minorStars = (p.minorStars || []).map((s) => normalizeStar(s));
    const adjectiveStars = (p.adjectiveStars || []).map((s) => normalizeStar(s));
    const surrounded = astrolabe.surroundedPalaces(p.index);
    const oppositeIndex = surrounded.opposite.index;
    const wealthIndex = surrounded.wealth.index;
    const careerIndex = surrounded.career.index;

    return {
      index: p.index,
      name: canonicalName,
      title: formatPalaceTitle(canonicalName),
      heavenlyStem: p.heavenlyStem,
      earthlyBranch: p.earthlyBranch,
      ganZhi: `${p.heavenlyStem}${p.earthlyBranch}`,
      isLifePalace: canonicalName === '命宮',
      isBodyPalace: Boolean(p.isBodyPalace),
      isOriginalPalace: Boolean(p.isOriginalPalace),
      majorStars,
      minorStars,
      adjectiveStars,
      sixAuspicious: minorStars.filter((s) => SIX_AUSPICIOUS.has(s.name)),
      sixMalefic: minorStars.filter((s) => SIX_MALEFIC.has(s.name)),
      changsheng12: p.changsheng12 || '',
      boshi12: p.boshi12 || '',
      jiangqian12: p.jiangqian12 || '',
      suiqian12: p.suiqian12 || '',
      decadal: {
        range: p.decadal ? [...p.decadal.range] : [0, 0],
        heavenlyStem: p.decadal ? p.decadal.heavenlyStem : p.heavenlyStem,
        earthlyBranch: p.decadal ? p.decadal.earthlyBranch : p.earthlyBranch,
      },
      ages: Array.isArray(p.ages) ? [...p.ages] : [],
      isEmptyMajor: majorStars.length === 0,
      oppositeIndex,
      borrowedMajorStars: [],
      effectiveMajorStars: majorStars,
      sanfang: {
        targetIndex: p.index,
        oppositeIndex,
        wealthIndex,
        careerIndex,
        triadIndices: [wealthIndex, careerIndex],
        allIndices: [p.index, oppositeIndex, wealthIndex, careerIndex],
      },
      flyingMutagens: [],
      outwardSelfMutagens: [],
      centripetalMutagens: [],
      selfMutagens: [],
      inwardMutagens: [],
    };
  });

  // Second pass: empty-palace borrowed stars & flying-star mutagen matrix
  const natalMutagens = [];
  const emptyPalaces = [];
  const palaceByName = {};

  palaces.forEach((p) => {
    palaceByName[p.name] = p;

    if (p.isEmptyMajor) {
      const opp = palaces[p.oppositeIndex];
      const borrowed = opp.majorStars.map((s) => ({
        ...s,
        isBorrowed: true,
        borrowedFromIndex: opp.index,
        borrowedFromName: opp.name,
        borrowedFromTitle: opp.title,
      }));
      p.borrowedMajorStars = borrowed;
      p.effectiveMajorStars = borrowed;
      emptyPalaces.push({
        palaceIndex: p.index,
        palaceName: p.name,
        palaceTitle: p.title,
        ganZhi: p.ganZhi,
        fromPalaceIndex: opp.index,
        fromPalaceName: opp.name,
        fromPalaceTitle: opp.title,
        borrowedStars: borrowed.map((s) => ({ name: s.name, brightness: s.brightness, mutagen: s.mutagen })),
      });
    }

    // Collect natal mutagens
    [...p.majorStars, ...p.minorStars].forEach((s) => {
      if (s.mutagen && MUTAGEN_TYPES.includes(s.mutagen)) {
        natalMutagens.push({
          type: s.mutagen,
          starName: s.name,
          brightness: s.brightness,
          palaceIndex: p.index,
          palaceName: p.name,
          palaceTitle: p.title,
          ganZhi: p.ganZhi,
          clashPalaceIndex: (p.index + 6) % 12,
          clashPalaceTitle: palaces[(p.index + 6) % 12].title,
        });
      }
    });

    // Compute flying mutagens from this palace's Heavenly Stem
    const stemStars = getStemMutagens(p.heavenlyStem, profile.sect, activeCustomMutagens);
    p.flyingMutagens = MUTAGEN_TYPES.map((mType, mIdx) => {
      const starName = stemStars[mIdx] || '';
      const targetIndex = findStarPalaceIndex(palaces, starName);
      const targetPalace = targetIndex >= 0 ? palaces[targetIndex] : null;
      const clashIndex = targetIndex >= 0 ? (targetIndex + 6) % 12 : -1;
      return {
        type: mType,
        starName,
        fromPalaceIndex: p.index,
        fromPalaceName: p.name,
        fromPalaceTitle: p.title,
        fromStem: p.heavenlyStem,
        targetPalaceIndex: targetIndex,
        targetPalaceName: targetPalace ? targetPalace.name : '',
        targetPalaceTitle: targetPalace ? targetPalace.title : '',
        isSelfMutagen: targetIndex === p.index,
        clashPalaceIndex: clashIndex,
        clashPalaceTitle: clashIndex >= 0 ? palaces[clashIndex].title : '',
      };
    });
  });

  // Third pass: Northern-sect self-mutagens marked on the EMITTING palace:
  // - outwardSelfMutagens (↑): this palace's stem mutates a star IN THIS palace
  // - centripetalMutagens (↓): this palace's stem mutates a star INTO the OPPOSITE palace
  palaces.forEach((p) => {
    p.outwardSelfMutagens = p.flyingMutagens
      .filter((f) => f.isSelfMutagen)
      .map((f) => ({ type: f.type, starName: f.starName, fromStem: p.heavenlyStem }));
    p.selfMutagens = p.outwardSelfMutagens; // alias for backward compatibility

    const opp = palaces[p.oppositeIndex];
    p.centripetalMutagens = opp
      ? p.flyingMutagens
        .filter((f) => f.targetPalaceIndex === p.oppositeIndex)
        .map((f) => ({
          type: f.type,
          starName: f.starName,
          fromStem: p.heavenlyStem,
          fromPalaceIndex: p.index,
          fromPalaceTitle: p.title,
          targetPalaceIndex: p.oppositeIndex,
          targetPalaceTitle: opp.title,
        }))
      : [];

    // Keep legacy inwardMutagens array for backward inspection
    p.inwardMutagens = opp
      ? opp.flyingMutagens
        .filter((f) => f.targetPalaceIndex === p.index)
        .map((f) => ({ type: f.type, starName: f.starName, fromPalaceTitle: opp.title }))
      : [];
  });

  // Sort natal mutagens in canonical order 祿 -> 權 -> 科 -> 忌
  natalMutagens.sort((a, b) => MUTAGEN_TYPES.indexOf(a.type) - MUTAGEN_TYPES.indexOf(b.type));

  // Normalize chronological decadal list (stepIndex 0..11)
  const decadals = (astrolabe.decadalList() || []).map((d, stepIndex) => {
    const canonicalPalaceName = toCanonicalPalace(d.palaceName);
    return {
      stepIndex,
      index: d.index,
      palaceName: canonicalPalaceName,
      palaceTitle: formatPalaceTitle(canonicalPalaceName),
      ageRange: [...d.ageRange],
      yearRange: [...d.yearRange],
      heavenlyStem: d.heavenlyStem,
      earthlyBranch: d.earthlyBranch,
      ganZhi: `${d.heavenlyStem}${d.earthlyBranch}`,
      palaceNames: (d.palaceNames || []).map(toCanonicalPalace),
      mutagen: [...(d.mutagen || [])],
      stars: d.stars || [],
    };
  });

  const lifePalace = palaces.find((p) => p.isLifePalace) || palaces[0];
  const bodyPalace = palaces.find((p) => p.isBodyPalace) || lifePalace;
  const origPalace = palaces.find((p) => p.isOriginalPalace) || lifePalace;
  const birthYear = Number(padDateString(astrolabe.solarDate).split('-')[0]) || 2000;
  const chineseDate = String(astrolabe.chineseDate || '').trim();
  const fourPillars = chineseDate.split(/\s+/).filter(Boolean);

  const normalized = {
    meta: {
      profile,
      nickname: profile.nickname || '命主',
      gender: profile.gender,
      solarDate: padDateString(astrolabe.solarDate),
      lunarDate: formatTraditionalLunarDate(astrolabe.rawDates?.lunarDate, astrolabe.lunarDate),
      chineseDate,
      fourPillars,
      yearStem: fourPillars[0] ? fourPillars[0].charAt(0) : '',
      yearBranch: fourPillars[0] ? fourPillars[0].charAt(1) : '',
      time: astrolabe.time,
      timeRange: astrolabe.timeRange,
      timeIndex: effectiveTimeIndex,
      sign: astrolabe.sign,
      zodiac: astrolabe.zodiac,
      soul: astrolabe.soul,
      body: astrolabe.body,
      fiveElementsClass: astrolabe.fiveElementsClass,
      earthlyBranchOfSoulPalace: astrolabe.earthlyBranchOfSoulPalace,
      earthlyBranchOfBodyPalace: astrolabe.earthlyBranchOfBodyPalace,
      lifePalaceIndex: lifePalace.index,
      bodyPalaceIndex: bodyPalace.index,
      originalPalaceIndex: origPalace.index,
      birthYear,
      sectInfo,
      divideRules,
      trueSolarInfo,
      iztroVersion: getIztro().version || '2.7.1',
    },
    palaces,
    palaceByName,
    natalMutagens,
    emptyPalaces,
    decadals,
  };

  Object.defineProperty(normalized, '_rawAstrolabe', {
    value: astrolabe,
    enumerable: false,
    configurable: false,
    writable: false,
  });

  return normalized;
}

/**
 * Helper to resolve mutagen landing paths for a horoscope scope.
 */
function buildMutagenPaths(palaces, roleNames, mutagenStars, scopePrefix) {
  if (!Array.isArray(mutagenStars) || mutagenStars.length === 0) return [];
  return MUTAGEN_TYPES.map((mType, mIdx) => {
    const starName = mutagenStars[mIdx] || '';
    const palaceIndex = findStarPalaceIndex(palaces, starName);
    const palace = palaceIndex >= 0 ? palaces[palaceIndex] : null;
    const clashIndex = palaceIndex >= 0 ? (palaceIndex + 6) % 12 : -1;
    const roleCanonical = palaceIndex >= 0 ? roleNames[palaceIndex] : '';
    return {
      type: mType,
      prefix: scopePrefix,
      label: `${scopePrefix}${mType}`,
      starName,
      palaceIndex,
      palaceName: palace ? palace.name : '',
      palaceTitle: palace ? palace.title : '',
      roleCanonical,
      roleName: roleCanonical ? toShortRoleName(scopePrefix, roleCanonical) : '',
      clashPalaceIndex: clashIndex,
      clashPalaceTitle: clashIndex >= 0 ? palaces[clashIndex].title : '',
    };
  }).filter((item) => item.starName);
}

/**
 * Resolve complete horoscope overlays for selected Decadal / Yearly / Monthly / Daily state.
 * Note: iztro's yearlyList() strictly takes decadal stepIndex (0..11), NOT palace.index!
 * Note: iztro's horoscope() uses mid-year `${year}-06-15` when no daily date is chosen
 * so lunar year boundaries never slip back into the previous year.
 */
export function resolveHoroscope(chart, options = {}) {
  const astrolabe = chart._rawAstrolabe;
  if (!astrolabe) {
    throw new Error('缺少原始 iztro 星盤參照，無法計算運限。');
  }

  const mode = options.mode === 'natal' ? 'natal' : 'horoscope';
  const currentCalendarYear = new Date().getFullYear();
  const selectedDailyDate = options.selectedDailyDate ? padDateString(options.selectedDailyDate) : null;
  const shouldSyncFromDaily = Boolean(
    selectedDailyDate &&
    (options.syncFromDaily === true || options.selectedMonthIndex === undefined || options.selectedMonthIndex === null),
  );

  let dailyLunar = null;
  let dailyRawHoroscope = null;
  if (selectedDailyDate) {
    dailyLunar = solarToLunar(selectedDailyDate);
    dailyRawHoroscope = astrolabe.horoscope(selectedDailyDate, chart.meta.timeIndex);
  }

  // Determine active decadal step index (0..11)
  let targetYearForDecadal = shouldSyncFromDaily && dailyLunar
    ? dailyLunar.lunarYear
    : (Number(options.selectedYear) || currentCalendarYear);
  let decadalStepIndex = Number.isInteger(options.decadalStepIndex) ? options.decadalStepIndex : -1;
  if (shouldSyncFromDaily || decadalStepIndex < 0 || decadalStepIndex >= chart.decadals.length) {
    const found = chart.decadals.find(
      (d) => targetYearForDecadal >= d.yearRange[0] && targetYearForDecadal <= d.yearRange[1],
    );
    if (found) {
      decadalStepIndex = found.stepIndex;
    } else if (dailyRawHoroscope && dailyRawHoroscope.decadal) {
      const idxMatch = chart.decadals.find((d) => d.index === dailyRawHoroscope.decadal.index);
      decadalStepIndex = idxMatch ? idxMatch.stepIndex : (targetYearForDecadal < chart.decadals[0].yearRange[0] ? 0 : chart.decadals.length - 1);
    } else {
      decadalStepIndex = targetYearForDecadal < chart.decadals[0].yearRange[0]
        ? 0
        : (targetYearForDecadal > chart.decadals[chart.decadals.length - 1].yearRange[1]
            ? chart.decadals.length - 1
            : Math.min(3, chart.decadals.length - 1));
    }
  }
  const activeDecadal = chart.decadals[decadalStepIndex] || chart.decadals[0];

  // Fetch 10 yearly items strictly using decadal stepIndex
  const yearlyList = (astrolabe.yearlyList(decadalStepIndex) || []).map((y) => ({
    index: y.index,
    year: y.year,
    age: y.age,
    heavenlyStem: y.heavenlyStem,
    earthlyBranch: y.earthlyBranch,
    ganZhi: `${y.heavenlyStem}${y.earthlyBranch}`,
    palaceNames: (y.palaceNames || []).map(toCanonicalPalace),
    mutagen: [...(y.mutagen || [])],
    stars: y.stars || [],
    lifePalaceName: chart.palaces[y.index] ? chart.palaces[y.index].name : '',
    lifePalaceTitle: chart.palaces[y.index] ? chart.palaces[y.index].title : '',
  }));

  // Determine active year within this decadal (synced to lunarYear when daily date is selected)
  let selectedYear = shouldSyncFromDaily && dailyLunar
    ? dailyLunar.lunarYear
    : (Number(options.selectedYear) || currentCalendarYear);
  let activeYearly = yearlyList.find((y) => y.year === selectedYear);
  if (!activeYearly) {
    activeYearly = yearlyList.find((y) => y.year === currentCalendarYear) || yearlyList[0];
    selectedYear = activeYearly ? activeYearly.year : activeDecadal.yearRange[0];
  }

  // Fetch 12 (or 13 incl. leap) lunar months for selectedYear
  const monthlyList = (astrolabe.monthlyList(selectedYear) || []).map((m, listIndex) => {
    const lifePalace = chart.palaces[m.index];
    const yearlyRoleCanonical = activeYearly && activeYearly.palaceNames ? activeYearly.palaceNames[m.index] : '';
    return {
      listIndex,
      index: m.index,
      month: m.month,
      isLeapMonth: Boolean(m.isLeapMonth),
      part: m.part || 'normal',
      dayRange: Array.isArray(m.dayRange) ? [...m.dayRange] : [1, 30],
      label: `${m.isLeapMonth ? '閏' : ''}${['', '正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'][m.month] || m.month}月${m.part === 'first' ? '上' : m.part === 'second' ? '下' : ''}`,
      heavenlyStem: m.heavenlyStem,
      earthlyBranch: m.earthlyBranch,
      ganZhi: `${m.heavenlyStem}${m.earthlyBranch}`,
      palaceNames: (m.palaceNames || []).map(toCanonicalPalace),
      mutagen: [...(m.mutagen || [])],
      stars: m.stars || [],
      lifePalaceName: lifePalace ? lifePalace.name : '',
      lifePalaceTitle: lifePalace ? lifePalace.title : '',
      yearlyRoleCanonical,
      yearlyRoleTitle: yearlyRoleCanonical ? formatPalaceTitle(yearlyRoleCanonical) : '',
    };
  });

  // Resolve selectedMonthIndex (single-source-of-truth reverse lookup from dailyLunar when synced)
  let selectedMonthIndex = null;
  if (shouldSyncFromDaily && dailyLunar) {
    let matched = monthlyList.findIndex(
      (m) => m.month === dailyLunar.lunarMonth
        && Boolean(m.isLeapMonth) === Boolean(dailyLunar.isLeap)
        && dailyLunar.lunarDay >= m.dayRange[0]
        && dailyLunar.lunarDay <= m.dayRange[1],
    );
    if (matched < 0) {
      matched = monthlyList.findIndex(
        (m) => m.month === dailyLunar.lunarMonth && Boolean(m.isLeapMonth) === Boolean(dailyLunar.isLeap),
      );
    }
    if (matched >= 0) selectedMonthIndex = matched;
  } else if (
    Number.isInteger(options.selectedMonthIndex) &&
    options.selectedMonthIndex >= 0 &&
    options.selectedMonthIndex < monthlyList.length
  ) {
    selectedMonthIndex = options.selectedMonthIndex;
  }
  const activeMonthly = selectedMonthIndex !== null ? monthlyList[selectedMonthIndex] : null;

  // Use mid-year anchor date when no specific daily date is selected to avoid lunar-year slip
  const rawHoroscope = dailyRawHoroscope || astrolabe.horoscope(`${selectedYear}-06-15`, chart.meta.timeIndex);
  const yearlyDecStar = (rawHoroscope.yearly && rawHoroscope.yearly.yearlyDecStar) || {
    suiqian12: chart.palaces.map((p) => p.suiqian12),
    jiangqian12: chart.palaces.map((p) => p.jiangqian12),
  };

  let activeDaily = null;
  if (selectedDailyDate && rawHoroscope.daily && dailyLunar) {
    const dParts = selectedDailyDate.split('-');
    const shortMd = dParts.length === 3 ? `${dParts[1]}/${dParts[2]}` : selectedDailyDate;
    const lunarLabel = `農曆${dailyLunar.isLeap ? '閏' : ''}${LUNAR_MONTH_NAMES[dailyLunar.lunarMonth] || dailyLunar.lunarMonth}月${LUNAR_DAY_NAMES[dailyLunar.lunarDay] || dailyLunar.lunarDay}日`;
    const dLifePalace = chart.palaces[rawHoroscope.daily.index];
    activeDaily = {
      dateStr: selectedDailyDate,
      shortMd,
      lunarDate: rawHoroscope.lunarDate,
      lunarYear: dailyLunar.lunarYear,
      lunarMonth: dailyLunar.lunarMonth,
      lunarDay: dailyLunar.lunarDay,
      isLeapMonth: Boolean(dailyLunar.isLeap),
      lunarLabel,
      index: rawHoroscope.daily.index,
      lifePalaceIndex: rawHoroscope.daily.index,
      lifePalaceName: dLifePalace ? dLifePalace.name : '',
      lifePalaceTitle: dLifePalace ? dLifePalace.title : '',
      heavenlyStem: rawHoroscope.daily.heavenlyStem,
      earthlyBranch: rawHoroscope.daily.earthlyBranch,
      ganZhi: `${rawHoroscope.daily.heavenlyStem}${rawHoroscope.daily.earthlyBranch}`,
      palaceNames: (rawHoroscope.daily.palaceNames || []).map(toCanonicalPalace),
      mutagen: [...(rawHoroscope.daily.mutagen || [])],
    };
  }

  // Reconcile mutagen stars with active sect configuration (ensures sect consistency across scopes)
  const sectId = chart.meta.profile.sect || 'default';
  const customMutagens = sectId === 'custom' ? (chart.meta.profile.customMutagens || CustomMutagensStore.get()) : null;
  const decadalMutagenStars = getStemMutagens(activeDecadal.heavenlyStem, sectId, customMutagens);
  const yearlyMutagenStars = getStemMutagens(activeYearly.heavenlyStem, sectId, customMutagens);
  const monthlyMutagenStars = activeMonthly ? getStemMutagens(activeMonthly.heavenlyStem, sectId, customMutagens) : [];
  const dailyMutagenStars = activeDaily ? getStemMutagens(activeDaily.heavenlyStem, sectId, customMutagens) : [];

  const mutagenPaths = {
    natal: chart.natalMutagens.map((m) => ({
      ...m,
      prefix: '',
      label: m.type,
      roleName: m.palaceName === '命宮' ? '命' : PALACE_SHORT_MAP[m.palaceName],
    })),
    decadal: buildMutagenPaths(chart.palaces, activeDecadal.palaceNames, decadalMutagenStars, '大'),
    yearly: buildMutagenPaths(chart.palaces, activeYearly.palaceNames, yearlyMutagenStars, '流'),
    monthly: activeMonthly ? buildMutagenPaths(chart.palaces, activeMonthly.palaceNames, monthlyMutagenStars, '月') : [],
    daily: activeDaily ? buildMutagenPaths(chart.palaces, activeDaily.palaceNames, dailyMutagenStars, '日') : [],
  };

  // Build per-palace overlay structure for fast chart rendering
  const palaceOverlays = chart.palaces.map((p, i) => {
    const badges = [];
    // Natal badges
    mutagenPaths.natal
      .filter((m) => m.palaceIndex === i)
      .forEach((m) => badges.push({ scope: 'origin', prefix: '', label: m.type, type: m.type, starName: m.starName }));

    if (mode === 'horoscope') {
      mutagenPaths.decadal
        .filter((m) => m.palaceIndex === i)
        .forEach((m) => badges.push({ scope: 'decadal', prefix: '大', label: `大${m.type}`, type: m.type, starName: m.starName }));
      mutagenPaths.yearly
        .filter((m) => m.palaceIndex === i)
        .forEach((m) => badges.push({ scope: 'yearly', prefix: '流', label: `流${m.type}`, type: m.type, starName: m.starName }));
      if (activeMonthly) {
        mutagenPaths.monthly
          .filter((m) => m.palaceIndex === i)
          .forEach((m) => badges.push({ scope: 'monthly', prefix: '月', label: `月${m.type}`, type: m.type, starName: m.starName }));
      }
      if (activeDaily) {
        mutagenPaths.daily
          .filter((m) => m.palaceIndex === i)
          .forEach((m) => badges.push({ scope: 'daily', prefix: '日', label: `日${m.type}`, type: m.type, starName: m.starName }));
      }
    }

    const decStars = (activeDecadal.stars && activeDecadal.stars[i]) || [];
    const yrStars = (activeYearly.stars && activeYearly.stars[i]) || [];
    const moStars = activeMonthly && activeMonthly.stars ? activeMonthly.stars[i] || [] : [];

    return {
      palaceIndex: i,
      decadalCanonical: mode === 'horoscope' ? activeDecadal.palaceNames[i] : '',
      decadalRole: mode === 'horoscope' ? toShortRoleName('大', activeDecadal.palaceNames[i]) : '',
      yearlyCanonical: mode === 'horoscope' ? activeYearly.palaceNames[i] : '',
      yearlyRole: mode === 'horoscope' ? toShortRoleName('流', activeYearly.palaceNames[i]) : '',
      monthlyCanonical: mode === 'horoscope' && activeMonthly ? activeMonthly.palaceNames[i] : '',
      monthlyRole: mode === 'horoscope' && activeMonthly ? toShortRoleName('月', activeMonthly.palaceNames[i]) : '',
      dailyCanonical: mode === 'horoscope' && activeDaily ? activeDaily.palaceNames[i] : '',
      dailyRole: mode === 'horoscope' && activeDaily ? toShortRoleName('日', activeDaily.palaceNames[i]) : '',
      mutagenBadges: badges,
      flowStars: {
        decadal: decStars.map((s) => s.name),
        yearly: yrStars.map((s) => s.name),
        monthly: moStars.map((s) => s.name),
        suiqian12: (yearlyDecStar.suiqian12 && yearlyDecStar.suiqian12[i]) || p.suiqian12,
        jiangqian12: (yearlyDecStar.jiangqian12 && yearlyDecStar.jiangqian12[i]) || p.jiangqian12,
      },
    };
  });

  return {
    mode,
    decadalStepIndex,
    selectedYear,
    selectedMonthIndex,
    selectedDailyDate,
    activeDecadal: {
      ...activeDecadal,
      mutagenStars: decadalMutagenStars,
    },
    yearlyList,
    activeYearly: {
      ...activeYearly,
      mutagenStars: yearlyMutagenStars,
    },
    monthlyList,
    activeMonthly: activeMonthly
      ? {
          ...activeMonthly,
          mutagenStars: monthlyMutagenStars,
        }
      : null,
    activeDaily: activeDaily
      ? {
          ...activeDaily,
          mutagenStars: dailyMutagenStars,
        }
      : null,
    mutagenPaths,
    palaceOverlays,
    yearlyDecStar,
  };
}

/**
 * Safe storage wrapper supporting Browser localStorage with in-memory fallback for tests.
 */
const MEMORY_STORAGE = new Map();
const PROFILE_STORAGE_KEY = 'ziwei_saved_profiles_v1';

function readRawStorage(key) {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(key);
    }
  } catch {
    // ignore storage errors
  }
  return MEMORY_STORAGE.has(key) ? MEMORY_STORAGE.get(key) : null;
}

function writeRawStorage(key, value) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
      return;
    }
  } catch {
    // ignore storage errors
  }
  MEMORY_STORAGE.set(key, value);
}

/**
 * LocalStorage profile manager with built-in curated sample charts.
 */
export const ProfileStore = {
  list() {
    const raw = readRawStorage(PROFILE_STORAGE_KEY);
    let userProfiles = [];
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          userProfiles = parsed.filter((item) => item && item.id && item.dateStr);
        }
      } catch {
        userProfiles = [];
      }
    }
    return userProfiles;
  },

  listWithSamples() {
    return [...SAMPLE_PROFILES, ...this.list()];
  },

  save(profile) {
    const list = this.list();
    const id = profile.id && !profile.isSample ? profile.id : `prof_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const record = {
      ...profile,
      id,
      isSample: false,
      name: (profile.name || profile.nickname || `${profile.dateStr} ${profile.gender}`).trim(),
      updatedAt: new Date().toISOString(),
    };
    const existingIdx = list.findIndex((item) => item.id === id);
    if (existingIdx >= 0) {
      list[existingIdx] = record;
    } else {
      list.unshift(record);
    }
    writeRawStorage(PROFILE_STORAGE_KEY, JSON.stringify(list));
    return record;
  },

  rename(id, newName) {
    const trimmed = String(newName || '').trim();
    if (!trimmed) return false;
    const list = this.list();
    const target = list.find((item) => item.id === id);
    if (!target) return false;
    target.name = trimmed;
    target.nickname = trimmed;
    target.updatedAt = new Date().toISOString();
    writeRawStorage(PROFILE_STORAGE_KEY, JSON.stringify(list));
    return true;
  },

  remove(id) {
    const list = this.list();
    const index = list.findIndex((item) => item.id === id);
    const removed = index >= 0 ? list[index] : null;
    const next = list.filter((item) => item.id !== id);
    writeRawStorage(PROFILE_STORAGE_KEY, JSON.stringify(next));
    return { next, removed, index };
  },

  restore(record, index = 0) {
    if (!record || !record.id) return this.list();
    const list = this.list().filter((item) => item.id !== record.id);
    const safeIdx = Math.max(0, Math.min(index, list.length));
    list.splice(safeIdx, 0, record);
    writeRawStorage(PROFILE_STORAGE_KEY, JSON.stringify(list));
    return list;
  },

  exportJson() {
    return JSON.stringify({
      app: 'starlog-ziwei',
      version: 1,
      exportedAt: new Date().toISOString(),
      profiles: this.list(),
    }, null, 2);
  },

  importJson(jsonText) {
    const parsed = JSON.parse(String(jsonText || ''));
    const incoming = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.profiles) ? parsed.profiles : null);
    if (!incoming) throw new Error('檔案格式不符，請選擇由星曜策匯出的 JSON 備份檔。');

    const current = this.list();
    const existingIds = new Set(current.map((p) => p.id));
    let importedCount = 0;

    incoming.forEach((raw) => {
      if (!raw || !raw.dateStr || !raw.gender) return;
      let id = raw.id && !existingIds.has(raw.id)
        ? String(raw.id)
        : `prof_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      existingIds.add(id);
      current.push({
        ...raw,
        id,
        isSample: false,
        dateStr: padDateString(raw.dateStr),
        timeIndex: Math.max(0, Math.min(12, Number(raw.timeIndex) || 0)),
        gender: raw.gender === '女' ? '女' : '男',
        calendarType: raw.calendarType === 'lunar' ? 'lunar' : 'solar',
        name: String(raw.name || raw.nickname || `${raw.dateStr} ${raw.gender}`).trim(),
        nickname: String(raw.nickname || raw.name || '命主').trim(),
      });
      importedCount += 1;
    });

    writeRawStorage(PROFILE_STORAGE_KEY, JSON.stringify(current));
    return { importedCount, total: current.length };
  },

  getInitialProfile() {
    const saved = this.list();
    return saved[0] ? { ...saved[0] } : { ...SAMPLE_PROFILES[0] };
  },
};

/**
 * Privacy-safe URL fragment (#hash) parameter encoder (strictly strips nickname / real name).
 * Optionally preserves current view state (year, month, daily date, focused palace index).
 */
export function encodeShareParams(profile, viewState = {}) {
  const params = new URLSearchParams();
  params.set('cal', profile.calendarType === 'lunar' ? 'lunar' : 'solar');
  params.set('d', padDateString(profile.dateStr));
  params.set('t', String(Math.max(0, Math.min(12, Number(profile.timeIndex) || 0))));
  params.set('g', profile.gender === '女' ? 'f' : 'm');
  if (profile.isLeapMonth) params.set('leap', '1');
  if (profile.fixLeap === false) params.set('fix', '0');
  if (profile.sect && profile.sect !== 'default') params.set('sect', profile.sect);
  if (profile.useTrueSolarTime) {
    params.set('tst', '1');
    params.set('ct', profile.clockTime || '12:00');
    params.set('lon', String(profile.longitude ?? 121.56));
    params.set('utc', String(profile.utcOffset ?? 8));
    if (profile.cityId) params.set('city', profile.cityId);
    if (profile.isDst) params.set('dst', '1');
  }
  if (profile.yearDivide === 'exact') params.set('yd', 'exact');
  if (profile.horoscopeDivide === 'exact') params.set('hd', 'exact');
  if (profile.ageDivide === 'birthday') params.set('ad', 'birthday');
  if (viewState && Number.isInteger(Number(viewState.selectedYear)) && Number(viewState.selectedYear) >= 1900 && Number(viewState.selectedYear) <= 2150) {
    params.set('yr', String(Number(viewState.selectedYear)));
  }
  if (viewState && Number.isInteger(viewState.selectedMonthIndex) && viewState.selectedMonthIndex >= 0 && viewState.selectedMonthIndex <= 13) {
    params.set('mo', String(viewState.selectedMonthIndex));
  }
  if (viewState && typeof viewState.selectedDailyDate === 'string' && /^\d{4}-\d{1,2}-\d{1,2}$/.test(viewState.selectedDailyDate)) {
    params.set('dy', padDateString(viewState.selectedDailyDate));
  }
  if (viewState && Number.isInteger(viewState.selectedPalaceIndex) && viewState.selectedPalaceIndex >= 0 && viewState.selectedPalaceIndex <= 11) {
    params.set('p', String(viewState.selectedPalaceIndex));
  }
  return params.toString();
}

function parseShareQueryString(rawStr) {
  const cleaned = String(rawStr || '').replace(/^[#?]+/, '');
  if (!cleaned || !cleaned.includes('d=')) return null;
  const params = new URLSearchParams(cleaned);
  const d = params.get('d');
  if (!d || !/^\d{4}-\d{1,2}-\d{1,2}$/.test(d)) return null;
  return params;
}

/**
 * Decode privacy-safe shared chart URL parameters.
 * Prioritizes URL #hash fragment (so birth data never hits server logs/Referer)
 * while maintaining backward compatibility with legacy ?query links.
 */
export function decodeShareParams(hashStr, fallbackSearchStr = '') {
  const params = parseShareQueryString(hashStr) || parseShareQueryString(fallbackSearchStr);
  if (!params) return null;
  const d = params.get('d');
  const g = params.get('g') === 'f' ? '女' : '男';
  const cal = params.get('cal') === 'lunar' ? 'lunar' : 'solar';
  const sect = SECT_PRESETS[params.get('sect')] ? params.get('sect') : 'default';
  const useTst = params.get('tst') === '1';

  const rawYr = params.get('yr');
  const yrNum = rawYr !== null ? Number(rawYr) : NaN;
  const selectedYear = Number.isInteger(yrNum) && yrNum >= 1900 && yrNum <= 2150 ? yrNum : null;

  const rawMo = params.get('mo');
  const moNum = rawMo !== null ? Number(rawMo) : NaN;
  const selectedMonthIndex = Number.isInteger(moNum) && moNum >= 0 && moNum <= 13 ? moNum : null;

  const rawDy = params.get('dy');
  const selectedDailyDate = rawDy && /^\d{4}-\d{1,2}-\d{1,2}$/.test(rawDy) ? padDateString(rawDy) : null;

  const rawP = params.get('p');
  const pNum = rawP !== null ? Number(rawP) : NaN;
  const selectedPalaceIndex = Number.isInteger(pNum) && pNum >= 0 && pNum <= 11 ? pNum : null;

  return {
    id: undefined,
    isSample: false,
    name: '分享命盤',
    nickname: '分享命盤',
    calendarType: cal,
    dateStr: padDateString(d),
    timeIndex: Math.max(0, Math.min(12, Number(params.get('t')) || 0)),
    gender: g,
    isLeapMonth: params.get('leap') === '1',
    fixLeap: params.get('fix') !== '0',
    sect,
    useTrueSolarTime: useTst,
    clockTime: useTst ? (params.get('ct') || '12:00') : '12:00',
    cityId: params.get('city') || 'taipei',
    longitude: useTst ? (Number(params.get('lon')) || 121.56) : 121.56,
    utcOffset: useTst ? (Number(params.get('utc')) || 8) : 8,
    isDst: useTst && params.get('dst') === '1',
    yearDivide: params.get('yd') === 'exact' ? 'exact' : undefined,
    horoscopeDivide: params.get('hd') === 'exact' ? 'exact' : undefined,
    ageDivide: params.get('ad') === 'birthday' ? 'birthday' : undefined,
    viewState: {
      selectedYear,
      selectedMonthIndex,
      selectedDailyDate,
      selectedPalaceIndex,
    },
  };
}

/**
 * Produce a compact, structured JSON payload suitable for BYOK AI cross-analysis.
 * @param {object} chart
 * @param {object} horoscope
 * @returns {object}
 */
export function buildAIExportPayload(chart, horoscope) {
  return {
    basicInfo: {
      nickname: chart.meta.nickname,
      gender: chart.meta.gender,
      solarDate: chart.meta.solarDate,
      lunarDate: chart.meta.lunarDate,
      chineseDate: chart.meta.chineseDate,
      time: `${chart.meta.time} (${chart.meta.timeRange})`,
      fiveElementsClass: chart.meta.fiveElementsClass,
      soulMaster: chart.meta.soul,
      bodyMaster: chart.meta.body,
      sect: chart.meta.sectInfo.label,
      trueSolarTimeApplied: Boolean(chart.meta.trueSolarInfo),
    },
    palaces: chart.palaces.map((p) => ({
      name: p.title,
      ganZhi: p.ganZhi,
      isBodyPalace: p.isBodyPalace,
      isEmptyMajor: p.isEmptyMajor,
      borrowedFrom: p.isEmptyMajor ? chart.palaces[p.oppositeIndex].title : null,
      majorStars: p.effectiveMajorStars.map((s) => `${s.name}${s.isBorrowed ? '(借)' : ''}(${s.brightness || '平'})${s.mutagen ? `[${s.mutagen}]` : ''}`),
      minorStars: p.minorStars.map((s) => `${s.name}${s.brightness ? `(${s.brightness})` : ''}${s.mutagen ? `[${s.mutagen}]` : ''}`),
      sanfang: {
        opposite: chart.palaces[p.sanfang.oppositeIndex].title,
        triad: p.sanfang.triadIndices.map((idx) => chart.palaces[idx].title),
      },
      flyingMutagens: p.flyingMutagens.map((f) => `${f.type}:${f.starName}->${f.targetPalaceTitle}`),
    })),
    activeHoroscope: {
      decadal: {
        ageRange: horoscope.activeDecadal.ageRange,
        yearRange: horoscope.activeDecadal.yearRange,
        ganZhi: horoscope.activeDecadal.ganZhi,
        natalPalace: horoscope.activeDecadal.palaceTitle,
        mutagens: horoscope.mutagenPaths.decadal.map((m) => `${m.label}:${m.starName}->${m.palaceTitle}(${m.roleName})`),
      },
      yearly: {
        year: horoscope.activeYearly.year,
        age: horoscope.activeYearly.age,
        ganZhi: horoscope.activeYearly.ganZhi,
        natalPalace: horoscope.activeYearly.lifePalaceTitle,
        mutagens: horoscope.mutagenPaths.yearly.map((m) => `${m.label}:${m.starName}->${m.palaceTitle}(${m.roleName})`),
      },
      monthly: horoscope.activeMonthly
        ? {
            label: `農曆${horoscope.activeMonthly.label}`,
            ganZhi: horoscope.activeMonthly.ganZhi,
            natalPalace: horoscope.activeMonthly.lifePalaceTitle,
            stackedYearlyPalace: horoscope.activeMonthly.yearlyRoleTitle || null,
            palaceRoles: chart.palaces.map((p, i) => `${p.title}:${formatPalaceTitle(horoscope.activeMonthly.palaceNames[i])}`),
            mutagens: horoscope.mutagenPaths.monthly.map((m) => `${m.label}:${m.starName}->${m.palaceTitle}(${m.roleName}・沖${m.clashPalaceTitle})`),
          }
        : null,
      daily: horoscope.activeDaily
        ? {
            solarDate: horoscope.activeDaily.dateStr,
            lunarDate: horoscope.activeDaily.lunarLabel,
            ganZhi: horoscope.activeDaily.ganZhi,
            natalPalace: horoscope.activeDaily.lifePalaceTitle,
            palaceRoles: chart.palaces.map((p, i) => `${p.title}:${formatPalaceTitle(horoscope.activeDaily.palaceNames[i])}`),
            mutagens: horoscope.mutagenPaths.daily.map((m) => `${m.label}:${m.starName}->${m.palaceTitle}(${m.roleName}・沖${m.clashPalaceTitle})`),
          }
        : null,
    },
  };
}
