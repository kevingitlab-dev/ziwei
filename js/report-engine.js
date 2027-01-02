/**
 * report-engine.js
 * Magazine-grade Zi Wei Dou Shu Deep Reading Report Engine:
 * - Strict 4-Layer Translation Structure across every analytical card
 * - Weighted 5-Dimension Trait Radar & Horoscope Domain/Monthly Energy Charts (Chart.js)
 * - 5 Structured Chapters (Portrait, 4 Life Dimensions, Decadal x Yearly Nav, Annual Checklist, Pro Appendix)
 * - BYOK AI Deep Cross-Analysis (Gemini API & OpenAI/Ollama compatible endpoints, localStorage only)
 * - High-DPI PNG Summary Poster Export (html2canvas) & Xuan-Paper PDF Print Trigger
 */

import { formatPalaceTitle, buildAIExportPayload } from './astro-engine.js';
import {
  PALACE_ESSENCE,
  MAJOR_STARS,
  getDualStarCombo,
  getAdviceByDomain,
  normalizeAdviceDomain,
  EMPTY_PALACE_GUIDE,
  EMPTY_PALACE_ACTIONS,
  MINOR_STARS_GUIDE,
  MUTAGEN_PALACE_MATRIX,
  DECADE_STAGE_THEMES,
  MUTAGEN_SHORT_MEANING,
  DAILY_PALACE_TACTICS,
} from './knowledge-base.js';

const BYOK_STORAGE_KEY = 'ziwei_byok_config_v1';
const BYOK_SESSION_KEY = 'ziwei_byok_session_key_v1';

const RADAR_LABELS = ['決策力', '執行力', '資源整合', '共情溝通', '抗壓穩定'];
const RADAR_KEYS = ['decision', 'execution', 'integration', 'empathy', 'resilience'];

const BRIGHTNESS_SCORE_DELTA = {
  '廟': 7,
  '旺': 4,
  '得': 2,
  '利': 1,
  '平': 0,
  '不': -3,
  '陷': -5,
  '': 0,
};

function clamp(num, min, max) {
  return Math.max(min, Math.min(max, Math.round(num)));
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getBrightnessBucket(brightness) {
  if (brightness === '廟' || brightness === '旺') return 'high';
  if (brightness === '不' || brightness === '陷') return 'low';
  return 'mid';
}

function formatStarEvidence(star) {
  const b = star.brightness ? `（${star.brightness}）` : '';
  const m = star.mutagen ? `化${star.mutagen}` : '';
  const borrow = star.isBorrowed ? '〔借對宮〕' : '';
  return `${star.name}${borrow}${b}${m}`;
}

function buildPalaceEvidence(chart, palace, horoscope = null, includeSanfang = true) {
  const opp = chart.palaces[palace.sanfang.oppositeIndex];
  const triads = palace.sanfang.triadIndices.map((i) => chart.palaces[i]);
  const mainStr = palace.isEmptyMajor
    ? `空宮，借對宮${opp.title}：${palace.borrowedMajorStars.map(formatStarEvidence).join('、') || '無'}`
    : palace.majorStars.map(formatStarEvidence).join('、');

  const minorStr = palace.minorStars.length
    ? palace.minorStars.map((s) => `${s.name}${s.brightness ? `(${s.brightness})` : ''}${s.mutagen ? `化${s.mutagen}` : ''}`).join('、')
    : '無六吉六煞或祿馬輔星';

  const parts = [`本宮：${palace.title}（${palace.ganZhi}${palace.isBodyPalace ? '・身宮' : ''}）｜主星：${mainStr}｜輔煞：${minorStr}`];

  if (includeSanfang) {
    const triadDesc = triads
      .map((t) => `${t.title}(${t.effectiveMajorStars.map((s) => s.name + (s.mutagen ? `化${s.mutagen}` : '')).join('・') || '空宮'})`)
      .join('、');
    const oppDesc = `${opp.title}(${opp.effectiveMajorStars.map((s) => s.name + (s.mutagen ? `化${s.mutagen}` : '')).join('・') || '空宮'})`;
    parts.push(`三方會照：${triadDesc}｜對宮：${oppDesc}`);
  }

  if (horoscope && horoscope.mode === 'horoscope') {
    const overlay = horoscope.palaceOverlays[palace.index];
    if (overlay && overlay.mutagenBadges.length) {
      parts.push(`疊宮四化：${overlay.mutagenBadges.map((b) => `${b.starName}${b.label}`).join('、')}`);
    }
  }
  return parts.join('<br/>');
}

/**
 * Compute transparent 5-Dimension Trait Radar scores (48..96) from real chart stars,
 * brightness, minor stars, and natal mutagens.
 */
export function computeTraitRadar(chart) {
  const weights = [
    { palace: chart.palaceByName['命宮'], w: 0.42, label: '命宮' },
    { palace: chart.palaces[chart.meta.bodyPalaceIndex], w: 0.18, label: '身宮' },
    { palace: chart.palaceByName['官祿'], w: 0.15, label: '官祿' },
    { palace: chart.palaceByName['財帛'], w: 0.15, label: '財帛' },
    { palace: chart.palaceByName['遷移'], w: 0.05, label: '遷移' },
    { palace: chart.palaceByName['福德'], w: 0.05, label: '福德' },
  ];

  const acc = { decision: 0, execution: 0, integration: 0, empathy: 0, resilience: 0 };
  let totalW = 0;

  weights.forEach(({ palace, w }) => {
    if (!palace) return;
    const stars = palace.effectiveMajorStars;
    const borrowFactor = palace.isEmptyMajor ? 0.84 : 1;
    const baseVec = { decision: 68, execution: 68, integration: 74, empathy: 74, resilience: 68 };

    if (stars.length > 0) {
      RADAR_KEYS.forEach((k) => {
        const avg = stars.reduce((sum, s) => {
          const info = MAJOR_STARS[s.name];
          const bDelta = BRIGHTNESS_SCORE_DELTA[s.brightness || ''] || 0;
          return sum + (info ? info.radar[k] + bDelta * 0.75 : 70);
        }, 0) / stars.length;
        baseVec[k] = avg * borrowFactor + (palace.isEmptyMajor ? 74 * (1 - borrowFactor) : 0);
      });
      if (palace.isEmptyMajor) {
        baseVec.integration += 5;
        baseVec.empathy += 4;
      }
    }

    // Apply minor star adjustments (weighted)
    palace.minorStars.forEach((s) => {
      const guide = MINOR_STARS_GUIDE[s.name];
      if (!guide || !guide.radarDelta) return;
      Object.entries(guide.radarDelta).forEach(([k, delta]) => {
        if (k in baseVec) baseVec[k] += delta * 1.15;
      });
    });

    // Apply natal mutagens in this palace
    [...palace.majorStars, ...palace.minorStars].forEach((s) => {
      if (s.mutagen === '祿') { baseVec.integration += 5; baseVec.empathy += 4; }
      if (s.mutagen === '權') { baseVec.decision += 6; baseVec.execution += 6; }
      if (s.mutagen === '科') { baseVec.empathy += 4; baseVec.resilience += 5; }
      if (s.mutagen === '忌') { baseVec.execution += 3; baseVec.resilience -= 3; }
    });

    RADAR_KEYS.forEach((k) => {
      acc[k] += baseVec[k] * w;
    });
    totalW += w;
  });

  const scores = {};
  RADAR_KEYS.forEach((k) => {
    scores[k] = clamp(acc[k] / (totalW || 1), 48, 96);
  });

  const sorted = RADAR_KEYS.map((k, i) => ({ key: k, label: RADAR_LABELS[i], value: scores[k] }))
    .sort((a, b) => b.value - a.value);

  return {
    scores,
    values: RADAR_KEYS.map((k) => scores[k]),
    labels: RADAR_LABELS,
    topTrait: sorted[0],
    lowestTrait: sorted[sorted.length - 1],
    formulaNotes: '加權結構：命宮 42% ＋ 身宮 18% ＋ 官祿宮 15% ＋ 財帛宮 15% ＋ 遷移宮 5% ＋ 福德宮 5%。空宮以對宮借星 84% 折算並附加適應整合加權；再疊加星曜亮度（廟 +7 ～ 陷 -5）、六吉六煞微調與本命四化（祿/權/科/忌）修正，正規化至 48–96 區間。',
  };
}

/**
 * Compute 6-Domain Yearly Energy scores and 12-Month Lunar Rhythm scores.
 */
export function computeHoroscopeMetrics(chart, horoscope) {
  const domainDefs = [
    { key: 'career', label: '事業推進', palaces: ['官祿', '遷移'] },
    { key: 'wealth', label: '財富金流', palaces: ['財帛', '兄弟'] },
    { key: 'relation', label: '人際合作', palaces: ['夫妻', '僕役'] },
    { key: 'reputation', label: '專業聲譽', palaces: ['父母', '命宮'] },
    { key: 'asset', label: '資產家庭', palaces: ['田宅', '子女'] },
    { key: 'wellness', label: '身心穩定', palaces: ['疾厄', '福德'] },
  ];

  const decPaths = horoscope.mutagenPaths.decadal || [];
  const yrPaths = horoscope.mutagenPaths.yearly || [];

  const scorePalace = (pIdx) => {
    const p = chart.palaces[pIdx];
    let s = 68;
    // Star brightness baseline
    p.effectiveMajorStars.forEach((st) => {
      s += (BRIGHTNESS_SCORE_DELTA[st.brightness || ''] || 0) * 0.9;
    });
    // Auspicious & malefic balance
    s += p.sixAuspicious.length * 3.5;
    s -= p.sixMalefic.length * 2.2;

    // Decadal & yearly roles emphasis
    const decRole = horoscope.palaceOverlays[pIdx].decadalCanonical;
    const yrRole = horoscope.palaceOverlays[pIdx].yearlyCanonical;
    if (yrRole === '命宮' || yrRole === '官祿' || yrRole === '財帛') s += 4;
    if (decRole === '命宮') s += 3;

    // Mutagens landing or clashing
    const applyMutagen = (paths, weight) => {
      paths.forEach((m) => {
        if (m.palaceIndex === pIdx) {
          if (m.type === '祿') s += 11 * weight;
          if (m.type === '權') s += 8 * weight;
          if (m.type === '科') s += 7 * weight;
          if (m.type === '忌') s -= 9 * weight;
        }
        if (m.clashPalaceIndex === pIdx && m.type === '忌') {
          s -= 6 * weight;
        }
      });
    };
    applyMutagen(decPaths, 0.55);
    applyMutagen(yrPaths, 1.0);
    return s;
  };

  const domains = domainDefs.map((d) => {
    const avg = d.palaces.reduce((sum, name) => {
      const p = chart.palaceByName[name];
      return sum + (p ? scorePalace(p.index) : 68);
    }, 0) / d.palaces.length;
    return { key: d.key, label: d.label, score: clamp(avg, 44, 96) };
  });

  // Evaluate 12 (or 13) lunar months
  const monthlyScores = (horoscope.monthlyList || []).map((m) => {
    const mLifeIdx = m.index;
    const mPalace = chart.palaces[mLifeIdx];
    let score = 68;

    mPalace.effectiveMajorStars.forEach((st) => {
      score += (BRIGHTNESS_SCORE_DELTA[st.brightness || ''] || 0) * 0.8;
    });
    score += mPalace.sixAuspicious.length * 3;
    score -= mPalace.sixMalefic.length * 2;

    // Yearly mutagen interaction on monthly life palace
    yrPaths.forEach((ym) => {
      if (ym.palaceIndex === mLifeIdx) {
        if (ym.type === '祿') score += 12;
        if (ym.type === '權') score += 9;
        if (ym.type === '科') score += 8;
        if (ym.type === '忌') score -= 10;
      }
      if (ym.clashPalaceIndex === mLifeIdx && ym.type === '忌') {
        score -= 7;
      }
    });

    // Monthly mutagen balance check (does month 祿/科 reinforce core palaces?)
    const monthLifeRole = m.palaceNames[mLifeIdx];
    const moMutagens = m.mutagen || [];
    const luStar = moMutagens[0];
    const jiStar = moMutagens[3];
    const yrLifeIdx = horoscope.activeYearly.index;
    if (luStar && chart.palaces[yrLifeIdx].effectiveMajorStars.some((st) => st.name === luStar)) score += 6;
    if (jiStar && chart.palaces[yrLifeIdx].effectiveMajorStars.some((st) => st.name === jiStar)) score -= 5;

    return {
      listIndex: m.listIndex,
      label: m.label,
      ganZhi: m.ganZhi,
      palaceTitle: mPalace.title,
      role: monthLifeRole,
      score: clamp(score, 45, 95),
    };
  });

  const sortedMo = [...monthlyScores].sort((a, b) => b.score - a.score);
  return {
    domains,
    monthlyScores,
    topMonths: sortedMo.slice(0, 3),
    cautionMonths: sortedMo.slice(-2).reverse(),
  };
}

/**
 * Helper to synthesize a rich 4-Layer Card HTML block.
 */
function renderFourLayerCard({ id = '', badge = '', headline = '', paragraphs = [], advice = [], evidenceHtml = '', defaultOpenEvidence = false }) {
  return `
    <article class="report-card print-avoid-break" ${id ? `id="${id}"` : ''}>
      ${badge ? `<div class="text-[0.72rem] font-semibold tracking-wider text-[var(--accent-primary-strong)] mb-2">${escapeHtml(badge)}</div>` : ''}
      <h3 class="font-serif-tc font-bold text-[1.16rem] sm:text-[1.24rem] leading-snug text-[var(--text-primary)] mb-3.5">${escapeHtml(headline)}</h3>
      <div class="report-prose">
        ${paragraphs.filter(Boolean).map((p) => `<p>${escapeHtml(p)}</p>`).join('')}
      </div>
      ${advice && advice.length ? `
        <div class="advice-list">
          <div class="text-[0.72rem] font-bold tracking-wider text-[var(--accent-primary-strong)] mb-0.5">具體行動建議</div>
          ${advice.slice(0, 3).map((item, idx) => `
            <div class="advice-item">
              <span class="advice-num">${idx + 1}</span>
              <span>${escapeHtml(item)}</span>
            </div>
          `).join('')}
        </div>
      ` : ''}
      ${evidenceHtml ? `
        <details class="evidence-details" ${defaultOpenEvidence ? 'open' : ''}>
          <summary><span class="chev">▸</span> 查看專業命理依據</summary>
          <div class="evidence-body">${evidenceHtml}</div>
        </details>
      ` : ''}
    </article>
  `;
}

/**
 * Synthesize star profile data for any palace (handles dual stars, single star, empty palace)
 * strictly scoped to an AdviceDomain: 'life' | 'career' | 'wealth' | 'relationship' | 'health'.
 */
function synthesizePalaceReading(chart, palace, domain = 'life') {
  const dKey = normalizeAdviceDomain(domain);
  const stars = palace.effectiveMajorStars;
  if (stars.length === 0) {
    return {
      combo: null,
      primaryStar: null,
      tags: ['彈性適應', '跨界整合', '環境共生'],
      headline: `具高度環境可塑性的${PALACE_ESSENCE[palace.name].modernDomain}`,
      mainText: EMPTY_PALACE_GUIDE[dKey] || EMPTY_PALACE_GUIDE.general,
      brightnessText: '',
      actions: EMPTY_PALACE_ACTIONS[dKey] || EMPTY_PALACE_ACTIONS.life,
    };
  }

  const s1 = MAJOR_STARS[stars[0].name];
  const s2 = stars[1] ? MAJOR_STARS[stars[1].name] : null;
  const combo = s2 ? getDualStarCombo(stars[0].name, stars[1].name) : null;
  const bucket1 = getBrightnessBucket(stars[0].brightness);
  const brightNote = s1 ? s1.brightness[bucket1] : '';

  if (combo) {
    const domainText = dKey === 'career'
      ? combo.career
      : dKey === 'wealth'
        ? combo.wealth
        : dKey === 'relationship'
          ? combo.relationship
          : dKey === 'health'
            ? (s2 ? `${s1.wellness} 同時疊加「${s2.name}」的身心節奏提醒：${s2.palaceBriefs['疾厄']}` : s1.wellness)
            : combo.persona;

    const scopedActions = getAdviceByDomain(combo, dKey);

    return {
      combo,
      primaryStar: s1,
      tags: combo.tags,
      headline: combo.headline,
      mainText: domainText,
      extraText: palace.isEmptyMajor ? `${EMPTY_PALACE_GUIDE[dKey] || EMPTY_PALACE_GUIDE.general}` : (s1.palaceBriefs[palace.name] || ''),
      brightnessText: `【星曜亮度狀態】${stars[0].name}（${stars[0].brightness || '平'}）：${brightNote}`,
      actions: scopedActions.length ? scopedActions : getAdviceByDomain(s1, dKey),
    };
  }

  const mainText = dKey === 'career'
    ? s1.career
    : dKey === 'wealth'
      ? s1.wealth
      : dKey === 'relationship'
        ? s1.relationship
        : dKey === 'health'
          ? s1.wellness
          : s1.persona;

  return {
    combo: null,
    primaryStar: s1,
    tags: s1.tags,
    headline: s1.essence,
    mainText,
    extraText: palace.isEmptyMajor ? EMPTY_PALACE_GUIDE[dKey] || EMPTY_PALACE_GUIDE.general : (s1.palaceBriefs[palace.name] || ''),
    brightnessText: `【星曜亮度狀態】${stars[0].name}（${stars[0].brightness || '平'}）：${brightNote}`,
    actions: getAdviceByDomain(s1, dKey),
  };
}

function getMinorModifiersText(palace) {
  if (!palace.minorStars || palace.minorStars.length === 0) return '';
  const highlights = palace.minorStars.slice(0, 3).map((s) => {
    const g = MINOR_STARS_GUIDE[s.name];
    if (!g) return '';
    return `同宮有「${s.name}」（${g.label}）：${g.modernTrait}${g.riskNote ? ` 提醒：${g.riskNote}` : ''}`;
  }).filter(Boolean);
  return highlights.join(' ');
}

function getNatalMutagenText(palace) {
  const muts = [...palace.majorStars, ...palace.minorStars].filter((s) => s.mutagen && MUTAGEN_PALACE_MATRIX[s.mutagen]);
  if (!muts.length) return '';
  return muts.map((s) => {
    const entry = MUTAGEN_PALACE_MATRIX[s.mutagen][palace.name];
    return entry ? `【四化焦點】「${s.name}化${s.mutagen}」落在${palace.title}：${entry.scene}` : '';
  }).filter(Boolean).join(' ');
}

/**
 * Detect palaces where >= 3 cross-layer mutagens (origin/decadal/yearly/monthly) converge.
 */
export function buildMultiMutagenConvergence(chart, horoscope) {
  if (!chart || !horoscope || horoscope.mode !== 'horoscope') return [];
  const scopeOrder = { origin: '本命', decadal: '大限', yearly: '流年', monthly: '流月' };
  const results = [];

  chart.palaces.forEach((p, idx) => {
    const overlay = horoscope.palaceOverlays[idx];
    if (!overlay || !overlay.mutagenBadges) return;
    const crossLayer = overlay.mutagenBadges.filter((b) => b.scope in scopeOrder);
    const distinctScopes = new Set(crossLayer.map((b) => b.scope));
    if (crossLayer.length < 3 || distinctScopes.size < 2) return;

    const hasLu = crossLayer.some((b) => b.type === '祿');
    const hasQuan = crossLayer.some((b) => b.type === '權');
    const hasKe = crossLayer.some((b) => b.type === '科');
    const hasJi = crossLayer.some((b) => b.type === '忌');

    let summary = '';
    if (hasJi && (hasLu || hasQuan)) {
      summary = '此宮同時匯聚「資源／推進（祿權）」與「壓力重校（忌）」，屬於高機會與高磨合並存的關鍵戰區——外部機會湧入極快，但必須同步建立合約、邊界與風險停損機制，才能將震盪轉化為長線跳板。';
    } else if (hasJi && !hasLu && !hasQuan) {
      summary = '多層級化忌與提醒訊號同步聚焦此處，代表本階段必須將「制度防呆、溝通覆核與保守緩衝」列為首要紀律；先穩住底盤，比急著加速擴張更能守住成果。';
    } else if (hasLu && hasQuan && hasKe) {
      summary = '祿、權、科三吉化交會同宮，形成極稀缺的資源＋主導＋聲譽共振窗口！只要能明確收斂目標並主動交付成果，容易在此領域取得超越預期的躍升。';
    } else {
      summary = '多個時間層級的正向動能集中於同一宮位，是本階段最值得主動投入心力、爭取舞台與放大長期影響力的焦點核心。';
    }

    const opp = chart.palaces[p.oppositeIndex];
    results.push({
      palaceIndex: idx,
      palaceTitle: p.title,
      clashPalaceTitle: opp ? opp.title : '',
      domain: PALACE_ESSENCE[p.name] ? PALACE_ESSENCE[p.name].modernDomain : '',
      count: crossLayer.length,
      badges: crossLayer.map((b) => ({
        ...b,
        scopeLabel: scopeOrder[b.scope],
      })),
      hasTension: hasJi,
      hasResonance: hasLu || hasQuan || hasKe,
      summary,
    });
  });

  return results.sort((a, b) => b.count - a.count);
}

/**
 * Build dynamic Monthly Tactical Card data when a lunar month is selected.
 */
export function buildMonthlyTacticalCard(chart, horoscope, metrics, annualDoItems = [], annualAvoidItems = []) {
  const mo = horoscope && horoscope.activeMonthly;
  if (!mo) return null;

  const moPaths = horoscope.mutagenPaths.monthly || [];
  const decPaths = horoscope.mutagenPaths.decadal || [];
  const yrPaths = horoscope.mutagenPaths.yearly || [];
  const scoreEntry = metrics && metrics.monthlyScores
    ? metrics.monthlyScores.find((m) => m.listIndex === mo.listIndex)
    : null;

  const roleLabels = {
    '祿': '月祿・機會點',
    '權': '月權・推進點',
    '科': '月科・貴人／口碑',
    '忌': '月忌・風險／防呆',
  };

  const mutagenTiles = ['祿', '權', '科', '忌'].map((mType) => {
    const m = moPaths.find((x) => x.type === mType);
    if (!m) return null;
    const mat = MUTAGEN_PALACE_MATRIX[mType] && MUTAGEN_PALACE_MATRIX[mType][m.roleCanonical || m.palaceName];
    return {
      type: mType,
      title: roleLabels[mType],
      starName: m.starName,
      palaceTitle: m.palaceTitle,
      roleCanonical: m.roleCanonical,
      clashPalaceTitle: m.clashPalaceTitle,
      brief: mat ? mat.headline : MUTAGEN_SHORT_MEANING[mType],
      action: mat ? mat.action : '',
    };
  }).filter(Boolean);

  // Detect same-palace or opposite-palace overlaps with decadal & yearly mutagens
  const overlapAlerts = [];
  const seenAlertKeys = new Set();
  const checkAgainst = [
    ...decPaths.map((x) => ({ ...x, layer: '大限' })),
    ...yrPaths.map((x) => ({ ...x, layer: '流年' })),
  ];

  moPaths.forEach((mm) => {
    checkAgainst.forEach((cm) => {
      const samePalace = mm.palaceIndex === cm.palaceIndex;
      const oppositeClash = mm.clashPalaceIndex === cm.palaceIndex;
      if (!samePalace && !oppositeClash) return;

      let kind = '';
      let severity = 'positive';
      let desc = '';

      if (mm.type === '忌' && cm.type === '忌') {
        kind = samePalace ? '雙忌疊加警示' : '雙忌對沖警示';
        severity = 'caution';
        desc = `月忌（${mm.starName}）與${cm.layer}化${cm.type}（${cm.starName}）於「${mm.palaceTitle}${oppositeClash ? ` ↔ ${cm.palaceTitle}` : ''}」產生強烈引動，本月涉及該領域的溝通、合約與情緒決策務必保留雙倍緩衝。`;
      } else if ((mm.type === '忌' && cm.type === '祿') || (mm.type === '祿' && cm.type === '忌')) {
        kind = samePalace ? '祿忌交戰提醒' : '祿忌對沖提醒';
        severity = 'caution';
        desc = `月${mm.type}（${mm.starName}）與${cm.layer}化${cm.type}（${cm.starName}）在「${mm.palaceTitle}${oppositeClash ? ` ↔ ${cm.palaceTitle}` : ''}」同時拉扯，代表機會來得快但也伴隨額外條件或消耗，先審核細節再承諾。`;
      } else if (mm.type === '祿' && cm.type === '祿' && samePalace) {
        kind = '雙祿共振順風';
        severity = 'positive';
        desc = `月祿（${mm.starName}）疊加${cm.layer}化${cm.type}（${cm.starName}）同照「${mm.palaceTitle}」，資源與貴人助力顯著放大，非常適合推進關鍵提案或變現合作。`;
      } else if (mm.type === '權' && cm.type === '權' && samePalace) {
        kind = '雙權加速推進';
        severity = 'positive';
        desc = `月權與${cm.layer}化${cm.type}同聚「${mm.palaceTitle}」，執行力與話語權拉滿，記得兼顧夥伴感受避免步伐過急。`;
      } else if (mm.type === '科' && (cm.type === '祿' || cm.type === '科') && samePalace) {
        kind = '吉化貴人護航';
        severity = 'positive';
        desc = `月科（${mm.starName}）匯聚${cm.layer}化${cm.type}於「${mm.palaceTitle}」，適合公開發表、建立口碑與尋求前輩背書。`;
      }

      if (!kind) return;
      const key = `${kind}:${mm.palaceIndex}:${cm.palaceIndex}:${cm.layer}`;
      if (seenAlertKeys.has(key)) return;
      seenAlertKeys.add(key);
      overlapAlerts.push({ kind, severity, desc });
    });
  });

  // Sort caution alerts first for clarity
  overlapAlerts.sort((a, b) => (a.severity === 'caution' ? -1 : 1) - (b.severity === 'caution' ? -1 : 1));

  // Build 3 unique monthly actions deduplicated against annual checklist
  const annualTexts = new Set([...annualDoItems, ...annualAvoidItems].map((x) => (x && x.title ? x.title.trim() : '')));
  const moLu = moPaths.find((x) => x.type === '祿');
  const moQuan = moPaths.find((x) => x.type === '權');
  const moJi = moPaths.find((x) => x.type === '忌');
  const moLifeEssence = PALACE_ESSENCE[mo.lifePalaceName] || PALACE_ESSENCE['命宮'];

  const actionCandidates = [
    `本月重心圍繞「${moLifeEssence.modernDomain}」（本命${mo.lifePalaceTitle}疊流年${mo.yearlyRoleTitle}），可為此領域訂出一個月底前可驗收的小里程碑。`,
    moLu ? `順應月祿落入「${moLu.palaceTitle}（月${moLu.roleCanonical}）」，主動預約相關洽談、分享或資源交換，把握本月順風口。` : null,
    moQuan ? `善用月權落入「${moQuan.palaceTitle}（月${moQuan.roleCanonical}）」，集中火力推進最需拍板的難題。` : null,
    moJi ? `對月忌所在「${moJi.palaceTitle}（對沖${moJi.clashPalaceTitle}）」啟動本月防呆清單：重要訊息與金額先二次覆核，降低臨時返工。` : null,
    `配合 ${mo.ganZhi} 月節奏，月底留出 20 分鐘覆盤本月現金流與精力分配，決定下月加減碼方向。`,
  ].filter(Boolean);

  const actions = [];
  const used = new Set();
  for (const item of actionCandidates) {
    if (annualTexts.has(item.trim()) || used.has(item.trim())) continue;
    used.add(item.trim());
    actions.push(item);
    if (actions.length >= 3) break;
  }

  return {
    listIndex: mo.listIndex,
    label: mo.label,
    ganZhi: mo.ganZhi,
    lifePalaceTitle: mo.lifePalaceTitle,
    yearlyRoleTitle: mo.yearlyRoleTitle,
    title: `農曆${mo.label}（${mo.ganZhi}）｜流月命宮：本命${mo.lifePalaceTitle}（疊流年${mo.yearlyRoleTitle}）`,
    score: scoreEntry ? scoreEntry.score : null,
    mutagenTiles,
    overlapAlerts: overlapAlerts.slice(0, 3),
    actions,
  };
}

/**
 * Build lightweight Daily Tactical Briefing Card data when a daily date is selected.
 */
export function buildDailyTacticalCard(chart, horoscope) {
  const dy = horoscope && horoscope.activeDaily;
  if (!dy) return null;

  const dyPaths = horoscope.mutagenPaths.daily || [];
  const dyLu = dyPaths.find((x) => x.type === '祿');
  const dyQuan = dyPaths.find((x) => x.type === '權');
  const dyKe = dyPaths.find((x) => x.type === '科');
  const dyJi = dyPaths.find((x) => x.type === '忌');

  const lifeTactic = DAILY_PALACE_TACTICS[dy.lifePalaceName] || DAILY_PALACE_TACTICS['命宮'];
  const luTactic = dyLu ? DAILY_PALACE_TACTICS[dyLu.palaceName] : null;
  const jiTactic = dyJi ? DAILY_PALACE_TACTICS[dyJi.palaceName] : null;

  const doList = [];
  const avoidList = [];
  const addUnique = (arr, txt) => {
    if (txt && !arr.includes(txt)) arr.push(txt);
  };

  addUnique(doList, luTactic ? `順著日祿（${dyLu.palaceTitle}）：${luTactic.doTip}` : lifeTactic.doTip);
  addUnique(doList, lifeTactic.doTip);
  if (doList.length < 2) {
    addUnique(doList, '把最需專注的溝通或文件核對集中於上午完成，預留傍晚彈性緩衝。');
  }

  addUnique(avoidList, jiTactic ? `留心日忌（${dyJi.palaceTitle}）：${jiTactic.avoidTip}` : lifeTactic.avoidTip);
  addUnique(avoidList, lifeTactic.avoidTip);
  if (avoidList.length < 2) {
    addUnique(avoidList, '避免在情緒波動或資訊未核實前倉促承諾重要金錢或合約事項。');
  }

  return {
    dateStr: dy.dateStr,
    shortMd: dy.shortMd,
    lunarLabel: dy.lunarLabel,
    ganZhi: dy.ganZhi,
    lifePalaceTitle: dy.lifePalaceTitle,
    title: `${dy.dateStr}（${dy.lunarLabel}・${dy.ganZhi}日）｜流日命宮：本命${dy.lifePalaceTitle}`,
    tone: lifeTactic.tone,
    focusMutagens: [dyLu, dyJi, dyQuan, dyKe].filter(Boolean).map((m) => ({
      type: m.type,
      label: m.label,
      starName: m.starName,
      palaceTitle: m.palaceTitle,
      clashPalaceTitle: m.clashPalaceTitle,
    })),
    doList: doList.slice(0, 2),
    avoidList: avoidList.slice(0, 2),
  };
}

/**
 * Build complete narrative dataset (reused by both Web Report and PNG Summary Poster).
 */
export function buildReportData(chart, horoscope) {
  const life = chart.palaceByName['命宮'];
  const career = chart.palaceByName['官祿'];
  const wealth = chart.palaceByName['財帛'];
  const spouse = chart.palaceByName['夫妻'];
  const health = chart.palaceByName['疾厄'];
  const mental = chart.palaceByName['福德'];
  const property = chart.palaceByName['田宅'];
  const friends = chart.palaceByName['僕役'];
  const travel = chart.palaceByName['遷移'];

  const radar = computeTraitRadar(chart);
  const metrics = computeHoroscopeMetrics(chart, horoscope);

  const lifeRead = synthesizePalaceReading(chart, life, 'life');
  const careerRead = synthesizePalaceReading(chart, career, 'career');
  const wealthRead = synthesizePalaceReading(chart, wealth, 'wealth');
  const spouseRead = synthesizePalaceReading(chart, spouse, 'relationship');
  const healthRead = synthesizePalaceReading(chart, health, 'health');

  // Dynamic natal mutagen accent for headline/advice
  const lifeMut = [...life.majorStars, ...life.minorStars].find((s) => s.mutagen);
  const careerMut = [...career.majorStars, ...career.minorStars].find((s) => s.mutagen);
  const wealthMut = [...wealth.majorStars, ...wealth.minorStars].find((s) => s.mutagen);
  const spouseMut = [...spouse.majorStars, ...spouse.minorStars].find((s) => s.mutagen);

  // Build 4 core dimension cards
  const dimensions = [
    {
      id: 'dim-career',
      badge: '第二章・職涯與發展賽道（官祿宮 × 命遷線）',
      headline: careerMut && MUTAGEN_PALACE_MATRIX[careerMut.mutagen]['官祿']
        ? `${MUTAGEN_PALACE_MATRIX[careerMut.mutagen]['官祿'].headline}`
        : careerRead.headline,
      paragraphs: [
        careerRead.mainText,
        `搭配外部遷移宮（${travel.title}・${travel.effectiveMajorStars.map((s) => s.name).join('、') || '空宮'}）氣場：${travel.effectiveMajorStars[0] && MAJOR_STARS[travel.effectiveMajorStars[0].name] ? MAJOR_STARS[travel.effectiveMajorStars[0].name].palaceBriefs['遷移'] : '跨領域適應力佳。'}`,
        getNatalMutagenText(career) || getMinorModifiersText(career),
      ].filter(Boolean),
      advice: [
        ...careerRead.actions.slice(0, 2),
        career.sixMalefic.length
          ? `官祿宮帶有${career.sixMalefic.map((s) => s.name).join('、')}，建議用明確專案里程碑與外部協作制度平衡高強度或非典型思路。`
          : `定期將職涯戰果整理成可跨部門傳遞的代表作案例，穩健放大長期議價權。`,
      ],
      evidenceHtml: buildPalaceEvidence(chart, career, horoscope, true),
    },
    {
      id: 'dim-wealth',
      badge: '第二章・財富與金流節奏（財帛宮 × 福德／田宅）',
      headline: wealthMut && MUTAGEN_PALACE_MATRIX[wealthMut.mutagen]['財帛']
        ? MUTAGEN_PALACE_MATRIX[wealthMut.mutagen]['財帛'].headline
        : wealthRead.headline,
      paragraphs: [
        wealthRead.mainText,
        `資產留存與蓄水池觀察（田宅宮・${property.effectiveMajorStars.map((s) => s.name).join('、') || '空宮'}）：${property.effectiveMajorStars[0] && MAJOR_STARS[property.effectiveMajorStars[0].name] ? MAJOR_STARS[property.effectiveMajorStars[0].name].palaceBriefs['田宅'] : '資產配置重在紀律化定期累積。'} 內在消費心態（福德宮）：${mental.effectiveMajorStars[0] && MAJOR_STARS[mental.effectiveMajorStars[0].name] ? MAJOR_STARS[mental.effectiveMajorStars[0].name].palaceBriefs['福德'] : '消費傾向隨當下心境波動。'}`,
        getNatalMutagenText(wealth) || getMinorModifiersText(wealth),
      ].filter(Boolean),
      advice: [
        ...wealthRead.actions.slice(0, 2),
        `採「進財即分流」架構：將收入按比例自動轉入安全現金墊與長期複利部位，降低情緒波動影響。`,
      ],
      evidenceHtml: `${buildPalaceEvidence(chart, wealth, horoscope, true)}<br/>連動參考：田宅宮（${property.ganZhi}）${property.effectiveMajorStars.map(formatStarEvidence).join('、') || '空宮'}；福德宮（${mental.ganZhi}）${mental.effectiveMajorStars.map(formatStarEvidence).join('、') || '空宮'}`,
    },
    {
      id: 'dim-relationship',
      badge: '第二章・人際與親密關係（夫妻宮 × 僕役／兄弟）',
      headline: spouseMut && MUTAGEN_PALACE_MATRIX[spouseMut.mutagen]['夫妻']
        ? MUTAGEN_PALACE_MATRIX[spouseMut.mutagen]['夫妻'].headline
        : spouse.isEmptyMajor
          ? `感情具高適應彈性，伴侶特質與你的事業圈價值高度共振`
          : spouseRead.headline,
      paragraphs: [
        spouse.isEmptyMajor
          ? `${EMPTY_PALACE_GUIDE.relationship} 本盤借入對宮「${spouse.borrowedMajorStars.map((s) => s.name).join('＋')}」能量：${spouseRead.mainText}`
          : spouseRead.mainText,
        `社群與朋友互動底色（僕役宮）：${friends.effectiveMajorStars[0] && MAJOR_STARS[friends.effectiveMajorStars[0].name] ? MAJOR_STARS[friends.effectiveMajorStars[0].name].palaceBriefs['僕役'] : '朋友互動講究尊重與明確邊界。'}`,
        getNatalMutagenText(spouse) || getMinorModifiersText(spouse),
      ].filter(Boolean),
      advice: [
        ...spouseRead.actions.slice(0, 2),
        spouse.isEmptyMajor
          ? `留意別讓工作忙碌擠壓伴侶相處品質，主動約定專屬彼此的深度對話與陪伴時段。`
          : `區分「可交心的核心盟友」與「單純消耗情緒的無效社交」，定期幫人際圈做溫柔的斷捨離。`,
      ],
      evidenceHtml: `${buildPalaceEvidence(chart, spouse, horoscope, true)}<br/>連動參考：僕役宮（${friends.ganZhi}）${friends.effectiveMajorStars.map(formatStarEvidence).join('、') || '空宮'}`,
    },
    {
      id: 'dim-wellness',
      badge: '第二章・身心節律與壓力盲點（疾厄宮 × 福德宮）',
      headline: healthRead.primaryStar
        ? `留意「${healthRead.primaryStar.archetype}」型壓力累積，定期關機修復比硬撐效率更高`
        : `身心與環境氛圍高度連動，穩固作息是你最好的能量底盤`,
      paragraphs: [
        healthRead.mainText,
        `內在精神耗能觀察（福德宮・${mental.effectiveMajorStars.map((s) => s.name).join('、') || '空宮'}）：${mental.effectiveMajorStars[0] && MAJOR_STARS[mental.effectiveMajorStars[0].name] ? MAJOR_STARS[mental.effectiveMajorStars[0].name].wellness : EMPTY_PALACE_GUIDE.wellness}`,
        getNatalMutagenText(health) || getNatalMutagenText(mental) || getMinorModifiersText(health),
      ].filter(Boolean),
      advice: [
        ...healthRead.actions.slice(0, 2),
        `設定每週一次「完全無目標的修復時段」，提早釋放神經張力而非等身體發出疼痛訊號才休息。`,
      ],
      evidenceHtml: `${buildPalaceEvidence(chart, health, horoscope, true)}<br/>連動參考：福德宮（${mental.ganZhi}）${mental.effectiveMajorStars.map(formatStarEvidence).join('、') || '空宮'}`,
    },
  ];

  // Chapter 3: Active Decadal x Yearly Strategy
  const dec = horoscope.activeDecadal;
  const yr = horoscope.activeYearly;
  const decTheme = DECADE_STAGE_THEMES[dec.palaceName] || DECADE_STAGE_THEMES['命宮'];
  const yrLu = horoscope.mutagenPaths.yearly.find((m) => m.type === '祿');
  const yrQuan = horoscope.mutagenPaths.yearly.find((m) => m.type === '權');
  const yrKe = horoscope.mutagenPaths.yearly.find((m) => m.type === '科');
  const yrJi = horoscope.mutagenPaths.yearly.find((m) => m.type === '忌');
  const decLu = horoscope.mutagenPaths.decadal.find((m) => m.type === '祿');
  const decJi = horoscope.mutagenPaths.decadal.find((m) => m.type === '忌');

  const yrLuGuide = yrLu ? MUTAGEN_PALACE_MATRIX['祿'][yrLu.roleCanonical || yrLu.palaceName] : null;
  const yrQuanGuide = yrQuan ? MUTAGEN_PALACE_MATRIX['權'][yrQuan.roleCanonical || yrQuan.palaceName] : null;
  const yrKeGuide = yrKe ? MUTAGEN_PALACE_MATRIX['科'][yrKe.roleCanonical || yrKe.palaceName] : null;
  const yrJiGuide = yrJi ? MUTAGEN_PALACE_MATRIX['忌'][yrJi.roleCanonical || yrJi.palaceName] : null;

  const topMonthNames = metrics.topMonths.map((m) => `${m.label}(${m.score}分)`).join('、');
  const cautionMonthNames = metrics.cautionMonths.map((m) => `${m.label}(${m.score}分)`).join('、');

  const horoscopeCards = {
    overview: {
      badge: `第三章・${dec.ganZhi}大限（${dec.ageRange[0]}–${dec.ageRange[1]}歲）× ${yr.year} ${yr.ganZhi}流年（${yr.age}歲）`,
      headline: `十年主題「${decTheme.title}」，${yr.year} 年重心推進至「${formatPalaceTitle(yr.lifePalaceName)}」領域`,
      paragraphs: [
        `你目前正處於人生的「${dec.ganZhi}大限」（${dec.yearRange[0]}–${dec.yearRange[1]}），大限命宮落在本命${dec.palaceTitle}。這十年的底層劇本是：${decTheme.focus} ${decTheme.strategy}`,
        `聚焦到 ${yr.year} ${yr.ganZhi}流年（虛歲 ${yr.age} 歲），流年命宮走到本命${yr.lifePalaceTitle}，意味著今年你對「${PALACE_ESSENCE[yr.lifePalaceName].modernDomain}」會有特別鮮明的體感與行動機會。${decLu ? `大限化祿（${decLu.starName}）在${decLu.palaceTitle}持續提供背景順風，` : ''}${yrLu ? `搭配今年流祿（${yrLu.starName}）點亮${yrLu.palaceTitle}（流年${yrLu.roleCanonical}），讓你能更容易看見具體資源與出口。` : ''}`,
      ],
      advice: [
        `對齊十年大週期方向：${decTheme.strategy}`,
        `今年把核心心力聚焦於「${PALACE_ESSENCE[yr.lifePalaceName].modernDomain}」，並預留年度覆盤節點追蹤進展。`,
        `依下方十二流月節律曲線，提前在能量高峰月份排進重要發表、洽談或簽約。`,
      ],
      evidenceHtml: `大限：${dec.ganZhi}限（${dec.palaceTitle}）四化：${horoscope.mutagenPaths.decadal.map((m) => `${m.starName}${m.label}→${m.palaceTitle}`).join('、')}<br/>流年：${yr.year} ${yr.ganZhi}年（流命落${yr.lifePalaceTitle}）四化：${horoscope.mutagenPaths.yearly.map((m) => `${m.starName}${m.label}→${m.palaceTitle}(${m.roleName})`).join('、')}`,
    },
    opportunity: {
      badge: `第三章・${yr.year} 年最有利的機會窗口`,
      headline: yrLuGuide ? `${yr.year} 紅利聚焦在「${yrLu.palaceTitle} × 流年${yrLu.roleCanonical}」：${yrLuGuide.headline}` : `${yr.year} 把握高能量流月順勢推進關鍵成果`,
      paragraphs: [
        yrLuGuide ? `【化祿機會點・${yrLu.starName}流祿入${yrLu.palaceTitle}（${yrLu.roleName}）】${yrLuGuide.scene}` : '',
        yrQuanGuide ? `【行動推進點・${yrQuan.starName}流權入${yrQuan.palaceTitle}（${yrQuan.roleName}）】${yrQuanGuide.scene}` : '',
        yrKeGuide ? `【口碑與貴人點・${yrKe.starName}流科入${yrKe.palaceTitle}（${yrKe.roleName}）】${yrKeGuide.scene}` : '',
        `綜合流年四化與月盤節律推算，${yr.year} 年能量最順暢的高光月份依序為：農曆 ${topMonthNames}。非常適合把產品上線、升遷提案、商業合作或重要學習投資安排在這些窗口期。`,
      ].filter(Boolean),
      advice: [
        yrLuGuide ? yrLuGuide.action : '主動把握今年最順手的資源管道放大成果。',
        yrKeGuide ? yrKeGuide.action : '把年度成果整理為可視化案例，爭取更高能見度。',
        `重要里程碑優先排入農曆 ${metrics.topMonths.map((m) => m.label).join('、')}，順勢而為事半功倍。`,
      ],
      evidenceHtml: `機會星曜引動：${[yrLu, yrQuan, yrKe].filter(Boolean).map((m) => `${m.starName}${m.label}→${m.palaceTitle}（流年${m.roleCanonical}）`).join('｜')}`,
    },
    risk: {
      badge: `第三章・${yr.year} 年需保守防守的壓力熱區`,
      headline: yrJiGuide ? `今年將「${yrJi.palaceTitle} × 流年${yrJi.roleCanonical}」列為風險控管重點：先穩底盤再求擴張` : `提前替壓力月份設立緩衝，讓整體節奏保持平穩`,
      paragraphs: [
        yrJiGuide ? `【流年化忌課題・${yrJi.starName}流忌入${yrJi.palaceTitle}（${yrJi.roleName}），對沖${yrJi.clashPalaceTitle}】${yrJiGuide.scene}` : '',
        decJi ? `同時留意十年背景課題——大限化忌（${decJi.starName}）落在${decJi.palaceTitle}（對沖${decJi.clashPalaceTitle}）。這不是厄運，而是提醒你在此領域最需要建立 SOP 防呆機制與長期耐心，減少情緒化反應。` : '',
        `在月度節律上，農曆 ${cautionMonthNames} 相對屬於能量較收斂、易有行程反覆或心理內耗的整備期；建議將這兩個月定位為「內部檢修、健康休養與風險複核月」，避免倉促啟動高槓桿決策。`,
      ].filter(Boolean),
      advice: [
        yrJiGuide ? yrJiGuide.action : '遇事放慢半拍核對條款與細節，降低失誤率。',
        `在對沖的「${yrJi ? yrJi.clashPalaceTitle : '核心'}」相關決定中，預留 20% 時間與資金緩衝墊。`,
        `農曆 ${metrics.cautionMonths.map((m) => m.label).join('、')} 宜守不宜攻，多安排休養與制度整理。`,
      ],
      evidenceHtml: `防守與沖宮引動：流年${yrJi ? `${yrJi.starName}流忌入${yrJi.palaceTitle}、沖${yrJi.clashPalaceTitle}` : '無'}${decJi ? `；大限${decJi.starName}大忌入${decJi.palaceTitle}、沖${decJi.clashPalaceTitle}` : ''}`,
    },
  };

  // Chapter 4: Annual Action Checklist (3 Unique Do's / 3 Unique Avoid's with smart overlap merging)
  const formatRoleTag = (m) => {
    if (!m) return '';
    return m.roleCanonical && m.roleCanonical !== m.palaceName
      ? `${m.palaceTitle} / 流${m.roleCanonical}`
      : m.palaceTitle;
  };

  const dedupeChecklist = (candidates, maxCount = 3) => {
    const picked = [];
    const seen = new Map();
    for (const item of candidates) {
      if (!item || !item.title) continue;
      const key = item.title.trim();
      if (seen.has(key)) {
        // Merge tag on overlap so dual-activation feels insightful instead of duplicated
        const existing = seen.get(key);
        if (item.mergeLabel && !existing.tag.includes(item.mergeLabel)) {
          existing.tag = `雙重引動強化・${existing.tag} × ${item.mergeLabel}`;
        }
        continue;
      }
      const entry = { title: key, tag: item.tag };
      seen.set(key, entry);
      picked.push(entry);
      if (picked.length >= maxCount) break;
    }
    return picked;
  };

  const topMonthLabel = metrics.topMonths[0] ? metrics.topMonths[0].label : '上半年';
  const topDomain = [...metrics.domains].sort((a, b) => b.score - a.score)[0];
  const yrLuNatalGuide = yrLu ? MUTAGEN_PALACE_MATRIX['祿'][yrLu.palaceName] : null;
  const decLuGuide = decLu ? MUTAGEN_PALACE_MATRIX['祿'][decLu.palaceName] : null;
  const yrQuanNatalGuide = yrQuan ? MUTAGEN_PALACE_MATRIX['權'][yrQuan.palaceName] : null;
  const yrKeNatalGuide = yrKe ? MUTAGEN_PALACE_MATRIX['科'][yrKe.palaceName] : null;

  const doCandidates = [
    yrLuGuide ? { title: yrLuGuide.doItem, tag: `把握流祿・${formatRoleTag(yrLu)}（宜${topMonthLabel}）`, mergeLabel: `流祿${yrLu.palaceName}` } : null,
    yrQuanGuide ? { title: yrQuanGuide.doItem, tag: `善用流權・${formatRoleTag(yrQuan)}`, mergeLabel: `流權${yrQuan.palaceName}` } : null,
    yrKeGuide ? { title: yrKeGuide.doItem, tag: `放大流科・${formatRoleTag(yrKe)}`, mergeLabel: `流科${yrKe.palaceName}` } : null,
    yrLuNatalGuide ? { title: yrLuNatalGuide.doItem, tag: `本命宮位呼應・${yrLu.palaceTitle}` } : null,
    yrQuanNatalGuide ? { title: yrQuanNatalGuide.doItem, tag: `實力落點・${yrQuan.palaceTitle}` } : null,
    yrKeNatalGuide ? { title: yrKeNatalGuide.doItem, tag: `口碑落點・${yrKe.palaceTitle}` } : null,
    decLuGuide ? { title: decLuGuide.doItem, tag: `大限順風・${decLu.palaceTitle}` } : null,
    topDomain ? { title: `將年度核心資源優先投入「${topDomain.label}」領域，並在農曆 ${metrics.topMonths.map((m) => m.label).join('、')} 推動關鍵里程碑。`, tag: `年度優勢窗口・${topDomain.label}` } : null,
    { title: '每季固定進行一次目標與現金流覆盤，及早鎖住階段成果。', tag: '紀律習慣・長期複利' },
  ];

  const yrJiNatalGuide = yrJi ? MUTAGEN_PALACE_MATRIX['忌'][yrJi.palaceName] : null;
  const yrJiClashCanonical = yrJi && chart.palaces[yrJi.clashPalaceIndex] ? chart.palaces[yrJi.clashPalaceIndex].name : null;
  const yrJiClashGuide = yrJiClashCanonical ? MUTAGEN_PALACE_MATRIX['忌'][yrJiClashCanonical] : null;

  const avoidCandidates = [
    yrJiGuide ? { title: yrJiGuide.avoidItem, tag: `防範流忌・${formatRoleTag(yrJi)}（沖${yrJi.clashPalaceTitle}）`, mergeLabel: `流忌${yrJi.palaceName}` } : null,
    decJi && MUTAGEN_PALACE_MATRIX['忌'][decJi.palaceName]
      ? { title: MUTAGEN_PALACE_MATRIX['忌'][decJi.palaceName].avoidItem, tag: `大限底層提醒・${decJi.palaceTitle}`, mergeLabel: `大限忌${decJi.palaceName}` }
      : null,
    yrJiNatalGuide ? { title: yrJiNatalGuide.avoidItem, tag: `本命宮位防守・${yrJi.palaceTitle}`, mergeLabel: `本命${yrJi.palaceName}` } : null,
    yrJiClashGuide ? { title: yrJiClashGuide.avoidItem, tag: `沖宮防線・${yrJi.clashPalaceTitle}` } : null,
    { title: `在能量較收斂的農曆 ${metrics.cautionMonths.map((m) => m.label).join('、')} 強行擴張戰線或忽略身體警訊。`, tag: '節律提醒・守成整備' },
    { title: '在高壓疲憊或情緒最高點時，未經 24 小時冷靜期就簽署重大合約或投入高槓桿。', tag: '情緒防呆・冷靜緩衝' },
    { title: '因礙於情面或怕錯過短期熱潮，而忽略書面邊界與現金流安全墊。', tag: '邊界控管・財務防線' },
  ];

  const doItems = dedupeChecklist(doCandidates, 3);
  const avoidItems = dedupeChecklist(avoidCandidates, 3);
  const convergenceAlerts = buildMultiMutagenConvergence(chart, horoscope);
  const monthlyTactics = buildMonthlyTacticalCard(chart, horoscope, metrics, doItems, avoidItems);
  const dailyTactics = buildDailyTacticalCard(chart, horoscope);

  return {
    radar,
    metrics,
    lifeRead,
    lifeMut,
    convergenceAlerts,
    monthlyTactics,
    dailyTactics,
    coreCard: {
      badge: '第一章・命格核心畫像總論',
      headline: lifeMut && MUTAGEN_PALACE_MATRIX[lifeMut.mutagen]['命宮']
        ? `${lifeRead.headline} — 疊加「${lifeMut.name}化${lifeMut.mutagen}」驅動力`
        : lifeRead.headline,
      paragraphs: [
        lifeRead.mainText,
        lifeRead.brightnessText,
        getNatalMutagenText(life) || getMinorModifiersText(life),
      ].filter(Boolean),
      advice: lifeRead.actions.slice(0, 3),
      evidenceHtml: buildPalaceEvidence(chart, life, horoscope, true),
    },
    dimensions,
    horoscopeCards,
    doItems: doItems.slice(0, 3),
    avoidItems: avoidItems.slice(0, 3),
  };
}

/**
 * Safe minimal Markdown-to-HTML renderer (escapes HTML first to eliminate XSS risk).
 */
export function renderSafeMarkdown(mdText) {
  const escaped = escapeHtml(String(mdText || ''));
  const lines = escaped.split(/\r?\n/);
  const out = [];
  let inList = false;
  let inTable = false;

  const formatInline = (text) => text
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded bg-[var(--bg-secondary)] text-[var(--accent-primary-strong)] text-[0.82em]">$1</code>');

  const closeList = () => { if (inList) { out.push('</ul>'); inList = false; } };
  const closeTable = () => { if (inTable) { out.push('</tbody></table></div>'); inTable = false; } };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) {
      closeList();
      closeTable();
      continue;
    }
    if (/^---+$/.test(line)) {
      closeList(); closeTable();
      out.push('<hr class="my-4 border-[var(--border-card)]" />');
      continue;
    }
    if (line.startsWith('|') && line.endsWith('|')) {
      closeList();
      const cells = line.slice(1, -1).split('|').map((c) => c.trim());
      if (cells.every((c) => /^[-: ]+$/.test(c))) continue;
      if (!inTable) {
        out.push('<div class="data-table-wrap my-3"><table><thead><tr>' + cells.map((c) => `<th>${formatInline(c)}</th>`).join('') + '</tr></thead><tbody>');
        inTable = true;
      } else {
        out.push('<tr>' + cells.map((c) => `<td>${formatInline(c)}</td>`).join('') + '</tr>');
      }
      continue;
    }
    closeTable();
    if (line.startsWith('### ')) { closeList(); out.push(`<h4>${formatInline(line.slice(4))}</h4>`); continue; }
    if (line.startsWith('## ')) { closeList(); out.push(`<h3>${formatInline(line.slice(3))}</h3>`); continue; }
    if (line.startsWith('# ')) { closeList(); out.push(`<h2>${formatInline(line.slice(2))}</h2>`); continue; }
    if (line.startsWith('&gt; ')) { closeList(); out.push(`<blockquote>${formatInline(line.slice(5))}</blockquote>`); continue; }
    if (/^[-*•]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      if (!inList) { out.push('<ul>'); inList = true; }
      out.push(`<li>${formatInline(line.replace(/^([-*•]|\d+\.)\s+/, ''))}</li>`);
      continue;
    }
    closeList();
    out.push(`<p>${formatInline(line)}</p>`);
  }
  closeList();
  closeTable();
  return out.join('\n');
}

function loadByokConfig() {
  let saved = {};
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(BYOK_STORAGE_KEY);
      if (raw) saved = JSON.parse(raw) || {};
    }
  } catch {
    saved = {};
  }
  let sessionKey = '';
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionKey = sessionStorage.getItem(BYOK_SESSION_KEY) || '';
    }
  } catch {
    sessionKey = '';
  }
  const rememberLocal = Boolean(saved.rememberLocal);
  return {
    provider: saved.provider || 'gemini',
    model: saved.model || 'gemini-2.5-flash',
    endpoint: saved.endpoint || 'http://localhost:11434/v1/chat/completions',
    rememberLocal,
    apiKey: rememberLocal ? (saved.apiKey || sessionKey) : sessionKey,
  };
}

function saveByokConfig(cfg) {
  const rememberLocal = Boolean(cfg.rememberLocal);
  try {
    if (typeof sessionStorage !== 'undefined') {
      if (cfg.apiKey) {
        sessionStorage.setItem(BYOK_SESSION_KEY, cfg.apiKey);
      } else {
        sessionStorage.removeItem(BYOK_SESSION_KEY);
      }
    }
  } catch {
    // ignore
  }
  try {
    if (typeof localStorage !== 'undefined') {
      // Never persist API key to localStorage unless user explicitly opts in
      const toPersist = {
        provider: cfg.provider || 'gemini',
        model: cfg.model || 'gemini-2.5-flash',
        endpoint: cfg.endpoint || 'http://localhost:11434/v1/chat/completions',
        rememberLocal,
        apiKey: rememberLocal ? (cfg.apiKey || '') : '',
      };
      localStorage.setItem(BYOK_STORAGE_KEY, JSON.stringify(toPersist));
    }
  } catch {
    // ignore
  }
}

const PROBLEM_SCENARIOS = [
  {
    id: 'career',
    label: '今年適合轉職嗎？',
    palace: '官祿',
    section: '#dim-career',
    focusHint: '已為你鎖定「官祿宮」與職涯發展賽道，建議一併對照第三章年度機會窗口。',
    promptTemplate: (yr) => `聚焦問題：「${yr} 年是否適合轉職、創業或調整職涯賽道？」請交叉分析官祿宮、命宮、遷移宮、大限官祿與 ${yr} 流年四化，並給出時機窗口與具體停看聽建議。`,
  },
  {
    id: 'wealth',
    label: '財運與破口在哪？',
    palace: '財帛',
    section: '#dim-wealth',
    focusHint: '已為你鎖定「財帛宮」與財富金流節奏，重點觀察進財方式、資產留存與防漏守則。',
    promptTemplate: (yr) => `聚焦問題：「我的財運優勢與財務破口在哪裡？」請交叉分析財帛宮、田宅宮、兄弟宮、福德宮與 ${yr} 流年祿忌沖照，並給出現金流防線與資產配置建議。`,
  },
  {
    id: 'relationship',
    label: '感情與伴侶動向',
    palace: '夫妻',
    section: '#dim-relationship',
    focusHint: '已為你鎖定「夫妻宮」與親密關係互動模式，留意溝通邊界與空宮借星特質。',
    promptTemplate: (yr) => `聚焦問題：「我的感情互動盲點與 ${yr} 年伴侶／關係動向為何？」請交叉分析夫妻宮（含借星）、福德宮、子女宮與流年四化，提供溫暖具體的相處建議。`,
  },
  {
    id: 'network',
    label: '人際與貴人運',
    palace: '僕役',
    section: '#dim-relationship',
    focusHint: '已為你鎖定「僕役宮」與人脈協作圈層，辨識可互補的核心盟友與消耗邊界。',
    promptTemplate: (yr) => `聚焦問題：「我的貴人運、團隊協作與 ${yr} 年人際邊界該怎麼拿捏？」請交叉分析僕役宮、兄弟宮、遷移宮與流年化祿／化科／化忌落點，給出具體互動策略。`,
  },
  {
    id: 'health',
    label: '身心健康節律',
    palace: '疾厄',
    section: '#dim-wellness',
    focusHint: '已為你鎖定「疾厄宮」與壓力修復節律，提早察覺身體發出的過勞預警訊號。',
    promptTemplate: (yr) => `聚焦問題：「我的身心壓力盲點與 ${yr} 年作息保養節律為何？」請交叉分析疾厄宮、福德宮與流年四化沖照，給出溫和且可執行的修復與運動建議（絕不恐嚇或取代醫療診斷）。`,
  },
];

export class ReportEngine {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.cb = callbacks;
    this.charts = {};
    this.allEvidenceOpen = false;
    this.checkedItems = new Set();
    this.aiOutputMarkdown = '';
    this.aiLoading = false;
    this.aiError = '';
    this.aiTestStatus = '';
    this.aiFocusCustomEdited = false;
    this.aiFocus = '';
    this.chart = null;
    this.horoscope = null;
    this.reportData = null;
    this.theme = 'dark';
    this.isPrintMode = false;
    this._savedPrintExpandStates = null;

    // Bind native browser print lifecycle (Ctrl+P and window.print())
    this._handleBeforePrint = () => this.enterPrintMode();
    this._handleAfterPrint = () => this.exitPrintMode();
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('beforeprint', this._handleBeforePrint);
      window.addEventListener('afterprint', this._handleAfterPrint);
    }
  }

  _getChartPalette(theme, forPrint = false) {
    const isLight = forPrint || theme === 'light';
    if (forPrint) {
      return {
        isLight: true,
        forPrint: true,
        accent: '#2B4C7E',
        accentFill: 'rgba(43, 76, 126, 0.16)',
        luColor: '#15803D',
        jiColor: '#B91C1C',
        textMain: '#1e293b',
        textMuted: '#334155',
        gridColor: 'rgba(15, 23, 42, 0.16)',
        pointBorder: '#FFFFFF',
        valueLabelColor: '#1e293b',
        tooltipBg: '#FFFFFF',
        tooltipTitle: '#0F172A',
      };
    }
    return {
      isLight,
      forPrint: false,
      accent: isLight ? '#2B4C7E' : '#D4AF37',
      accentFill: isLight ? 'rgba(43, 76, 126, 0.18)' : 'rgba(212, 175, 55, 0.22)',
      luColor: isLight ? '#15803D' : '#34D399',
      jiColor: isLight ? '#B91C1C' : '#F87171',
      textMain: isLight ? '#1F242B' : '#F1EFEA',
      textMuted: isLight ? '#5C6573' : '#94A3B8',
      gridColor: isLight ? 'rgba(31, 36, 43, 0.12)' : 'rgba(148, 163, 184, 0.18)',
      pointBorder: isLight ? '#FFFDF9' : '#0B0F19',
      valueLabelColor: isLight ? '#1e293b' : '#F1EFEA',
      tooltipBg: isLight ? '#1F242B' : '#131A2A',
      tooltipTitle: '#F1EFEA',
    };
  }

  _applyPaletteToCharts(forPrint = false) {
    const pal = this._getChartPalette(this.theme, forPrint);

    const radar = this.charts.radar;
    if (radar && radar.options) {
      const ds = radar.data.datasets[0];
      if (ds) {
        ds.backgroundColor = pal.accentFill;
        ds.borderColor = pal.accent;
        ds.pointBackgroundColor = pal.accent;
        ds.pointBorderColor = pal.pointBorder;
      }
      if (radar.options.scales && radar.options.scales.r) {
        radar.options.scales.r.grid.color = pal.gridColor;
        radar.options.scales.r.angleLines.color = pal.gridColor;
        radar.options.scales.r.pointLabels.color = pal.textMain;
      }
      if (radar.options.plugins && radar.options.plugins.tooltip) {
        radar.options.plugins.tooltip.backgroundColor = pal.tooltipBg;
        radar.options.plugins.tooltip.titleColor = pal.tooltipTitle;
        radar.options.plugins.tooltip.bodyColor = pal.accent;
      }
      radar.options.animation = forPrint ? false : undefined;
      radar.resize();
      radar.update('none');
    }

    const domains = this.charts.domains;
    if (domains && domains.options) {
      const ds = domains.data.datasets[0];
      if (ds && this.reportData) {
        ds.backgroundColor = this.reportData.metrics.domains.map((x) => (x.score >= 76 ? pal.luColor : x.score <= 60 ? pal.jiColor : pal.accent));
      }
      if (domains.options.scales) {
        if (domains.options.scales.x) {
          domains.options.scales.x.min = 0;
          domains.options.scales.x.max = 100;
          domains.options.scales.x.grid.color = pal.gridColor;
          domains.options.scales.x.ticks.color = pal.textMuted;
        }
        if (domains.options.scales.y) {
          domains.options.scales.y.ticks.color = pal.textMain;
        }
      }
      if (!domains.options.plugins) domains.options.plugins = {};
      domains.options.plugins.barValueLabels = { color: pal.valueLabelColor };
      domains.options.animation = forPrint ? false : undefined;
      domains.resize();
      domains.update('none');
    }

    const months = this.charts.months;
    if (months && months.options) {
      const ds = months.data.datasets[0];
      const activeMoIdx = this.horoscope && this.horoscope.selectedMonthIndex;
      if (ds && this.reportData) {
        ds.borderColor = pal.accent;
        ds.backgroundColor = pal.accentFill;
        ds.pointBackgroundColor = this.reportData.metrics.monthlyScores.map((m) => (m.score >= 78 ? pal.luColor : m.score <= 60 ? pal.jiColor : pal.accent));
        ds.pointBorderColor = this.reportData.metrics.monthlyScores.map((m) => (m.listIndex === activeMoIdx ? pal.textMain : pal.pointBorder));
        ds.pointRadius = this.reportData.metrics.monthlyScores.map((m) => (m.listIndex === activeMoIdx ? 8 : 4));
        ds.pointBorderWidth = this.reportData.metrics.monthlyScores.map((m) => (m.listIndex === activeMoIdx ? 3 : 1.4));
      }
      if (!months.options.plugins) months.options.plugins = {};
      months.options.plugins.selectedMonthHalo = { activeIndex: activeMoIdx, color: pal.accent };
      if (months.options.scales) {
        if (months.options.scales.x) months.options.scales.x.ticks.color = pal.textMuted;
        if (months.options.scales.y) {
          months.options.scales.y.grid.color = pal.gridColor;
          months.options.scales.y.ticks.color = pal.textMuted;
        }
      }
      months.options.animation = forPrint ? false : undefined;
      months.resize();
      months.update('none');
    }
  }

  enterPrintMode() {
    if (!this.container) return;
    if (!this._savedPrintExpandStates) {
      this._savedPrintExpandStates = [];
      this.container.querySelectorAll('details.print-expand').forEach((det) => {
        this._savedPrintExpandStates.push({ el: det, wasOpen: Boolean(det.open) });
        det.open = true;
      });
    }
    this.isPrintMode = true;
    this._applyPaletteToCharts(true);
  }

  exitPrintMode() {
    this.isPrintMode = false;
    if (this._savedPrintExpandStates) {
      this._savedPrintExpandStates.forEach(({ el, wasOpen }) => {
        if (el) el.open = wasOpen;
      });
      this._savedPrintExpandStates = null;
    }
    this._applyPaletteToCharts(false);
  }

  async copyFullAIPrompt(customFocus = null) {
    if (!this.chart || !this.horoscope) return;
    const promptText = this._buildFullAIPrompt(customFocus);
    try {
      await navigator.clipboard.writeText(promptText);
      if (this.cb.onToast) this.cb.onToast('已複製！直接貼到 ChatGPT、Gemini 或 Claude 對話框即可');
    } catch {
      if (this.cb.onToast) this.cb.onToast('複製失敗，請確認瀏覽器剪貼簿權限');
    }
  }

  destroyCharts() {
    Object.values(this.charts).forEach((inst) => {
      if (inst && typeof inst.destroy === 'function') {
        inst.destroy();
      }
    });
    this.charts = {};
  }

  render(chart, horoscope, theme = 'dark') {
    this.chart = chart;
    this.horoscope = horoscope;
    this.theme = theme;
    this.reportData = buildReportData(chart, horoscope);
    this.destroyCharts();

    const { meta } = chart;
    const d = this.reportData;
    const dec = horoscope.activeDecadal;
    const yr = horoscope.activeYearly;
    const mo = horoscope.activeMonthly;
    const dy = horoscope.activeDaily;
    const byok = loadByokConfig();
    const currentCalendarYear = new Date().getFullYear();
    const isCurrentDecadal = currentCalendarYear >= dec.yearRange[0] && currentCalendarYear <= dec.yearRange[1];
    const decLabelPrefix = isCurrentDecadal ? '當前大限' : `${dec.ganZhi}大限（${dec.ageRange[0]}–${dec.ageRange[1]}歲）`;
    const isCurrentYear = yr.year === currentCalendarYear;

    const scopeSuffix = [
      mo ? `農曆${mo.label}（${mo.ganZhi}）` : '',
      dy ? `${dy.shortMd} ${dy.ganZhi}流日` : '',
    ].filter(Boolean).join(' × ');

    if (!this.aiFocusCustomEdited) {
      this.aiFocus = dy
        ? `全面交叉總評：結合${dec.ganZhi}大限、${yr.year} ${yr.ganZhi}流年、農曆${mo ? mo.label : ''}與 ${dy.dateStr}（${dy.ganZhi}日）決策節奏`
        : mo
          ? `全面交叉總評：結合${dec.ganZhi}大限、${yr.year} ${yr.ganZhi}流年與農曆${mo.label}（${mo.ganZhi}）行動策略`
          : `全面交叉總評：結合${dec.ganZhi}大限與 ${yr.year} ${yr.ganZhi}流年的事業、財務與感情關鍵策略`;
    }

    const byokPresets = [
      { short: '全面交叉總評', full: `全面交叉總評：結合${dec.ganZhi}大限與 ${yr.year} ${yr.ganZhi}流年${scopeSuffix ? ` × ${scopeSuffix}` : ''}的事業、財務與感情關鍵策略` },
      { short: `${yr.year} 職涯轉職決策`, full: `聚焦 ${yr.year} 年轉職、創業、升遷與職涯賽道決策` },
      { short: `${yr.year} 財務資產配置`, full: `聚焦 ${yr.year} 年財務現金流、資產配置與風險防線` },
      { short: '親密關係與合夥', full: '聚焦親密關係互動盲點與關鍵合作夥伴選擇' },
    ];
    if (mo || dy) {
      const quickFull = dy
        ? `聚焦農曆${mo ? mo.label : ''}與 ${dy.dateStr}（${dy.ganZhi}日，日命${dy.lifePalaceTitle}）決策快問：今日／本月是否適合談判、簽約、轉職或重要溝通？有哪些風險須留意？`
        : `聚焦農曆${mo.label}（${mo.ganZhi}，月命${mo.lifePalaceTitle}）決策快問：本月是否適合談判、簽約、轉職或重要溝通？該如何掌握月四化機會與避開疊宮風險？`;
      byokPresets.unshift({ short: dy ? '本月／今日決策快問' : '本月決策快問', full: quickFull });
    }

    const lifeTagsHtml = (d.lifeRead.tags || []).slice(0, 3)
      .map((t) => `<span class="px-3 py-1 rounded-full text-xs font-semibold border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary-strong)]">${escapeHtml(t)}</span>`)
      .join('');

    const navChips = [
      { href: '#chapter-1', label: '一、命格畫像' },
      { href: '#chapter-2', label: '二、四大維度' },
      { href: '#chapter-3', label: '三、大限流年' },
      { href: '#chapter-4', label: '四、行動清單' },
      { href: '#chapter-5', label: '五、盤面附錄' },
      { href: '#byok-section', label: 'AI 交叉深析' },
    ];

    this.container.innerHTML = `
      <div class="report-shell">
        <!-- Editorial Masthead & Quick Nav -->
        <header class="report-card print-avoid-break !pb-5">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span class="report-chapter-num">PERSONAL STRATEGY ASTROLOGY REPORT</span>
            <div class="no-print flex flex-wrap items-center gap-1.5">
              <button type="button" id="btn-masthead-copy-ai" class="btn-primary rounded-full px-3 py-1 text-[0.73rem] font-medium cursor-pointer" title="無須 API Key，一鍵複製完整顧問 Prompt 與結構化盤面 JSON" aria-label="複製給 AI 深度解盤">
                複製給 AI 深度解盤
              </button>
              <button type="button" id="btn-toggle-all-evidence" class="btn-ghost rounded-full px-3 py-1 text-[0.73rem] font-medium cursor-pointer" aria-label="${this.allEvidenceOpen ? '收合全部專業命理依據' : '展開全部專業命理依據'}">
                ${this.allEvidenceOpen ? '收合全部命理依據' : '展開全部命理依據'}
              </button>
            </div>
          </div>
          <h1 class="font-serif-tc font-bold text-2xl sm:text-[1.75rem] leading-tight text-[var(--text-primary)] mb-2">
            ${escapeHtml(meta.nickname)}的個人生命策略閱讀報告
          </h1>
          <p class="text-sm text-[var(--text-secondary)] leading-relaxed mb-3.5">
            ${escapeHtml(meta.solarDate)}（農曆 ${escapeHtml(meta.lunarDate)}） · ${escapeHtml(meta.time)} · ${escapeHtml(meta.gender)} · ${escapeHtml(meta.fiveElementsClass)} · 所選運限：${escapeHtml(dec.ganZhi)}大限（${dec.ageRange[0]}–${dec.ageRange[1]}歲）× ${yr.year} ${escapeHtml(yr.ganZhi)}流年${mo ? ` × 農曆${escapeHtml(mo.label)}（${escapeHtml(mo.ganZhi)}）` : ''}${dy ? ` × ${escapeHtml(dy.shortMd)} ${escapeHtml(dy.ganZhi)}流日（日命：${escapeHtml(dy.lifePalaceTitle)}）` : ''}
          </p>

          <!-- Problem-Oriented Scenario Quick Entry -->
          <div class="no-print pb-3 mb-3 border-b border-[var(--border-card)]">
            <div class="text-[0.68rem] font-semibold text-[var(--text-muted)] tracking-wider mb-1.5">快速定位你想解決的問題</div>
            <div class="flex flex-wrap gap-1.5">
              ${PROBLEM_SCENARIOS.map((sc) => `
                <button type="button" class="problem-pill-btn ${this.activeProblemId === sc.id ? 'is-active' : ''}" data-problem-id="${sc.id}" aria-label="聚焦問題：${escapeHtml(sc.label)}">
                  ${escapeHtml(sc.label)}
                </button>
              `).join('')}
            </div>
            ${(() => {
              const activeSc = PROBLEM_SCENARIOS.find((x) => x.id === this.activeProblemId);
              if (!activeSc) return '';
              return `
                <div id="problem-scenario-bar" class="mt-2.5 p-2.5 rounded-xl bg-[var(--accent-primary-soft)] border border-[var(--accent-primary-border)] flex flex-wrap items-center justify-between gap-2">
                  <span class="text-xs text-[var(--text-primary)]">${escapeHtml(activeSc.focusHint)}</span>
                  <button type="button" id="btn-copy-problem-ai" class="btn-primary rounded-lg px-3 py-1 text-[0.72rem] font-semibold cursor-pointer whitespace-nowrap" data-copy-problem="${activeSc.id}" aria-label="複製此問題專屬 AI 提問詞">
                    複製此問題專屬 AI 提問詞
                  </button>
                </div>
              `;
            })()}
          </div>

          <div class="no-print flex flex-wrap gap-1.5">
            ${navChips.map((c) => `<a href="${c.href}" class="timeline-pill-btn !no-underline">${c.label}</a>`).join('')}
          </div>
        </header>

        <!-- Chapter 1: Core Life Portrait -->
        <section id="chapter-1" class="report-chapter">
          <div class="report-chapter-header">
            <div>
              <div class="report-chapter-num">CHAPTER 01</div>
              <h2 class="font-serif-tc font-bold text-xl sm:text-2xl text-[var(--text-primary)] mt-0.5">命格核心畫像</h2>
            </div>
            <span class="text-xs text-[var(--text-secondary)]">${escapeHtml(meta.soul)}命主 · ${escapeHtml(meta.body)}身主</span>
          </div>

          <div class="report-card print-avoid-break mb-4">
            <div class="text-[0.72rem] font-semibold tracking-wider text-[var(--accent-primary-strong)] mb-1.5">一句話人生底色定位</div>
            <div class="font-serif-tc font-bold text-lg sm:text-[1.35rem] leading-snug text-[var(--text-primary)] mb-3">
              「${escapeHtml(d.lifeRead.headline)}」
            </div>
            <div class="flex flex-wrap gap-2 mb-5">${lifeTagsHtml}</div>

            <div class="grid grid-cols-1 sm:grid-cols-[minmax(0,1.25fr)_minmax(0,0.85fr)] gap-4 items-center">
              <div class="chart-canvas-wrap">
                <canvas id="chart-trait-radar" aria-label="五維度特質雷達圖"></canvas>
              </div>
              <div class="space-y-2.5">
                <div class="text-xs font-semibold text-[var(--text-secondary)] tracking-wider mb-1">五維度量化特質指數</div>
                ${d.radar.labels.map((lbl, idx) => {
                  const val = d.radar.values[idx];
                  return `
                    <div>
                      <div class="flex justify-between text-xs mb-1">
                        <span class="text-[var(--text-primary)] font-medium">${lbl}</span>
                        <span class="font-semibold text-[var(--accent-primary-strong)] tabular-nums">${val}</span>
                      </div>
                      <div class="h-1.5 w-full rounded-full bg-[var(--bg-secondary)] overflow-hidden">
                        <svg class="block w-full h-1.5" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true">
                          <rect x="0" y="0" width="${val}" height="6" rx="3" fill="var(--accent-primary)" />
                        </svg>
                      </div>
                    </div>
                  `;
                }).join('')}
                <p class="text-[0.75rem] text-[var(--text-secondary)] leading-relaxed pt-1">
                  核心優勢在<strong>「${d.radar.topTrait.label}」(${d.radar.topTrait.value})</strong>；值得刻意平衡的面向為<strong>「${d.radar.lowestTrait.label}」(${d.radar.lowestTrait.value})</strong>。
                </p>
              </div>
            </div>
            <p class="text-[0.72rem] text-[var(--text-muted)] mt-5 leading-relaxed">
              分數代表星曜結構的相對特質傾向，並非命運好壞評分；實務判讀請結合下方宮位沖照與文字解析。
            </p>

            <details class="evidence-details" ${this.allEvidenceOpen ? 'open' : ''}>
              <summary><span class="chev">▸</span> 查看雷達圖加權算法說明</summary>
              <div class="evidence-body">${escapeHtml(d.radar.formulaNotes)}</div>
            </details>
          </div>

          ${renderFourLayerCard({ ...d.coreCard, defaultOpenEvidence: this.allEvidenceOpen })}
        </section>

        <!-- Chapter 2: Four Core Life Dimensions -->
        <section id="chapter-2" class="report-chapter">
          <div class="report-chapter-header">
            <div>
              <div class="report-chapter-num">CHAPTER 02</div>
              <h2 class="font-serif-tc font-bold text-xl sm:text-2xl text-[var(--text-primary)] mt-0.5">四大生活維度深析</h2>
            </div>
            <span class="text-xs text-[var(--text-secondary)]">四層白話轉譯結構</span>
          </div>
          <div class="flex flex-col gap-4">
            ${d.dimensions.map((dim) => renderFourLayerCard({ ...dim, defaultOpenEvidence: this.allEvidenceOpen })).join('')}
          </div>
        </section>

        <!-- Chapter 3: Selected Decadal x Yearly Horoscope Navigation -->
        <section id="chapter-3" class="report-chapter">
          <div class="report-chapter-header">
            <div>
              <div class="report-chapter-num">CHAPTER 03</div>
              <h2 class="font-serif-tc font-bold text-xl sm:text-2xl text-[var(--text-primary)] mt-0.5">${escapeHtml(decLabelPrefix)} × ${yr.year} 流年運勢導航</h2>
            </div>
            <span class="text-xs text-[var(--accent-primary-strong)] font-semibold">${escapeHtml(dec.ganZhi)}限 × ${escapeHtml(yr.ganZhi)}年</span>
          </div>

          <div class="flex flex-col gap-4">
            ${renderFourLayerCard({ ...d.horoscopeCards.overview, defaultOpenEvidence: this.allEvidenceOpen })}

            ${d.convergenceAlerts && d.convergenceAlerts.length ? `
              <aside class="convergence-card print-avoid-break" id="multi-mutagen-convergence">
                <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <div class="text-[0.72rem] font-bold tracking-wider text-[var(--accent-primary-strong)]">焦點疊宮四化交會提醒（跨層級 3 個以上四化同落一宮）</div>
                  <span class="text-[0.68rem] text-[var(--text-secondary)]">自動偵測多層能量交會</span>
                </div>
                <div class="space-y-2.5">
                  ${d.convergenceAlerts.slice(0, 3).map((item) => `
                    <div class="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)]">
                      <div class="flex flex-wrap items-center gap-2 mb-1.5">
                        <span class="font-serif-tc font-bold text-sm text-[var(--text-primary)]">${escapeHtml(item.palaceTitle)}</span>
                        <span class="text-[0.7rem] text-[var(--text-secondary)]">（${escapeHtml(item.domain)} · 沖${escapeHtml(item.clashPalaceTitle)}）</span>
                        <div class="flex flex-wrap gap-1 ml-auto">
                          ${item.badges.map((b) => `<span class="mutagen-pill scope-${b.scope} type-${b.type}">${escapeHtml(b.scopeLabel)}${escapeHtml(b.type)}・${escapeHtml(b.starName)}</span>`).join('')}
                        </div>
                      </div>
                      <p class="text-[0.83rem] leading-relaxed text-[var(--text-primary)] m-0">${escapeHtml(item.summary)}</p>
                    </div>
                  `).join('')}
                </div>
              </aside>
            ` : ''}

            <!-- Yearly Charts -->
            <div class="report-card print-avoid-break">
              <div class="grid grid-cols-1 gap-6">
                <div>
                  <div class="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <h3 class="font-serif-tc font-bold text-base text-[var(--text-primary)]">${yr.year} 重點領域能量分布</h3>
                    <span class="text-[0.72rem] text-[var(--text-secondary)]">結合本命底盤 × 大限 × 流年四化計算</span>
                  </div>
                  <p class="text-[0.71rem] text-[var(--text-muted)] mb-2">註：曲線與長條僅供檢視不同領域與月份之相對能量高低，實務判讀仍須搭配祿權科忌飛星與沖照結構。</p>
                  <div class="chart-canvas-wrap-sm">
                    <canvas id="chart-yearly-domains" aria-label="年度領域能量分布圖"></canvas>
                  </div>
                </div>
                <div class="pt-4 border-t border-[var(--border-card)]">
                  <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <h3 class="font-serif-tc font-bold text-base text-[var(--text-primary)]">${yr.year} 十二農曆流月節律曲線</h3>
                    <span class="text-[0.72rem] text-[var(--accent-primary-strong)]">高峰窗口：${escapeHtml(d.metrics.topMonths.map((m) => m.label).join('、'))}</span>
                  </div>
                  <p class="no-print text-[0.7rem] text-[var(--text-muted)] mb-2">點擊曲線上任一月份圓點，即可同步切換星盤流月並展開下方【流月戰術卡】。</p>
                  <div class="chart-canvas-wrap-sm">
                    <canvas id="chart-monthly-rhythm" aria-label="十二流月能量節律圖"></canvas>
                  </div>
                </div>
              </div>
            </div>

            ${(d.monthlyTactics || d.dailyTactics) ? `
              <div id="tactical-horoscope-section" class="flex flex-col gap-4">
                ${d.monthlyTactics ? `
                  <article id="tactical-monthly-card" class="tactical-card print-avoid-break">
                    <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <span class="text-[0.72rem] font-bold tracking-wider text-[var(--accent-primary-strong)]">即時流月戰術卡 · MONTHLY TACTICS</span>
                      ${d.monthlyTactics.score !== null ? `<span class="text-[0.72rem] font-semibold px-2.5 py-0.5 rounded-full border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary-strong)] tabular-nums">本月能量指數 ${d.monthlyTactics.score} / 100</span>` : ''}
                    </div>
                    <h3 class="font-serif-tc font-bold text-lg text-[var(--text-primary)] mb-3.5">${escapeHtml(d.monthlyTactics.title)}</h3>

                    <div class="tactical-mutagen-grid mb-3.5">
                      ${d.monthlyTactics.mutagenTiles.map((tile) => `
                        <div class="tactical-mutagen-tile">
                          <div class="flex flex-wrap items-center justify-between gap-1.5 mb-1">
                            <span class="mutagen-pill scope-monthly type-${tile.type}">${escapeHtml(tile.title)}</span>
                            <span class="text-[0.72rem] font-semibold text-[var(--text-primary)]">${escapeHtml(tile.starName)} → ${escapeHtml(tile.palaceTitle)}</span>
                          </div>
                          <div class="text-[0.69rem] text-[var(--text-muted)] mb-1">疊流月${escapeHtml(tile.roleCanonical)} · 沖${escapeHtml(tile.clashPalaceTitle)}</div>
                          <p class="text-[0.8rem] leading-relaxed text-[var(--text-secondary)] m-0">${escapeHtml(tile.brief)}</p>
                        </div>
                      `).join('')}
                    </div>

                    ${d.monthlyTactics.overlapAlerts.length ? `
                      <div class="space-y-2 mb-3.5">
                        ${d.monthlyTactics.overlapAlerts.map((al) => `
                          <div class="tactical-overlap-alert ${al.severity === 'positive' ? 'is-positive' : ''}">
                            <strong>【${escapeHtml(al.kind)}】</strong>${escapeHtml(al.desc)}
                          </div>
                        `).join('')}
                      </div>
                    ` : ''}

                    <div class="advice-list">
                      <div class="text-[0.72rem] font-bold tracking-wider text-[var(--accent-primary-strong)] mb-0.5">本月具體行動建議</div>
                      ${d.monthlyTactics.actions.map((item, idx) => `
                        <div class="advice-item">
                          <span class="advice-num">${idx + 1}</span>
                          <span>${escapeHtml(item)}</span>
                        </div>
                      `).join('')}
                    </div>
                  </article>
                ` : ''}

                ${d.dailyTactics ? `
                  <article id="tactical-daily-card" class="tactical-card is-daily print-avoid-break">
                    <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <span class="text-[0.72rem] font-bold tracking-wider text-[var(--mutagen-ke-text)]">即時流日快報卡 · DAILY BRIEFING</span>
                      <span class="text-[0.7rem] text-[var(--text-secondary)]">${escapeHtml(d.dailyTactics.ganZhi)}日</span>
                    </div>
                    <h3 class="font-serif-tc font-bold text-lg text-[var(--text-primary)] mb-2">${escapeHtml(d.dailyTactics.title)}</h3>
                    <p class="text-[0.88rem] leading-relaxed text-[var(--text-primary)] mb-3">${escapeHtml(d.dailyTactics.tone)}</p>

                    <div class="flex flex-wrap gap-1.5 mb-3.5">
                      ${d.dailyTactics.focusMutagens.map((m) => `
                        <span class="mutagen-pill scope-daily type-${m.type}">${escapeHtml(m.label)}：${escapeHtml(m.starName)} → ${escapeHtml(m.palaceTitle)}${m.type === '忌' ? `（沖${escapeHtml(m.clashPalaceTitle)}）` : ''}</span>
                      `).join('')}
                    </div>

                    <div class="daily-tactics-grid">
                      <div class="daily-tactics-box">
                        <div class="text-[0.74rem] font-bold text-[var(--mutagen-lu-text)] mb-1.5">● 今日宜</div>
                        <ul class="space-y-1.5 text-[0.82rem] leading-relaxed text-[var(--text-primary)] m-0 pl-4 list-disc">
                          ${d.dailyTactics.doList.map((txt) => `<li>${escapeHtml(txt)}</li>`).join('')}
                        </ul>
                      </div>
                      <div class="daily-tactics-box">
                        <div class="text-[0.74rem] font-bold text-[var(--mutagen-ji-text)] mb-1.5">● 今日忌</div>
                        <ul class="space-y-1.5 text-[0.82rem] leading-relaxed text-[var(--text-primary)] m-0 pl-4 list-disc">
                          ${d.dailyTactics.avoidList.map((txt) => `<li>${escapeHtml(txt)}</li>`).join('')}
                        </ul>
                      </div>
                    </div>
                  </article>
                ` : ''}
              </div>
            ` : ''}

            ${renderFourLayerCard({ ...d.horoscopeCards.opportunity, defaultOpenEvidence: this.allEvidenceOpen })}
            ${renderFourLayerCard({ ...d.horoscopeCards.risk, defaultOpenEvidence: this.allEvidenceOpen })}
          </div>
        </section>

        <!-- Chapter 4: Annual Action Checklist -->
        <section id="chapter-4" class="report-chapter">
          <div class="report-chapter-header">
            <div>
              <div class="report-chapter-num">CHAPTER 04</div>
              <h2 class="font-serif-tc font-bold text-xl sm:text-2xl text-[var(--text-primary)] mt-0.5">${yr.year} 年度行動檢核清單</h2>
            </div>
            <span class="no-print text-xs text-[var(--text-secondary)]">可點擊勾選追蹤進度</span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="report-card print-avoid-break">
              <div class="flex items-center gap-2 mb-3">
                <span class="w-2.5 h-2.5 rounded-full bg-[var(--mutagen-lu)]"></span>
                <h3 class="font-serif-tc font-bold text-base text-[var(--text-primary)]">${isCurrentYear ? '今年' : `${yr.year} 年`}最值得推進的 3 件事</h3>
              </div>
              <div class="space-y-2.5">
                ${d.doItems.map((item, idx) => {
                  const key = `do_${yr.year}_${idx}`;
                  const checked = this.checkedItems.has(key);
                  return `
                    <label class="checklist-item ${checked ? 'is-checked' : ''}">
                      <input type="checkbox" data-check-key="${key}" ${checked ? 'checked' : ''} />
                      <div>
                        <div class="checklist-title text-sm font-medium text-[var(--text-primary)] leading-snug">${escapeHtml(item.title)}</div>
                        <div class="text-[0.7rem] text-[var(--mutagen-lu-text)] mt-1">${escapeHtml(item.tag)}</div>
                      </div>
                    </label>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="report-card print-avoid-break">
              <div class="flex items-center gap-2 mb-3">
                <span class="w-2.5 h-2.5 rounded-full bg-[var(--mutagen-ji)]"></span>
                <h3 class="font-serif-tc font-bold text-base text-[var(--text-primary)]">${isCurrentYear ? '今年' : `${yr.year} 年`}最該避開的 3 個慣性陷阱</h3>
              </div>
              <div class="space-y-2.5">
                ${d.avoidItems.map((item, idx) => {
                  const key = `avoid_${yr.year}_${idx}`;
                  const checked = this.checkedItems.has(key);
                  return `
                    <label class="checklist-item ${checked ? 'is-checked' : ''}">
                      <input type="checkbox" data-check-key="${key}" ${checked ? 'checked' : ''} />
                      <div>
                        <div class="checklist-title text-sm font-medium text-[var(--text-primary)] leading-snug">${escapeHtml(item.title)}</div>
                        <div class="text-[0.7rem] text-[var(--mutagen-ji-text)] mt-1">${escapeHtml(item.tag)}</div>
                      </div>
                    </label>
                  `;
                }).join('')}
              </div>
            </div>
          </div>
        </section>

        <!-- Chapter 5: Professional Appendix (Default Collapsed) -->
        <section id="chapter-5" class="report-chapter">
          <details class="report-card print-expand clean-details">
            <summary class="cursor-pointer list-none flex flex-wrap items-center justify-between gap-2">
              <div>
                <div class="report-chapter-num">CHAPTER 05 · APPENDIX</div>
                <h2 class="font-serif-tc font-bold text-xl text-[var(--text-primary)] mt-0.5">專業盤面附錄（四化飛星・亮度總表・借星紀錄）</h2>
              </div>
              <span class="no-print text-xs font-semibold px-3 py-1 rounded-full border border-[var(--accent-primary-border)] text-[var(--accent-primary-strong)] inline-flex items-center gap-1"><span class="chev">▸</span> 點擊展開對照</span>
            </summary>

            <div class="mt-5 pt-4 border-t border-[var(--border-card)] space-y-6">
              <!-- Table 1: Mutagen Paths (dynamically appends 流月 / 流日 when selected) -->
              <div>
                <h3 class="font-serif-tc font-bold text-sm text-[var(--accent-primary-strong)] mb-2">附表一｜本命 × ${escapeHtml(decLabelPrefix)} × ${yr.year} 流年${mo ? ` × 流月` : ''}${dy ? ` × 流日` : ''}四化飛星路徑表</h3>
                <div class="data-table-wrap">
                  <table class="data-table">
                    <thead><tr><th>層級</th><th>化祿（資源流入）</th><th>化權（主導推進）</th><th>化科（聲譽貴人）</th><th>化忌（防守執著）</th></tr></thead>
                    <tbody>
                      ${[
                        { name: `本命（${meta.yearStem}干）`, paths: horoscope.mutagenPaths.natal },
                        { name: `大限（${dec.ganZhi}）`, paths: horoscope.mutagenPaths.decadal },
                        { name: `流年（${yr.year} ${yr.ganZhi}）`, paths: horoscope.mutagenPaths.yearly },
                        ...(mo ? [{ name: `流月（農曆${mo.label}・${mo.ganZhi}）`, paths: horoscope.mutagenPaths.monthly }] : []),
                        ...(dy ? [{ name: `流日（${dy.shortMd}・${dy.ganZhi}）`, paths: horoscope.mutagenPaths.daily }] : []),
                      ].map((row) => `
                        <tr>
                          <td class="font-semibold whitespace-nowrap">${escapeHtml(row.name)}</td>
                          ${['祿', '權', '科', '忌'].map((t) => {
                            const m = row.paths.find((x) => x.type === t);
                            return `<td>${m ? `<strong>${escapeHtml(m.starName)}</strong> → ${escapeHtml(m.palaceTitle)}<br/><span class="text-[0.68rem] text-[var(--text-secondary)]">沖${escapeHtml(m.clashPalaceTitle)}</span>` : '—'}</td>`;
                          }).join('')}
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              </div>

              <!-- Table 2: 12 Palaces Master Table -->
              <div>
                <h3 class="font-serif-tc font-bold text-sm text-[var(--accent-primary-strong)] mb-2">附表二｜十二宮主輔星曜、七級亮度與宮干四化飛宮表</h3>
                <div class="data-table-wrap">
                  <table class="data-table">
                    <thead><tr><th>宮位（干支）</th><th>主星與亮度</th><th>輔煞星</th><th>宮干飛化（祿/權/科/忌）</th></tr></thead>
                    <tbody>
                      ${chart.palaces.map((p) => `
                        <tr>
                          <td class="font-semibold whitespace-nowrap">${escapeHtml(p.title)}${p.isBodyPalace ? '<span class="seal-badge ml-1">身</span>' : ''}<br/><span class="text-[0.7rem] text-[var(--text-secondary)]">${escapeHtml(p.ganZhi)} · 大限${p.decadal.range[0]}-${p.decadal.range[1]}</span></td>
                          <td>${p.isEmptyMajor ? `<span class="text-[var(--text-muted)]">空宮（借${escapeHtml(chart.palaces[p.oppositeIndex].title)}）</span><br/>` : ''}${p.effectiveMajorStars.map(formatStarEvidence).join('、')}</td>
                          <td>${p.minorStars.map((s) => `${s.name}${s.brightness || ''}`).join('、') || '—'}</td>
                          <td class="text-[0.74rem]">${p.flyingMutagens.map((f) => `${f.type}:${f.starName}→${f.targetPalaceName}`).join(' / ')}</td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              </div>

              <!-- Table 3: Empty Palace Borrowing Record -->
              <div>
                <h3 class="font-serif-tc font-bold text-sm text-[var(--accent-primary-strong)] mb-2">附表三｜空宮借對宮星曜紀錄</h3>
                ${chart.emptyPalaces.length ? `
                  <div class="data-table-wrap">
                    <table class="data-table">
                      <thead><tr><th>空宮名稱</th><th>干支</th><th>借入來源對宮</th><th>借入主星（折算權重 70–84%）</th></tr></thead>
                      <tbody>
                        ${chart.emptyPalaces.map((ep) => `
                          <tr>
                            <td class="font-semibold">${escapeHtml(ep.palaceTitle)}</td>
                            <td>${escapeHtml(ep.ganZhi)}</td>
                            <td>${escapeHtml(ep.fromPalaceTitle)}</td>
                            <td>${ep.borrowedStars.map((s) => `${s.name}(${s.brightness || '平'})${s.mutagen ? `化${s.mutagen}` : ''}`).join('、')}</td>
                          </tr>
                        `).join('')}
                      </tbody>
                    </table>
                  </div>
                ` : '<p class="text-sm text-[var(--text-secondary)]">本命盤十二宮皆有正曜主星坐鎮，無空宮借星情形。</p>'}
              </div>
            </div>
          </details>
        </section>

        <!-- BYOK AI Cross-Analysis Studio -->
        <section id="byok-section" class="report-chapter no-print">
          <div class="report-card">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <div class="report-chapter-num">OPTIONAL AI STUDIO · BYOK PRIVACY</div>
                <h2 class="font-serif-tc font-bold text-xl text-[var(--text-primary)] mt-0.5">升級 AI 交叉深析（自備金鑰隱私模式）</h2>
              </div>
              <span id="byok-storage-badge" class="text-[0.7rem] px-2.5 py-1 rounded-full bg-[var(--mutagen-lu-bg)] text-[var(--mutagen-lu-text)] border border-[var(--mutagen-lu-border)]">${byok.rememberLocal ? '已勾選本機長期記憶' : '預設僅存當次分頁 sessionStorage'}</span>
            </div>
            <p class="text-sm text-[var(--text-secondary)] leading-relaxed mb-4">
              系統已打包完整結構化盤面 JSON 與所選大限／${yr.year} 流年${mo ? `／農曆${escapeHtml(mo.label)}` : ''}${dy ? `／${escapeHtml(dy.shortMd)} 流日` : ''}四化，可直連 Google Gemini API 或本機 Ollama / OpenAI 相容端點。沒有 API Key 也可直接一鍵複製完整 Prompt 貼到常用 AI 工具使用。
            </p>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
              <div>
                <label class="field-label" for="byok-provider">AI 供應商</label>
                <select id="byok-provider" class="field-select">
                  <option value="gemini" ${byok.provider === 'gemini' ? 'selected' : ''}>Google Gemini API</option>
                  <option value="openai" ${byok.provider === 'openai' ? 'selected' : ''}>OpenAI 相容 / 本機 Ollama</option>
                </select>
              </div>
              <div>
                <label class="field-label" for="byok-model">模型名稱</label>
                <input id="byok-model" type="text" class="field-input" value="${escapeHtml(byok.model || (byok.provider === 'gemini' ? 'gemini-2.5-flash' : 'llama3.1'))}" placeholder="例如 gemini-2.5-flash 或 gpt-4o-mini" />
              </div>
              <div id="byok-endpoint-wrap" class="${byok.provider === 'openai' ? '' : 'hidden'} sm:col-span-2 space-y-2.5">
                <label class="field-label" for="byok-endpoint">相容 API 端點 URL</label>
                <div class="flex flex-wrap sm:flex-nowrap gap-2">
                  <input id="byok-endpoint" type="url" class="field-input" value="${escapeHtml(byok.endpoint || 'http://localhost:11434/v1/chat/completions')}" placeholder="http://localhost:11434/v1/chat/completions" />
                  <button type="button" id="btn-byok-test" class="btn-ghost rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap cursor-pointer" aria-label="測試本機 Ollama 端點連線">測試連線</button>
                </div>
                <div id="byok-test-status" class="text-xs text-[var(--text-secondary)] ${this.aiTestStatus ? '' : 'hidden'}">${escapeHtml(this.aiTestStatus)}</div>
                <div class="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-card)] text-[0.74rem] text-[var(--text-secondary)] leading-relaxed">
                  <div class="font-semibold text-[var(--text-primary)] mb-1">本機 Ollama 跨來源（CORS）設定提醒</div>
                  <p class="m-0 mb-1.5">若從 HTTPS 網站（如 GitHub Pages）連線本機 Ollama，需先設定允許來源環境變數後重啟 Ollama：</p>
                  <div class="flex flex-wrap items-center gap-2">
                    <code class="px-2 py-1 rounded bg-[var(--bg-surface)] border border-[var(--border-card)] text-[var(--accent-primary-strong)] text-[0.7rem] break-all">OLLAMA_ORIGINS="https://kevingitlab-dev.github.io,http://localhost:8765"</code>
                    <button type="button" id="btn-copy-ollama-cmd" class="btn-ghost rounded-lg px-2 py-1 text-[0.68rem] cursor-pointer" aria-label="複製 Ollama CORS 設定指令">複製指令</button>
                  </div>
                </div>
              </div>
              <div class="sm:col-span-2">
                <label class="field-label" for="byok-apikey">API Key（本機 Ollama 可留空）</label>
                <div class="flex gap-2">
                  <input id="byok-apikey" type="password" class="field-input" value="${escapeHtml(byok.apiKey || '')}" placeholder="貼上您的 API Key..." autocomplete="off" />
                  <button type="button" id="btn-byok-clear" class="btn-ghost rounded-lg px-3 py-2 text-xs whitespace-nowrap cursor-pointer" aria-label="清除儲存的 API Key">清除金鑰</button>
                </div>
                <label class="inline-flex items-center gap-2 text-[0.72rem] text-[var(--text-secondary)] mt-2 cursor-pointer">
                  <input id="byok-remember-local" type="checkbox" ${byok.rememberLocal ? 'checked' : ''} class="accent-[var(--accent-primary)] w-3.5 h-3.5" />
                  <span>在本機瀏覽器記住 API Key（寫入 localStorage）</span>
                </label>
                <div id="byok-security-alert" class="${byok.rememberLocal ? '' : 'hidden'} mt-2 p-2.5 rounded-lg bg-[var(--mutagen-ji-bg)] border border-[var(--mutagen-ji-border)] text-[0.72rem] text-[var(--mutagen-ji-text)] leading-relaxed">
                  <strong>安全提醒：</strong>勾選後金鑰將以明文儲存於此瀏覽器的 <code>localStorage</code>。若使用公用／公司／共用電腦，請務必取消勾選（預設僅存於當次分頁 <code>sessionStorage</code>，關閉分頁即清除）。
                </div>
                <p class="text-[0.68rem] text-[var(--text-muted)] mt-1.5 m-0">連線邊界：CSP 預設僅允許連線官方 AI 供應商端點（Gemini、OpenAI、Anthropic、OpenRouter）與本機 Ollama／LM Studio（localhost / 127.0.0.1）。</p>
              </div>
            </div>

            <div class="mb-3">
              <label class="field-label" for="byok-focus">交叉深析提問焦點</label>
              <div class="flex flex-wrap gap-1.5 mb-2">
                ${byokPresets.map((p) => `<button type="button" class="timeline-pill-btn" data-byok-preset="${escapeHtml(p.full)}" title="${escapeHtml(p.full)}" aria-label="套用提問焦點：${escapeHtml(p.short)}">${escapeHtml(p.short)}</button>`).join('')}
              </div>
              <textarea id="byok-focus" rows="2" class="field-input">${escapeHtml(this.aiFocus)}</textarea>
            </div>

            <div class="flex flex-wrap gap-2">
              <button type="button" id="btn-byok-run" class="btn-primary rounded-xl px-4 py-2.5 text-sm cursor-pointer ${this.aiLoading ? 'opacity-70 pointer-events-none' : ''}" aria-label="啟動 AI 交叉深析">
                ${this.aiLoading ? 'AI 深度交叉解析中…' : '啟動 AI 交叉深析'}
              </button>
              <button type="button" id="btn-byok-copy" class="btn-ghost rounded-xl px-4 py-2.5 text-sm cursor-pointer" aria-label="複製完整 Prompt 與盤面 JSON">
                複製完整 Prompt 與盤面 JSON
              </button>
            </div>

            ${this.aiError ? `<div class="mt-3 p-3 rounded-xl bg-[var(--mutagen-ji-bg)] border border-[var(--mutagen-ji-border)] text-sm text-[var(--mutagen-ji-text)]">${escapeHtml(this.aiError)}</div>` : ''}
            ${this.aiOutputMarkdown ? `
              <div class="mt-5 pt-4 border-t border-[var(--border-subtle)]">
                <div class="text-xs font-semibold text-[var(--accent-primary-strong)] tracking-wider mb-2">AI 交叉深度解析結果</div>
                <div class="ai-markdown">${renderSafeMarkdown(this.aiOutputMarkdown)}</div>
              </div>
            ` : ''}
          </div>
        </section>
      </div>
    `;

    this._bindReportEvents();
    this._renderAllCharts(theme);
  }

  _bindReportEvents() {
    const c = this.container;

    // Masthead quick copy AI prompt shortcut
    const mastCopyBtn = c.querySelector('#btn-masthead-copy-ai');
    if (mastCopyBtn) {
      mastCopyBtn.addEventListener('click', () => this.copyFullAIPrompt());
    }

    // Problem-oriented quick scenario pills
    c.querySelectorAll('[data-problem-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pid = btn.dataset.problemId;
        const sc = PROBLEM_SCENARIOS.find((x) => x.id === pid);
        if (!sc) return;
        this.activeProblemId = pid;
        this.render(this.chart, this.horoscope, this.theme);
        if (this.cb.onSelectProblemPalace) {
          this.cb.onSelectProblemPalace(sc.palace, sc.section);
        }
      });
    });

    const copyProblemBtn = c.querySelector('#btn-copy-problem-ai');
    if (copyProblemBtn) {
      copyProblemBtn.addEventListener('click', () => {
        const sc = PROBLEM_SCENARIOS.find((x) => x.id === copyProblemBtn.dataset.copyProblem);
        if (!sc) return;
        const yr = this.horoscope.activeYearly.year;
        this.copyFullAIPrompt(sc.promptTemplate(yr));
      });
    }

    // Expand / Collapse all evidence details
    const toggleAllBtn = c.querySelector('#btn-toggle-all-evidence');
    if (toggleAllBtn) {
      toggleAllBtn.addEventListener('click', () => {
        this.allEvidenceOpen = !this.allEvidenceOpen;
        c.querySelectorAll('.evidence-details').forEach((det) => {
          det.open = this.allEvidenceOpen;
        });
        toggleAllBtn.textContent = this.allEvidenceOpen ? '收合全部命理依據' : '展開全部命理依據';
      });
    }

    // Chapter 4 checklist persistence (in-session)
    c.querySelectorAll('[data-check-key]').forEach((chk) => {
      chk.addEventListener('change', () => {
        const key = chk.dataset.checkKey;
        const label = chk.closest('.checklist-item');
        if (chk.checked) {
          this.checkedItems.add(key);
          if (label) label.classList.add('is-checked');
        } else {
          this.checkedItems.delete(key);
          if (label) label.classList.remove('is-checked');
        }
      });
    });

    // BYOK UI bindings
    const providerEl = c.querySelector('#byok-provider');
    const endpointWrap = c.querySelector('#byok-endpoint-wrap');
    const modelEl = c.querySelector('#byok-model');
    const endpointEl = c.querySelector('#byok-endpoint');
    const apiKeyEl = c.querySelector('#byok-apikey');
    const rememberEl = c.querySelector('#byok-remember-local');
    const badgeEl = c.querySelector('#byok-storage-badge');
    const testStatusEl = c.querySelector('#byok-test-status');
    const focusEl = c.querySelector('#byok-focus');

    const persistByok = () => {
      const rememberLocal = Boolean(rememberEl && rememberEl.checked);
      saveByokConfig({
        provider: providerEl.value,
        model: modelEl.value.trim(),
        endpoint: endpointEl.value.trim(),
        apiKey: apiKeyEl.value.trim(),
        rememberLocal,
      });
      if (badgeEl) {
        badgeEl.textContent = rememberLocal ? '已勾選本機長期記憶' : '預設僅存當次分頁 sessionStorage';
      }
      const secAlert = c.querySelector('#byok-security-alert');
      if (secAlert) secAlert.classList.toggle('hidden', !rememberLocal);
    };

    if (providerEl) {
      providerEl.addEventListener('change', () => {
        const isOpenAI = providerEl.value === 'openai';
        endpointWrap.classList.toggle('hidden', !isOpenAI);
        if (isOpenAI && modelEl.value === 'gemini-2.5-flash') modelEl.value = 'llama3.1';
        if (!isOpenAI && modelEl.value === 'llama3.1') modelEl.value = 'gemini-2.5-flash';
        persistByok();
      });
      [modelEl, endpointEl, apiKeyEl, rememberEl].forEach((el) => el && el.addEventListener('change', persistByok));
    }

    const testBtn = c.querySelector('#btn-byok-test');
    if (testBtn && endpointEl && testStatusEl) {
      testBtn.addEventListener('click', async () => {
        persistByok();
        testStatusEl.classList.remove('hidden');
        testStatusEl.textContent = '正在測試連線…';
        try {
          const base = endpointEl.value.trim().replace(/\/v1\/chat\/completions\/?$/, '');
          const resp = await fetch(`${base}/api/tags`, { method: 'GET' });
          if (resp.ok) {
            const json = await resp.json();
            const models = (json.models || []).map((m) => m.name).slice(0, 5).join('、');
            testStatusEl.textContent = `連線成功！偵測到模型：${models || '已連通'}`;
            this.aiTestStatus = testStatusEl.textContent;
          } else {
            throw new Error(`HTTP ${resp.status}`);
          }
        } catch {
          testStatusEl.textContent = '無法連線：請確認本機 Ollama 已啟動，並已設定下方 OLLAMA_ORIGINS 允許跨來源存取。';
          this.aiTestStatus = testStatusEl.textContent;
        }
      });
    }

    const copyOllamaBtn = c.querySelector('#btn-copy-ollama-cmd');
    if (copyOllamaBtn) {
      copyOllamaBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText('OLLAMA_ORIGINS="https://kevingitlab-dev.github.io,http://localhost:8765"');
          if (this.cb.onToast) this.cb.onToast('已複製 OLLAMA_ORIGINS 設定指令');
        } catch {
          if (this.cb.onToast) this.cb.onToast('複製失敗，請手動選取指令複製');
        }
      });
    }

    const clearBtn = c.querySelector('#btn-byok-clear');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        apiKeyEl.value = '';
        if (rememberEl) rememberEl.checked = false;
        persistByok();
        if (this.cb.onToast) this.cb.onToast('已清除分頁與本機儲存的 API Key');
      });
    }

    if (focusEl) {
      focusEl.addEventListener('input', () => {
        this.aiFocusCustomEdited = true;
        this.aiFocus = focusEl.value;
      });
    }

    c.querySelectorAll('[data-byok-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        focusEl.value = btn.dataset.byokPreset;
        this.aiFocus = btn.dataset.byokPreset;
        this.aiFocusCustomEdited = true;
      });
    });

    const copyBtn = c.querySelector('#btn-byok-copy');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        this.aiFocus = focusEl.value.trim() || this.aiFocus;
        this.copyFullAIPrompt();
      });
    }

    const runBtn = c.querySelector('#btn-byok-run');
    if (runBtn) {
      runBtn.addEventListener('click', () => {
        persistByok();
        this.aiFocus = focusEl.value.trim() || this.aiFocus;
        this._runByokAnalysis(loadByokConfig());
      });
    }
  }

  _buildFullAIPrompt(customFocus = null) {
    const payload = buildAIExportPayload(this.chart, this.horoscope);
    const activeFocus = customFocus || this.aiFocus;
    return `你是一位「專業、溫和、具洞察力的現代生涯與人生策略顧問」，精通紫微斗數三合與四化飛星。
請嚴格遵守以下規則撰寫深度交叉解盤報告：
1. 一律使用台灣繁體中文（zh-TW）。
2. 嚴禁宿命論、恐嚇式語氣（如「大凶必敗」「破財無救」）或未經解釋的古文口訣。
3. 每個核心段落嚴格遵守「四層轉譯結構」：
   - 【白話結論標題】
   - 【現代生活場景翻譯】
   - 【2–3 條具體行動建議】
   - 【專業命理依據（引用實際宮位、主輔星亮度、三方四正與四化飛星）】
4. 必須進行「多宮位交叉互動推理」（例如官祿 × 財帛 × 田宅、夫妻 × 命宮、大限 × 流年${this.horoscope && this.horoscope.activeMonthly ? ' × 流月' : ''}${this.horoscope && this.horoscope.activeDaily ? ' × 流日' : ''}四化疊加與沖宮），不要只是逐顆星條列字典解釋。

使用者本次提問焦點：${activeFocus}

以下是 iztro 排盤輸出的標準化命盤與運限 JSON：
\`\`\`json
${JSON.stringify(payload, null, 2)}
\`\`\``;
  }

  async _runByokAnalysis(cfg) {
    if (cfg.provider === 'gemini' && !cfg.apiKey) {
      this.aiError = '請先輸入 Google Gemini API Key，或切換至本機 Ollama 相容端點，亦可點擊右側「複製完整 Prompt」。';
      this.render(this.chart, this.horoscope, this.theme);
      return;
    }

    this.aiLoading = true;
    this.aiError = '';
    this.render(this.chart, this.horoscope, this.theme);

    const prompt = this._buildFullAIPrompt();

    try {
      let text = '';
      if (cfg.provider === 'gemini') {
        const model = encodeURIComponent(cfg.model || 'gemini-2.5-flash');
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
        const resp = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.72, maxOutputTokens: 4096 },
          }),
        });
        if (!resp.ok) {
          const errText = await resp.text();
          throw new Error(`Gemini API 回應錯誤 (${resp.status})：${errText.slice(0, 180)}`);
        }
        const json = await resp.json();
        text = json?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
      } else {
        const headers = { 'Content-Type': 'application/json' };
        if (cfg.apiKey) headers.Authorization = `Bearer ${cfg.apiKey}`;
        const resp = await fetch(cfg.endpoint || 'http://localhost:11434/v1/chat/completions', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model: cfg.model || 'llama3.1',
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.7,
          }),
        });
        if (!resp.ok) {
          throw new Error(`相容端點回應錯誤 (${resp.status})`);
        }
        const json = await resp.json();
        text = json?.choices?.[0]?.message?.content || '';
      }

      if (!text.trim()) throw new Error('模型未回傳文字內容，請確認模型名稱與額度。');
      this.aiOutputMarkdown = text;
    } catch (err) {
      this.aiError = err.message || '呼叫 AI 端點失敗，請檢查 API Key、端點與 CORS 設定。';
    } finally {
      this.aiLoading = false;
      this.render(this.chart, this.horoscope, this.theme);
    }
  }

  async _renderAllCharts(theme, { forPrint = false } = {}) {
    if (!this.reportData) return;
    let ChartLib = globalThis.Chart;
    if (!ChartLib) {
      try {
        const mod = await import('chart.js/auto');
        ChartLib = mod.default || mod.Chart || globalThis.Chart;
      } catch {
        return;
      }
    }
    if (!ChartLib) return;

    const prefersReduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const disableAnim = Boolean(forPrint || this.isPrintMode || prefersReduced);
    const pal = this._getChartPalette(theme, forPrint || this.isPrintMode);

    // Inline plugin: draw exact numeric score at the tail of each horizontal bar
    const barValueLabelsPlugin = {
      id: 'barValueLabels',
      afterDatasetsDraw(chart, args, pluginOptions) {
        const { ctx } = chart;
        const meta = chart.getDatasetMeta(0);
        const dataset = chart.data.datasets[0];
        if (!meta || !meta.data || !dataset) return;
        const labelColor = (pluginOptions && pluginOptions.color) || pal.valueLabelColor;
        ctx.save();
        ctx.fillStyle = labelColor;
        ctx.font = "600 11.5px 'Noto Sans TC', sans-serif";
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        meta.data.forEach((bar, index) => {
          const val = dataset.data[index];
          if (val === undefined || val === null) return;
          ctx.fillText(String(val), bar.x + 7, bar.y);
        });
        ctx.restore();
      },
    };

    // 1. 5D Trait Radar Chart
    const radarCanvas = this.container.querySelector('#chart-trait-radar');
    if (radarCanvas) {
      this.charts.radar = new ChartLib(radarCanvas, {
        type: 'radar',
        data: {
          labels: this.reportData.radar.labels,
          datasets: [{
            label: '個人能量指數',
            data: this.reportData.radar.values,
            backgroundColor: pal.accentFill,
            borderColor: pal.accent,
            borderWidth: 2.2,
            pointBackgroundColor: pal.accent,
            pointBorderColor: pal.pointBorder,
            pointBorderWidth: 1.5,
            pointRadius: 4.5,
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          layout: {
            padding: { top: 10, right: 16, bottom: 22, left: 16 },
          },
          animation: disableAnim ? false : { duration: 180 },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: pal.tooltipBg,
              titleColor: pal.tooltipTitle,
              bodyColor: pal.accent,
              callbacks: { label: (ctx) => ` ${ctx.raw} / 100` },
            },
          },
          scales: {
            r: {
              min: 30,
              max: 100,
              ticks: { display: false, stepSize: 20 },
              grid: { color: pal.gridColor },
              angleLines: { color: pal.gridColor },
              pointLabels: {
                color: pal.textMain,
                padding: (typeof window !== 'undefined' && window.innerWidth < 480) ? 5 : 8,
                font: () => ({
                  family: "'Noto Sans TC', sans-serif",
                  size: (typeof window !== 'undefined' && window.innerWidth < 480) ? 11 : 12,
                  weight: '600',
                }),
              },
            },
          },
        },
      });
    }

    // 2. Yearly 6-Domain Energy Horizontal Bar Chart (True 0-100 scale + end-of-bar value labels)
    const domainCanvas = this.container.querySelector('#chart-yearly-domains');
    if (domainCanvas) {
      const doms = this.reportData.metrics.domains;
      this.charts.domains = new ChartLib(domainCanvas, {
        type: 'bar',
        plugins: [barValueLabelsPlugin],
        data: {
          labels: doms.map((x) => x.label),
          datasets: [{
            label: `${this.horoscope.selectedYear} 領域能量`,
            data: doms.map((x) => x.score),
            backgroundColor: doms.map((x) => (x.score >= 76 ? pal.luColor : x.score <= 60 ? pal.jiColor : pal.accent)),
            borderRadius: 7,
            barPercentage: 0.62,
          }],
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          layout: {
            padding: { top: 4, right: 38, bottom: 4, left: 2 },
          },
          animation: disableAnim ? false : { duration: 180 },
          plugins: {
            legend: { display: false },
            barValueLabels: { color: pal.valueLabelColor },
            tooltip: {
              callbacks: { label: (ctx) => ` 能量指數：${ctx.raw} / 100` },
            },
          },
          scales: {
            x: {
              min: 0,
              max: 100,
              grid: { color: pal.gridColor },
              ticks: { color: pal.textMuted, stepSize: 20, font: { size: 11 } },
            },
            y: {
              grid: { display: false },
              ticks: { color: pal.textMain, font: { family: "'Noto Sans TC', sans-serif", size: 12, weight: '600' } },
            },
          },
        },
      });
    }

    // 3. 12 Lunar Months Energy Rhythm Line Chart (Bidirectional click + active halo)
    const monthCanvas = this.container.querySelector('#chart-monthly-rhythm');
    if (monthCanvas) {
      const mos = this.reportData.metrics.monthlyScores;
      const activeMoIdx = this.horoscope && this.horoscope.selectedMonthIndex;
      const selectedMonthHaloPlugin = {
        id: 'selectedMonthHalo',
        afterDatasetsDraw(chart, args, pluginOptions) {
          const targetListIdx = pluginOptions && pluginOptions.activeIndex;
          if (targetListIdx === null || targetListIdx === undefined) return;
          const dataPos = mos.findIndex((m) => m.listIndex === targetListIdx);
          if (dataPos < 0) return;
          const meta = chart.getDatasetMeta(0);
          const pt = meta && meta.data && meta.data[dataPos];
          if (!pt) return;
          const { ctx } = chart;
          ctx.save();
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 13, 0, Math.PI * 2);
          ctx.strokeStyle = (pluginOptions && pluginOptions.color) || pal.accent;
          ctx.lineWidth = 2;
          ctx.globalAlpha = 0.65;
          ctx.stroke();
          ctx.restore();
        },
      };

      this.charts.months = new ChartLib(monthCanvas, {
        type: 'line',
        plugins: [selectedMonthHaloPlugin],
        data: {
          labels: mos.map((m) => m.label),
          datasets: [{
            label: '流月推進能量',
            data: mos.map((m) => m.score),
            borderColor: pal.accent,
            backgroundColor: pal.accentFill,
            borderWidth: 2.2,
            fill: true,
            tension: 0.36,
            pointRadius: mos.map((m) => (m.listIndex === activeMoIdx ? 8 : 4)),
            pointHoverRadius: 9,
            pointHitRadius: 16,
            pointBackgroundColor: mos.map((m) => (m.score >= 78 ? pal.luColor : m.score <= 60 ? pal.jiColor : pal.accent)),
            pointBorderColor: mos.map((m) => (m.listIndex === activeMoIdx ? pal.textMain : pal.pointBorder)),
            pointBorderWidth: mos.map((m) => (m.listIndex === activeMoIdx ? 3 : 1.4)),
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: disableAnim ? false : { duration: 180 },
          onHover: (event, elements) => {
            if (event && event.native && event.native.target) {
              event.native.target.style.cursor = elements && elements.length ? 'pointer' : 'default';
            }
          },
          onClick: (event, elements) => {
            if (!elements || !elements.length) return;
            const dataIdx = elements[0].index;
            const picked = mos[dataIdx];
            if (picked && this.cb.onSelectMonth) {
              // Defer rerender past Chart.js internal event dispatch to avoid destroying active instance mid-handler
              const targetIdx = picked.listIndex;
              setTimeout(() => this.cb.onSelectMonth(targetIdx), 0);
            }
          },
          plugins: {
            legend: { display: false },
            selectedMonthHalo: { activeIndex: activeMoIdx, color: pal.accent },
            tooltip: {
              callbacks: {
                afterLabel: (ctx) => {
                  const m = mos[ctx.dataIndex];
                  return `流月命宮：${m.palaceTitle}（${m.ganZhi}）· 點擊查看戰術卡`;
                },
              },
            },
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { color: pal.textMuted, font: { family: "'Noto Sans TC', sans-serif", size: 10.5 } },
            },
            y: {
              min: 40,
              max: 100,
              grid: { color: pal.gridColor },
              ticks: { color: pal.textMuted, font: { size: 11 } },
            },
          },
        },
      });
    }
  }

  /**
   * Generate and download a high-resolution boutique PNG Summary Poster via html2canvas (lazy-loaded).
   * Uses CSS classes (zero inline style attributes for strict CSP) and toggles .is-exporting
   * to replace backdrop-filter blur with crisp solid surfaces during capture.
   */
  async exportSummaryPng(stageEl, theme = 'dark') {
    if (!stageEl || !this.chart || !this.reportData) {
      if (this.cb.onToast) this.cb.onToast('匯出元件尚未就緒，請稍後再試。');
      return;
    }

    let html2canvas = globalThis.html2canvas;
    if (!html2canvas) {
      try {
        if (this.cb.onToast) this.cb.onToast('正在載入高解析度匯出模組…');
        const mod = await import('html2canvas');
        html2canvas = mod.default || mod;
      } catch {
        if (this.cb.onToast) this.cb.onToast('PNG 匯出模組載入失敗，請確認網路或重新整理。');
        return;
      }
    }

    const isLight = theme === 'light';
    const bg = isLight ? '#F7F4EE' : '#0B0F19';
    const { meta } = this.chart;
    const d = this.reportData;
    const dec = this.horoscope.activeDecadal;
    const yr = this.horoscope.activeYearly;

    const branchGrid = [
      ['巳', '午', '未', '申'],
      ['辰', null, null, '酉'],
      ['卯', null, null, '戌'],
      ['寅', '丑', '子', '亥'],
    ];

    const miniGridHtml = branchGrid.flat().map((br) => {
      if (!br) return '';
      const p = this.chart.palaces.find((x) => x.earthlyBranch === br);
      return `
        <div class="png-mini-cell palace-area-${escapeHtml(br)} ${p.isLifePalace ? 'is-life' : ''}">
          <div class="png-mini-head">
            <strong class="png-mini-name">${escapeHtml(p.name)}${p.isBodyPalace ? '·身' : ''}</strong>
            <span>${escapeHtml(p.ganZhi)}</span>
          </div>
          <div class="png-mini-stars">
            ${p.isEmptyMajor ? '<span class="png-mini-empty">空宮 </span>' : ''}${escapeHtml(p.effectiveMajorStars.map((s) => `${s.name}${s.mutagen ? `[${s.mutagen}]` : ''}`).join(' '))}
          </div>
          <div class="png-mini-age">大限 ${p.decadal.range[0]}–${p.decadal.range[1]}</div>
        </div>
      `;
    }).join('');

    stageEl.innerHTML = `
      <div class="png-poster-root ${isLight ? 'is-light' : 'is-dark'}">
        <div class="png-poster-card">
          <div class="png-poster-header">
            <div>
              <div class="png-poster-kicker">STARLOG ASTROLABE · 星曜策個人策略摘要卡</div>
              <div class="png-poster-title">${escapeHtml(meta.nickname)}｜命格與 ${yr.year} 運勢速覽</div>
              <div class="png-poster-meta">陽曆 ${escapeHtml(meta.solarDate)} · 農曆 ${escapeHtml(meta.lunarDate)} · ${escapeHtml(meta.time)} · ${escapeHtml(meta.fiveElementsClass)}</div>
            </div>
            <div class="png-poster-meta-right">
              <div>命主 <strong>${escapeHtml(meta.soul)}</strong> · 身主 <strong>${escapeHtml(meta.body)}</strong></div>
              <div class="png-poster-pillars">${escapeHtml(meta.chineseDate)}</div>
            </div>
          </div>

          <div class="png-poster-headline">「${escapeHtml(d.lifeRead.headline)}」</div>
          <div class="png-poster-tags">
            ${(d.lifeRead.tags || []).map((t) => `<span class="png-poster-tag">${escapeHtml(t)}</span>`).join('')}
          </div>

          <div class="png-mini-grid">
            ${miniGridHtml}
            <div class="png-mini-center">
              <div class="png-mini-center-kicker">${escapeHtml(dec.ganZhi)}大限 × ${yr.year} ${escapeHtml(yr.ganZhi)}</div>
              <div class="png-mini-center-title">${escapeHtml(meta.fiveElementsClass)} · ${escapeHtml(meta.gender)}</div>
              <div class="png-mini-center-sub">流四化：${this.horoscope.mutagenPaths.yearly.map((m) => `${m.starName}${m.type}`).join('・')}</div>
            </div>
          </div>

          <div class="png-trait-row">
            ${d.radar.labels.map((lbl, i) => `
              <div>
                <div class="png-trait-label">${lbl}</div>
                <div class="png-trait-val">${d.radar.values[i]}</div>
                <svg class="png-trait-svg" viewBox="0 0 100 5" preserveAspectRatio="none" aria-hidden="true">
                  <rect x="0" y="0" width="100" height="5" rx="2.5" class="png-trait-track" />
                  <rect x="0" y="0" width="${d.radar.values[i]}" height="5" rx="2.5" class="png-trait-fill" />
                </svg>
              </div>
            `).join('')}
          </div>

          <div class="png-action-grid">
            <div class="png-action-box">
              <div class="png-action-title is-do">● ${yr.year} 最值得推進的 3 件事</div>
              ${d.doItems.map((x, idx) => `<div class="png-action-line">${idx + 1}. ${escapeHtml(x.title)}</div>`).join('')}
            </div>
            <div class="png-action-box">
              <div class="png-action-title is-avoid">● ${yr.year} 最該避開的 3 個慣性陷阱</div>
              ${d.avoidItems.map((x, idx) => `<div class="png-action-line">${idx + 1}. ${escapeHtml(x.title)}</div>`).join('')}
            </div>
          </div>

          <div class="png-poster-footer">
            <span>排盤核心：iztro v${escapeHtml(meta.iztroVersion)}（zh-TW） · 本報告僅供自我認識與策略參考</span>
            <span>星曜策・現代紫微星象儀</span>
          </div>
        </div>
      </div>
    `;

    document.documentElement.classList.add('is-exporting');
    try {
      if (this.cb.onToast) this.cb.onToast('正在產生高解析度 PNG 摘要長圖…');
      const canvas = await html2canvas(stageEl.firstElementChild, {
        scale: 2,
        useCORS: true,
        backgroundColor: bg,
        logging: false,
      });
      const link = document.createElement('a');
      link.download = `星曜策_${meta.nickname}_${yr.year}流年摘要.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      if (this.cb.onToast) this.cb.onToast('已下載高解析度 PNG 摘要卡片！');
    } catch (err) {
      if (this.cb.onToast) this.cb.onToast(`PNG 匯出失敗：${err.message}`);
    } finally {
      document.documentElement.classList.remove('is-exporting');
      stageEl.innerHTML = '';
    }
  }

  triggerPrintPdf() {
    this.enterPrintMode();
    window.print();
  }
}
