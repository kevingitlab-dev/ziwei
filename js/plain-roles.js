/**
 * plain-roles.js
 * Lightweight plain-language translations for layered horoscope palace roles.
 * Kept separate from the heavy knowledge-base.js so initial paint stays fast.
 */

export const PLAIN_SCOPE_ROLE_MAP = {
  scopePrefixShort: {
    '大': '十年',
    '流': '今年',
    '月': '本月',
    '日': '今日',
  },
  scopePrefixFull: {
    '大': '十年',
    '流': '今年',
    '月': '本月',
    '日': '今日',
  },
  palaceShort: {
    '命宮': '重心',
    '兄弟': '夥伴',
    '夫妻': '感情',
    '子女': '創作',
    '財帛': '金流',
    '疾厄': '身心',
    '遷移': '外務',
    '僕役': '人脈',
    '官祿': '事業',
    '田宅': '資產',
    '福德': '心境',
    '父母': '貴人',
  },
  palaceFull: {
    '命宮': '核心重心',
    '兄弟': '夥伴與周轉',
    '夫妻': '感情與合作',
    '子女': '創作與副業',
    '財帛': '財富與金流',
    '疾厄': '身心與健康',
    '遷移': '外務與舞台',
    '僕役': '人脈合作',
    '官祿': '事業重心',
    '田宅': '資產與家庭',
    '福德': '內在心境',
    '父母': '主管與制度',
  },
};

export function translateRolePlainShort(prefix, canonical) {
  const p = PLAIN_SCOPE_ROLE_MAP.scopePrefixShort[prefix] || '';
  const n = PLAIN_SCOPE_ROLE_MAP.palaceShort[canonical] || canonical;
  return `${p}${n}`;
}

export function translateRolePlainFull(prefix, canonical) {
  const p = PLAIN_SCOPE_ROLE_MAP.scopePrefixFull[prefix] || '';
  const n = PLAIN_SCOPE_ROLE_MAP.palaceFull[canonical] || canonical;
  return `${p}${n}`;
}
