/**
 * app.js
 * Central reactive state coordinator for 星曜策 (Modern Zi Wei Dou Shu Astrolabe).
 * Connects astro-engine.js, chart-ui.js, and lazily loaded knowledge-base/report-engine modules.
 */

import '../css/tailwind.css';
import '../css/theme.css';

import {
  CHINESE_HOURS,
  CITY_PRESETS,
  SECT_PRESETS,
  SAMPLE_PROFILES,
  LUNAR_DAY_NAMES,
  HEAVENLY_STEMS_ORDER,
  MUTAGEN_CANDIDATE_STARS,
  STEM_MUTAGENS_BASE,
  ProfileStore,
  RulesStore,
  CustomMutagensStore,
  solarToLunar,
  lunarToSolar,
  getLunarYearMonths,
  getLunarMonthMaxDays,
  formatLunarDateLabel,
  previewCalendarConversion,
  detectHistoricalDstHint,
  shiftProfileShichen,
  encodeShareParams,
  decodeShareParams,
  padDateString,
  calculateTrueSolarTime,
  generateChart,
  resolveHoroscope,
} from './astro-engine.js';
import { ChartUI } from './chart-ui.js';
import { GuideUI } from './guide-ui.js';
import { translateRolePlainShort, translateRolePlainFull } from './plain-roles.js';

const PREF_THEME_KEY = 'ziwei_theme_v1';
const PREF_LAYOUT_KEY = 'ziwei_layout_v1';
const PREF_DETAIL_KEY = 'ziwei_detail_mode_v1';
const PREF_PLAIN_KEY = 'ziwei_plain_mode_v1';

const state = {
  theme: 'dark',
  desktopLayout: 'split',
  chartDetailMode: 'aesthetic',
  connMode: 'sanfang',
  plainMode: false,
  mobileView: 'cards',
  mobileScale: 0.90,
  drawerOpen: false,
  profile: null,
  chart: null,
  horoscope: null,
  horoscopeOpts: {
    mode: 'horoscope',
    decadalStepIndex: null,
    selectedYear: new Date().getFullYear(),
    selectedMonthIndex: null,
    selectedDailyDate: null,
  },
  selectedPalaceIndex: null,
  genderInput: '男',
  calendarInput: 'solar',
};

let chartUI = null;
let reportEngine = null;
let guideUI = null;
let reportLoadPromise = null;
let toastTimer = null;

function ensureReportAndKnowledge() {
  if (reportEngine) return Promise.resolve(reportEngine);
  if (reportLoadPromise) return reportLoadPromise;

  const container = document.getElementById('report-container');
  if (container && !container.children.length) {
    container.innerHTML = '<div class="surface-card p-8 text-center text-sm text-[var(--text-secondary)]">正在載入深度閱讀報告模組⋯</div>';
  }

  reportLoadPromise = Promise.all([
    import('./knowledge-base.js'),
    import('./report-engine.js'),
  ])
    .then(([kbMod, reportMod]) => {
      if (chartUI) chartUI.setKnowledgeBase(kbMod);
      reportEngine = new reportMod.ReportEngine(document.getElementById('report-container'), {
        onToast: showToast,
        onSelectMonth: (monthListIndex) => {
          handleHoroscopeChange(
            { mode: 'horoscope', selectedMonthIndex: monthListIndex, selectedDailyDate: null },
            { scrollToTactical: true },
          );
        },
        onSelectProblemPalace: (palaceName, sectionSelector) => {
          if (state.chart && state.chart.palaceByName[palaceName]) {
            const idx = state.chart.palaceByName[palaceName].index;
            state.selectedPalaceIndex = idx;
            if (chartUI) chartUI.selectPalace(idx, false);
          }
          if (state.desktopLayout === 'chart') applyDesktopLayout('split');
          if (sectionSelector) {
            setTimeout(() => {
              document.querySelector(sectionSelector)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 60);
          }
        },
      });
      if (state.chart && state.horoscope) {
        reportEngine.render(state.chart, state.horoscope, state.theme);
      }
      return reportEngine;
    })
    .catch((err) => {
      reportLoadPromise = null;
      console.error('[ZiWei Report Loader Error]', err);
      showToast('深度報告模組載入失敗，請重新整理頁面');
      return null;
    });

  return reportLoadPromise;
}

function showToast(message, options = {}) {
  const el = document.getElementById('app-toast');
  if (!el) return;
  const duration = options.duration || (options.onAction ? 6000 : 3000);
  el.innerHTML = '';

  const textSpan = document.createElement('span');
  textSpan.textContent = message;
  el.appendChild(textSpan);

  if (options.actionLabel && typeof options.onAction === 'function') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toast-action-btn';
    btn.textContent = options.actionLabel;
    btn.addEventListener('click', () => {
      el.classList.remove('is-visible');
      if (toastTimer) clearTimeout(toastTimer);
      options.onAction();
    });
    el.appendChild(btn);
  }

  el.classList.add('is-visible');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('is-visible');
  }, duration);
}

function loadPrefs() {
  try {
    const savedTheme = localStorage.getItem(PREF_THEME_KEY);
    if (savedTheme === 'light' || savedTheme === 'dark') state.theme = savedTheme;
    const savedLayout = localStorage.getItem(PREF_LAYOUT_KEY);
    if (['split', 'chart', 'report'].includes(savedLayout)) state.desktopLayout = savedLayout;
    const savedDetail = localStorage.getItem(PREF_DETAIL_KEY);
    if (savedDetail === 'aesthetic' || savedDetail === 'pro') state.chartDetailMode = savedDetail;
    state.plainMode = localStorage.getItem(PREF_PLAIN_KEY) === '1';
  } catch {
    // ignore storage restriction
  }
}

function applyConnMode(mode) {
  state.connMode = mode === 'flying' ? 'flying' : 'sanfang';
  document.querySelectorAll('[data-conn-mode]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.connMode === state.connMode);
  });
  if (chartUI) chartUI.setConnMode(state.connMode);
}

function applyPlainMode(enabled) {
  state.plainMode = Boolean(enabled);
  const btn = document.getElementById('btn-toggle-plain');
  if (btn) {
    btn.classList.toggle('is-active', state.plainMode);
    btn.setAttribute('aria-pressed', String(state.plainMode));
  }
  try {
    localStorage.setItem(PREF_PLAIN_KEY, state.plainMode ? '1' : '0');
  } catch {
    // ignore
  }
  if (chartUI) chartUI.setPlainMode(state.plainMode);
}

function applyTheme(theme, rerenderCharts = true) {
  state.theme = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', state.theme);
  const lbl = document.getElementById('theme-toggle-label');
  if (lbl) lbl.textContent = state.theme === 'dark' ? '宣紙墨韻' : '星夜鎏金';
  try {
    localStorage.setItem(PREF_THEME_KEY, state.theme);
  } catch {
    // ignore
  }
  if (rerenderCharts && state.chart && state.horoscope) {
    if (chartUI) chartUI.scheduleRedrawConnections();
    if (reportEngine) reportEngine.render(state.chart, state.horoscope, state.theme);
  }
}

function applyDesktopLayout(layout) {
  state.desktopLayout = ['split', 'chart', 'report'].includes(layout) ? layout : 'split';
  const grid = document.getElementById('workspace-grid');
  if (grid) grid.setAttribute('data-layout', state.desktopLayout);
  document.querySelectorAll('[data-layout-btn]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.layoutBtn === state.desktopLayout);
  });
  try {
    localStorage.setItem(PREF_LAYOUT_KEY, state.desktopLayout);
  } catch {
    // ignore
  }
  if (chartUI) {
    setTimeout(() => chartUI.scheduleRedrawConnections(), 40);
  }
}

function applyDetailMode(mode) {
  state.chartDetailMode = mode === 'pro' ? 'pro' : 'aesthetic';
  document.querySelectorAll('[data-detail-mode]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.detailMode === state.chartDetailMode);
  });
  try {
    localStorage.setItem(PREF_DETAIL_KEY, state.chartDetailMode);
  } catch {
    // ignore
  }
  if (chartUI && state.chart && state.horoscope) {
    chartUI.setDetailMode(state.chartDetailMode);
    chartUI.renderGrid();
    chartUI.applyFocusClasses();
    chartUI.scheduleRedrawConnections();
    requestAnimationFrame(syncMobileZoomViewportHeight);
  }
}

function syncMobileZoomViewportHeight() {
  const pane = document.getElementById('astrolabe-pane');
  const scaleInner = pane?.querySelector('.astrolabe-scale-inner');
  if (!pane || !scaleInner) return;
  if (window.innerWidth <= 767 && state.mobileView === 'zoom') {
    const rawH = scaleInner.offsetHeight;
    if (rawH > 0) {
      const scaledH = Math.ceil(rawH * state.mobileScale) + 8;
      pane.style.setProperty('--mobile-scaled-height', `${scaledH}px`);
      return;
    }
  }
  pane.style.removeProperty('--mobile-scaled-height');
}

function applyMobileView(view) {
  state.mobileView = view === 'zoom' ? 'zoom' : 'cards';
  const pane = document.getElementById('astrolabe-pane');
  const zoomBar = document.getElementById('mobile-zoom-bar');
  if (pane) pane.setAttribute('data-mobile-view', state.mobileView);
  if (zoomBar) {
    zoomBar.classList.toggle('hidden', state.mobileView !== 'zoom');
    zoomBar.classList.toggle('flex', state.mobileView === 'zoom');
  }
  document.querySelectorAll('[data-mobile-view-btn]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.mobileViewBtn === state.mobileView);
  });
  if (state.mobileView === 'zoom') {
    requestAnimationFrame(() => {
      syncMobileZoomViewportHeight();
      if (chartUI) chartUI.scheduleRedrawConnections();
    });
  } else {
    syncMobileZoomViewportHeight();
  }
}

function setMobileScale(scale) {
  state.mobileScale = Math.max(0.65, Math.min(1.3, Number(scale.toFixed(2))));
  const pane = document.getElementById('astrolabe-pane');
  const label = document.getElementById('mobile-zoom-label');
  if (pane) pane.style.setProperty('--mobile-chart-scale', String(state.mobileScale));
  if (label) label.textContent = `${Math.round(state.mobileScale * 100)}%`;
  requestAnimationFrame(() => {
    syncMobileZoomViewportHeight();
    if (chartUI) chartUI.scheduleRedrawConnections();
  });
}

function toggleDrawer(forceOpen = null) {
  state.drawerOpen = forceOpen === null ? !state.drawerOpen : Boolean(forceOpen);
  const drawer = document.getElementById('input-drawer');
  const backdrop = document.getElementById('drawer-backdrop');
  if (drawer) drawer.classList.toggle('is-open', state.drawerOpen);
  if (backdrop) backdrop.classList.toggle('is-open', state.drawerOpen);
}

function populateStaticSelects() {
  // 13 Chinese Hours
  const hourSel = document.getElementById('input-hour');
  if (hourSel) {
    hourSel.innerHTML = CHINESE_HOURS.map((h) => `
      <option value="${h.index}">${h.label}（${h.range}）${h.note ? ` — ${h.note}` : ''}</option>
    `).join('');
  }

  // Sect Presets
  const sectSel = document.getElementById('input-sect');
  if (sectSel) {
    sectSel.innerHTML = Object.values(SECT_PRESETS).map((s) => `
      <option value="${s.id}">${s.label}</option>
    `).join('');
  }

  // City Presets grouped (including custom longitude/UTC for overseas births)
  const citySel = document.getElementById('input-city');
  if (citySel) {
    const groups = ['台灣主要縣市', '亞洲主要城市', '自訂與海外'];
    citySel.innerHTML = groups.map((g) => `
      <optgroup label="${g}">
        ${CITY_PRESETS.filter((c) => c.group === g).map((c) => (
          c.id === 'custom'
            ? `<option value="custom">${c.name}</option>`
            : `<option value="${c.id}">${c.name}（${c.longitude}°E / UTC+${c.utcOffset}）</option>`
        )).join('')}
      </optgroup>
    `).join('');
  }

  // Lunar Years (1920..2050)
  const lunarYearSel = document.getElementById('input-lunar-year');
  if (lunarYearSel) {
    const years = [];
    for (let y = 2050; y >= 1920; y -= 1) {
      years.push(`<option value="${y}">${y} 年</option>`);
    }
    lunarYearSel.innerHTML = years.join('');
  }
}

function populateLunarMonths(year, targetMonth = 1, targetIsLeap = false) {
  const monthSel = document.getElementById('input-lunar-month');
  if (!monthSel) return;
  const months = getLunarYearMonths(year);
  monthSel.innerHTML = months.map((m) => `
    <option value="${m.value}">${m.label}</option>
  `).join('');
  const desiredVal = targetIsLeap ? `${targetMonth}-leap` : String(targetMonth);
  const exists = months.some((m) => m.value === desiredVal);
  monthSel.value = exists ? desiredVal : String(targetMonth);
}

function populateLunarDays(year, month, isLeap, targetDay = 1) {
  const daySel = document.getElementById('input-lunar-day');
  if (!daySel) return;
  const maxDays = getLunarMonthMaxDays(year, month, isLeap);
  const opts = [];
  for (let d = 1; d <= maxDays; d += 1) {
    opts.push(`<option value="${d}">${LUNAR_DAY_NAMES[d]}</option>`);
  }
  daySel.innerHTML = opts.join('');
  daySel.value = String(Math.max(1, Math.min(Number(targetDay) || 1, maxDays)));
}

function readLunarInputs() {
  const y = Number(document.getElementById('input-lunar-year').value) || 1989;
  const mVal = String(document.getElementById('input-lunar-month').value || '1');
  const isLeap = mVal.endsWith('-leap');
  const m = Number(mVal.replace('-leap', '')) || 1;
  const d = Number(document.getElementById('input-lunar-day').value) || 1;
  return { lunarYear: y, lunarMonth: m, lunarDay: d, isLeap };
}

function setLunarInputs({ lunarYear, lunarMonth, lunarDay, isLeap = false }) {
  const ySel = document.getElementById('input-lunar-year');
  if (ySel) ySel.value = String(lunarYear);
  populateLunarMonths(lunarYear, lunarMonth, isLeap);
  const actual = readLunarInputs();
  populateLunarDays(lunarYear, actual.lunarMonth, actual.isLeap, lunarDay);
}

function updateCalendarWrapVisibility() {
  const isLunar = state.calendarInput === 'lunar';
  document.getElementById('solar-date-wrap').classList.toggle('hidden', isLunar);
  document.getElementById('lunar-date-wrap').classList.toggle('hidden', !isLunar);
  document.querySelectorAll('[data-calendar-btn]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.calendarBtn === state.calendarInput);
  });
  updateDateConvertHint();
}

function updateDateConvertHint() {
  const hint = document.getElementById('date-convert-hint');
  if (!hint) return;
  try {
    const useTst = Boolean(document.getElementById('input-use-tst')?.checked);
    const fixLeap = document.getElementById('input-fix-leap')?.checked !== false;
    let tIdx = Number(document.getElementById('input-hour')?.value) || 0;
    let effectiveSolarDate = document.getElementById('input-date')?.value || '';

    if (state.calendarInput === 'lunar') {
      const lv = readLunarInputs();
      if (useTst) {
        const sBase = lunarToSolar(lv).solarDateStr;
        const tst = calculateTrueSolarTime({
          solarDateStr: sBase,
          clockTime: document.getElementById('input-clock-time')?.value || '12:00',
          longitude: Number(document.getElementById('input-longitude')?.value) || 121.56,
          utcOffset: Number(document.getElementById('input-utc')?.value) || 8,
        });
        tIdx = tst.adjustedTimeIndex;
        effectiveSolarDate = tst.adjustedDateStr;
      }
      const prev = useTst
        ? previewCalendarConversion({ calendarType: 'solar', dateStr: effectiveSolarDate, timeIndex: tIdx, fixLeap })
        : previewCalendarConversion({ calendarType: 'lunar', ...lv, timeIndex: tIdx, fixLeap });
      const rolloverTag = prev.isLateRatRollover ? '<span class="late-rat-pill">晚子時自動換日</span>' : '';
      hint.innerHTML = prev.isLateRatRollover
        ? `排盤農曆：${prev.lunarLabel}（國曆 ${prev.solarDateStr}）${rolloverTag}`
        : `對應國曆：${prev.solarDateStr}${prev.maxDays ? `（本月共 ${prev.maxDays} 日）` : ''}`;
    } else {
      if (!effectiveSolarDate) { hint.textContent = ''; return; }
      if (useTst) {
        const tst = calculateTrueSolarTime({
          solarDateStr: effectiveSolarDate,
          clockTime: document.getElementById('input-clock-time')?.value || '12:00',
          longitude: Number(document.getElementById('input-longitude')?.value) || 121.56,
          utcOffset: Number(document.getElementById('input-utc')?.value) || 8,
        });
        tIdx = tst.adjustedTimeIndex;
        effectiveSolarDate = tst.adjustedDateStr;
      }
      const prev = previewCalendarConversion({ calendarType: 'solar', dateStr: effectiveSolarDate, timeIndex: tIdx, fixLeap });
      const rolloverTag = prev.isLateRatRollover ? '<span class="late-rat-pill">晚子時自動換日</span>' : '';
      hint.innerHTML = `對應農曆：${prev.lunarLabel}${rolloverTag}`;
    }
  } catch {
    hint.textContent = '';
  }
}

function syncHourLockForTst() {
  const useTst = Boolean(document.getElementById('input-use-tst')?.checked);
  const hourSel = document.getElementById('input-hour');
  const lockHint = document.getElementById('hour-tst-lock-hint');
  if (hourSel) hourSel.disabled = useTst;
  if (lockHint) lockHint.classList.toggle('hidden', !useTst);
  if (useTst && hourSel) {
    try {
      const solarDateStr = getEffectiveSolarDateFromForm();
      const clockTime = document.getElementById('input-clock-time')?.value || '12:00';
      const longitude = Number(document.getElementById('input-longitude')?.value) || 121.56;
      const utcOffset = Number(document.getElementById('input-utc')?.value) || 8;
      const res = calculateTrueSolarTime({ solarDateStr, clockTime, longitude, utcOffset });
      hourSel.value = String(res.adjustedTimeIndex);
    } catch {
      // ignore invalid date input
    }
  }
}

function getEffectiveSolarDateFromForm() {
  if (state.calendarInput === 'lunar') {
    try {
      return lunarToSolar(readLunarInputs()).solarDateStr;
    } catch {
      return '1989-09-16';
    }
  }
  return document.getElementById('input-date').value || '1989-09-16';
}

function syncFormFromProfile(profile) {
  document.getElementById('input-nickname').value = profile.nickname || '';
  document.getElementById('input-hour').value = String(profile.timeIndex ?? 6);
  document.getElementById('input-fix-leap').checked = profile.fixLeap !== false;
  document.getElementById('input-sect').value = profile.sect || 'default';
  const rules = RulesStore.get();
  const ydEl = document.getElementById('input-year-divide');
  const hdEl = document.getElementById('input-horoscope-divide');
  const adEl = document.getElementById('input-age-divide');
  if (ydEl) ydEl.value = profile.yearDivide || rules.yearDivide;
  if (hdEl) hdEl.value = profile.horoscopeDivide || rules.horoscopeDivide;
  if (adEl) adEl.value = profile.ageDivide || rules.ageDivide;
  document.getElementById('input-use-tst').checked = Boolean(profile.useTrueSolarTime);
  const dstEl = document.getElementById('input-use-dst');
  if (dstEl) dstEl.checked = Boolean(profile.isDst);
  document.getElementById('input-clock-time').value = profile.clockTime || '12:15';
  document.getElementById('input-city').value = profile.cityId || 'taipei';
  document.getElementById('input-longitude').value = String(profile.longitude ?? 121.56);
  document.getElementById('input-utc').value = String(profile.utcOffset ?? 8);

  state.genderInput = profile.gender === '女' ? '女' : '男';
  state.calendarInput = profile.calendarType === 'lunar' ? 'lunar' : 'solar';

  if (state.calendarInput === 'lunar') {
    const [ly, lm, ld] = padDateString(profile.dateStr || '1994-05-15').split('-').map(Number);
    setLunarInputs({ lunarYear: ly, lunarMonth: lm, lunarDay: ld, isLeap: Boolean(profile.isLeapMonth) });
    try {
      document.getElementById('input-date').value = lunarToSolar({ lunarYear: ly, lunarMonth: lm, lunarDay: ld, isLeap: Boolean(profile.isLeapMonth) }).solarDateStr;
    } catch {
      document.getElementById('input-date').value = '1989-09-16';
    }
  } else {
    const sDate = padDateString(profile.dateStr || '1989-09-16');
    document.getElementById('input-date').value = sDate;
    try {
      setLunarInputs(solarToLunar(sDate));
    } catch {
      setLunarInputs({ lunarYear: 1989, lunarMonth: 8, lunarDay: 17, isLeap: false });
    }
  }

  document.querySelectorAll('[data-gender-btn]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.genderBtn === state.genderInput);
  });
  updateCalendarWrapVisibility();
  document.getElementById('tst-fields-wrap').classList.toggle('hidden', !profile.useTrueSolarTime);
  syncHourLockForTst();
  updateSectDescription();
  updateTstPreview();
  updateDateConvertHint();
}

function readProfileFromForm() {
  const nickname = document.getElementById('input-nickname').value.trim() || '命主';
  let dateStr;
  let isLeapMonth = false;
  if (state.calendarInput === 'lunar') {
    const lv = readLunarInputs();
    dateStr = `${String(lv.lunarYear).padStart(4, '0')}-${String(lv.lunarMonth).padStart(2, '0')}-${String(lv.lunarDay).padStart(2, '0')}`;
    isLeapMonth = lv.isLeap;
  } else {
    dateStr = padDateString(document.getElementById('input-date').value || '1989-09-16');
  }

  return {
    id: state.profile && !state.profile.isSample ? state.profile.id : undefined,
    isSample: false,
    name: nickname,
    nickname,
    gender: state.genderInput,
    calendarType: state.calendarInput,
    dateStr,
    timeIndex: Number(document.getElementById('input-hour').value) || 0,
    isLeapMonth,
    fixLeap: document.getElementById('input-fix-leap').checked,
    sect: document.getElementById('input-sect').value || 'default',
    yearDivide: document.getElementById('input-year-divide')?.value || 'normal',
    horoscopeDivide: document.getElementById('input-horoscope-divide')?.value || 'normal',
    ageDivide: document.getElementById('input-age-divide')?.value || 'normal',
    useTrueSolarTime: document.getElementById('input-use-tst').checked,
    isDst: Boolean(document.getElementById('input-use-dst')?.checked),
    clockTime: document.getElementById('input-clock-time').value || '12:00',
    cityId: document.getElementById('input-city').value || 'taipei',
    longitude: Number(document.getElementById('input-longitude').value) || 121.56,
    utcOffset: Number(document.getElementById('input-utc').value) || 8,
  };
}

function updateSectDescription() {
  const sectId = document.getElementById('input-sect').value || 'default';
  const info = SECT_PRESETS[sectId] || SECT_PRESETS.default;
  const el = document.getElementById('sect-summary-text');
  const scopeEl = document.getElementById('sect-scope-note');
  if (el) el.textContent = info.summary;
  if (scopeEl) scopeEl.textContent = info.scopeNote || '';
}

function updateTstPreview() {
  const enabled = document.getElementById('input-use-tst').checked;
  const box = document.getElementById('tst-preview-box');
  const dstHintEl = document.getElementById('dst-historical-hint');
  const isDst = Boolean(document.getElementById('input-use-dst')?.checked);
  const cityId = document.getElementById('input-city')?.value || 'taipei';
  syncHourLockForTst();
  if (!enabled || !box) {
    if (dstHintEl) dstHintEl.classList.add('hidden');
    return;
  }
  const solarDateStr = getEffectiveSolarDateFromForm();
  const clockTime = document.getElementById('input-clock-time').value || '12:00';
  const longitude = Number(document.getElementById('input-longitude').value) || 121.56;
  const utcOffset = Number(document.getElementById('input-utc').value) || 8;

  if (dstHintEl) {
    const hintMsg = !isDst ? detectHistoricalDstHint(solarDateStr, cityId) : null;
    dstHintEl.textContent = hintMsg || '';
    dstHintEl.classList.toggle('hidden', !hintMsg);
  }

  try {
    const res = calculateTrueSolarTime({ solarDateStr, clockTime, longitude, utcOffset, isDst });
    const hourSel = document.getElementById('input-hour');
    if (hourSel) hourSel.value = String(res.adjustedTimeIndex);
    const dstNote = res.isDst ? '夏令時 -60 分，' : '';
    box.innerHTML = `預覽校正：鐘錶 <strong>${res.originalDateStr} ${res.originalTimeStr}</strong> → 真太陽時 <strong>${res.adjustedDateStr} ${res.adjustedTimeStr}</strong>（${dstNote}經度差 ${res.lonDiffMinutes >= 0 ? '+' : ''}${res.lonDiffMinutes} 分，均時差 ${res.eotMinutes >= 0 ? '+' : ''}${res.eotMinutes} 分，合計 ${res.deltaMinutes >= 0 ? '+' : ''}${res.deltaMinutes} 分）→ 對應 <strong>${res.hourLabel}（${res.hourRange}）</strong>${res.dayShift !== 0 ? `〔跨日 ${res.dayShift > 0 ? '+1' : '-1'} 日〕` : ''}${res.adjustedTimeIndex === 12 ? '<span class="late-rat-pill">晚子時自動換日</span>' : ''}`;
  } catch {
    box.textContent = '請輸入有效日期與經度以預覽真太陽時校正。';
  }
}

function updateShichenStepperBadge() {
  const badge = document.getElementById('current-shichen-badge');
  if (badge && state.chart) {
    const hr = CHINESE_HOURS[state.chart.meta.timeIndex] || CHINESE_HOURS[6];
    badge.textContent = hr.label;
  }
}

function openCustomMutagensModal() {
  const backdrop = document.getElementById('custom-mutagens-backdrop');
  const tbody = document.getElementById('custom-mutagens-tbody');
  const errEl = document.getElementById('custom-mutagens-error');
  if (!backdrop || !tbody) return;
  if (errEl) { errEl.classList.add('hidden'); errEl.textContent = ''; }
  const table = CustomMutagensStore.getFullTable(document.getElementById('input-sect')?.value === 'custom' ? 'default' : (document.getElementById('input-sect')?.value || 'default'));
  const starSet = new Set(['甲', '戊', '庚', '壬', '癸']);

  const renderRows = (tbl) => {
    tbody.innerHTML = HEAVENLY_STEMS_ORDER.map((stem) => {
      const vals = tbl[stem] || STEM_MUTAGENS_BASE[stem];
      const cells = ['祿', '權', '科', '忌'].map((mType, mIdx) => {
        const opts = MUTAGEN_CANDIDATE_STARS.map((st) => `<option value="${st}" ${st === vals[mIdx] ? 'selected' : ''}>${st}</option>`).join('');
        return `<td><select class="field-select !py-1 !px-2 !text-xs" data-cm-stem="${stem}" data-cm-idx="${mIdx}" aria-label="${stem}干化${mType}星曜">${opts}</select></td>`;
      }).join('');
      return `<tr><td class="font-serif-tc font-bold whitespace-nowrap">${stem}${starSet.has(stem) ? ' <span class="text-[var(--accent-primary-strong)]">★</span>' : ''}</td>${cells}</tr>`;
    }).join('');
  };
  renderRows(table);

  backdrop.querySelectorAll('[data-cm-preset]').forEach((btn) => {
    btn.onclick = () => {
      const presetId = btn.dataset.cmPreset;
      const presetObj = {};
      HEAVENLY_STEMS_ORDER.forEach((stem) => {
        presetObj[stem] = [...((SECT_PRESETS[presetId] && SECT_PRESETS[presetId].mutagens[stem]) || STEM_MUTAGENS_BASE[stem])];
      });
      renderRows(presetObj);
      if (errEl) errEl.classList.add('hidden');
    };
  });

  backdrop.hidden = false;
  backdrop.setAttribute('aria-hidden', 'false');
  requestAnimationFrame(() => backdrop.classList.add('is-open'));
}

function closeCustomMutagensModal() {
  const backdrop = document.getElementById('custom-mutagens-backdrop');
  if (!backdrop) return;
  backdrop.classList.remove('is-open');
  backdrop.setAttribute('aria-hidden', 'true');
  setTimeout(() => { backdrop.hidden = true; }, 160);
}

function getProfileDisplayMeta(p) {
  let baseLabel = p.calendarType === 'lunar'
    ? `農曆 ${formatLunarDateLabel(p.dateStr, p.isLeapMonth)}`
    : `國曆 ${padDateString(p.dateStr)}`;
  let hourLabel = (CHINESE_HOURS[p.timeIndex] || CHINESE_HOURS[0]).label;
  let tstBadge = '';

  if (p.useTrueSolarTime) {
    if (p.calibratedMeta && p.calibratedMeta.effectiveSolarDate) {
      baseLabel = `國曆 ${p.calibratedMeta.effectiveSolarDate}`;
      hourLabel = (CHINESE_HOURS[p.calibratedMeta.effectiveTimeIndex] || CHINESE_HOURS[0]).label;
      tstBadge = `真太陽時 ${p.calibratedMeta.tstAdjustedTime || ''}`;
    } else {
      try {
        const sDate = p.calendarType === 'lunar'
          ? lunarToSolar({
              lunarYear: Number(p.dateStr.split('-')[0]),
              lunarMonth: Number(p.dateStr.split('-')[1]),
              lunarDay: Number(p.dateStr.split('-')[2]),
              isLeap: Boolean(p.isLeapMonth),
            }).solarDateStr
          : p.dateStr;
        const tst = calculateTrueSolarTime({
          solarDateStr: sDate,
          clockTime: p.clockTime || '12:00',
          longitude: Number(p.longitude ?? 121.56),
          utcOffset: Number(p.utcOffset ?? 8),
        });
        baseLabel = `國曆 ${tst.adjustedDateStr}`;
        hourLabel = tst.hourLabel;
        tstBadge = `真太陽時 ${tst.adjustedTimeStr}`;
      } catch {
        tstBadge = '真太陽時';
      }
    }
  }

  return { baseLabel, hourLabel, tstBadge };
}

function renderSavedProfilesList() {
  const listEl = document.getElementById('saved-profiles-list');
  if (!listEl) return;
  const all = ProfileStore.listWithSamples();

  listEl.innerHTML = all.map((p) => {
    const isActive = state.profile && state.profile.id === p.id;
    const { baseLabel, hourLabel, tstBadge } = getProfileDisplayMeta(p);
    return `
      <div class="p-2.5 rounded-xl border transition-all ${isActive ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)]' : 'border-[var(--border-card)] bg-[var(--bg-secondary)]'}">
        <div class="flex items-start justify-between gap-2">
          <button type="button" class="text-left flex-1 min-w-0 cursor-pointer" data-load-profile="${p.id}" aria-label="載入命例 ${p.name || p.nickname}">
            <div class="font-medium text-sm text-[var(--text-primary)] truncate">${p.name || p.nickname}</div>
            <div class="text-[0.7rem] text-[var(--text-secondary)] mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span>${baseLabel} · ${hourLabel} · ${p.gender}</span>
              ${tstBadge ? `<span class="text-[0.62rem] px-1.5 py-0.2 rounded border border-[var(--mutagen-ke-border)] bg-[var(--mutagen-ke-bg)] text-[var(--mutagen-ke-text)]">${tstBadge}</span>` : ''}
            </div>
          </button>
          <div class="flex items-center gap-1 flex-shrink-0">
            ${p.isSample ? '<span class="text-[0.62rem] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-card)] text-[var(--text-muted)]">範例</span>' : `
              <button type="button" class="text-[0.68rem] px-1.5 py-0.5 rounded border border-[var(--border-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer" data-rename-profile="${p.id}" aria-label="重新命名命例 ${p.name || p.nickname}">改名</button>
              <button type="button" class="text-[0.68rem] px-1.5 py-0.5 rounded border border-[var(--mutagen-ji-border)] text-[var(--mutagen-ji-text)] cursor-pointer" data-delete-profile="${p.id}" aria-label="刪除命例 ${p.name || p.nickname}">刪除</button>
            `}
          </div>
        </div>
      </div>
    `;
  }).join('');

  listEl.querySelectorAll('[data-load-profile]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = all.find((x) => x.id === btn.dataset.loadProfile);
      if (!target) return;
      const toLoad = target.isSample ? applySampleWithUserPrefs(target) : { profile: target, keptPrefs: false };
      loadAndRenderProfile(toLoad.profile, { resetHoroscope: true });
      showToast(toLoad.keptPrefs
        ? `已載入「${target.nickname}」（已保留目前的真太陽時／流派設定）`
        : `已載入「${target.nickname || target.name}」命盤`);
    });
  });

  listEl.querySelectorAll('[data-rename-profile]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = all.find((x) => x.id === btn.dataset.renameProfile);
      if (!target) return;
      const nextName = window.prompt('請輸入新的命例名稱：', target.name || target.nickname);
      if (nextName && nextName.trim()) {
        ProfileStore.rename(target.id, nextName.trim());
        if (state.profile && state.profile.id === target.id) {
          state.profile.name = nextName.trim();
          state.profile.nickname = nextName.trim();
          state.chart.meta.nickname = nextName.trim();
          updateTopbarLabel();
        }
        renderSavedProfilesList();
        showToast('命例名稱已更新');
      }
    });
  });

  listEl.querySelectorAll('[data-delete-profile]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.deleteProfile;
      const wasActive = Boolean(state.profile && state.profile.id === id);
      const { removed, index } = ProfileStore.remove(id);
      if (wasActive) {
        const fallback = ProfileStore.getInitialProfile();
        loadAndRenderProfile(fallback, { resetHoroscope: false, resetSelectedPalace: false });
      } else {
        renderSavedProfilesList();
      }
      if (removed) {
        showToast(`已刪除命例「${removed.name || removed.nickname}」`, {
          actionLabel: '復原',
          duration: 5000,
          onAction: () => {
            ProfileStore.restore(removed, index);
            if (wasActive) {
              loadAndRenderProfile(removed, { resetHoroscope: false, resetSelectedPalace: false });
            } else {
              renderSavedProfilesList();
            }
            showToast(`已復原命例「${removed.name || removed.nickname}」`);
          },
        });
      }
    });
  });
}

function applySampleWithUserPrefs(sample) {
  const curUseTst = document.getElementById('input-use-tst')?.checked;
  const curSect = document.getElementById('input-sect')?.value || 'default';
  const keptPrefs = Boolean(curUseTst || curSect !== 'default');
  if (!keptPrefs) return { profile: { ...sample }, keptPrefs: false };
  return {
    keptPrefs: true,
    profile: {
      ...sample,
      useTrueSolarTime: Boolean(curUseTst),
      sect: curSect,
      cityId: document.getElementById('input-city')?.value || sample.cityId,
      longitude: Number(document.getElementById('input-longitude')?.value) || sample.longitude,
      utcOffset: Number(document.getElementById('input-utc')?.value) || sample.utcOffset,
    },
  };
}

function updateTopbarLabel() {
  const lbl = document.getElementById('topbar-profile-label');
  const mobLbl = document.getElementById('topbar-profile-label-mobile');
  const btn = document.getElementById('btn-toggle-drawer');
  if (!state.chart) return;
  const isSample = Boolean(state.profile && state.profile.isSample);
  if (lbl) {
    lbl.textContent = isSample
      ? `輸入我的生辰 · ${state.chart.meta.nickname}`
      : `${state.chart.meta.nickname} · ${state.chart.meta.fiveElementsClass}`;
  }
  if (mobLbl) {
    mobLbl.textContent = isSample ? '輸入生辰' : '排盤';
  }
  if (btn) {
    btn.classList.toggle('is-sample-cta', isSample);
  }
}

function loadAndRenderProfile(profile, { resetHoroscope = false, resetSelectedPalace = true } = {}) {
  try {
    state.profile = { ...profile };
    state.chart = generateChart(state.profile);

    if (resetHoroscope) {
      state.horoscopeOpts = {
        mode: 'horoscope',
        decadalStepIndex: null,
        selectedYear: new Date().getFullYear(),
        selectedMonthIndex: null,
        selectedDailyDate: null,
      };
    }

    state.horoscope = resolveHoroscope(state.chart, state.horoscopeOpts);
    if (resetSelectedPalace || state.selectedPalaceIndex === null) {
      state.selectedPalaceIndex = state.chart.meta.lifePalaceIndex;
    }

    syncFormFromProfile(state.profile);
    updateTopbarLabel();
    updateShichenStepperBadge();
    renderSavedProfilesList();

    chartUI.render(state.chart, state.horoscope, {
      selectedPalaceIndex: state.selectedPalaceIndex,
      chartDetailMode: state.chartDetailMode,
      connMode: state.connMode,
      plainMode: state.plainMode,
      hasUserProfiles: ProfileStore.list().length > 0,
    });
    requestAnimationFrame(syncMobileZoomViewportHeight);
    if (reportEngine) {
    reportEngine.render(state.chart, state.horoscope, state.theme);
  } else {
    ensureReportAndKnowledge();
  }
  } catch (err) {
    showToast(`排盤失敗：${err.message}`);
    console.error('[ZiWei App Error]', err);
  }
}

function handleHoroscopeChange(patch, uiOpts = {}) {
  const nextOpts = { ...state.horoscopeOpts, ...patch };
  if ('decadalStepIndex' in patch && patch.decadalStepIndex !== null && !('selectedYear' in patch) && !patch.syncFromDaily) {
    nextOpts.selectedYear = null;
  }
  state.horoscope = resolveHoroscope(state.chart, nextOpts);
  state.horoscopeOpts = {
    mode: state.horoscope.mode,
    decadalStepIndex: state.horoscope.decadalStepIndex,
    selectedYear: state.horoscope.selectedYear,
    selectedMonthIndex: state.horoscope.selectedMonthIndex,
    selectedDailyDate: state.horoscope.selectedDailyDate,
  };

  chartUI.render(state.chart, state.horoscope, {
    selectedPalaceIndex: state.selectedPalaceIndex,
    chartDetailMode: state.chartDetailMode,
    connMode: state.connMode,
    plainMode: state.plainMode,
    hasUserProfiles: ProfileStore.list().length > 0,
  });
  requestAnimationFrame(syncMobileZoomViewportHeight);
  if (reportEngine) {
    reportEngine.render(state.chart, state.horoscope, state.theme);
  } else {
    ensureReportAndKnowledge();
  }

  if (uiOpts.scrollToTactical && state.desktopLayout !== 'chart') {
    const targetId = uiOpts.focusDaily
      ? '#tactical-horoscope-section'
      : (state.horoscope.activeMonthly ? '#tactical-monthly-card' : '#tactical-horoscope-section');
    setTimeout(() => {
      const el = document.querySelector(targetId) || document.querySelector('#tactical-daily-card');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }
}

function bindGlobalEvents() {
  document.getElementById('btn-toggle-drawer')?.addEventListener('click', () => toggleDrawer());
  document.getElementById('btn-close-drawer')?.addEventListener('click', () => toggleDrawer(false));
  document.getElementById('btn-close-drawer-top')?.addEventListener('click', () => toggleDrawer(false));
  document.getElementById('drawer-backdrop')?.addEventListener('click', () => toggleDrawer(false));
  window.addEventListener('resize', syncMobileZoomViewportHeight);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.drawerOpen) toggleDrawer(false);
  });

  document.getElementById('btn-topbar-copy-ai')?.addEventListener('click', async () => {
    const engine = await ensureReportAndKnowledge();
    if (engine) engine.copyFullAIPrompt();
  });

  document.getElementById('btn-copy-ai-mobile')?.addEventListener('click', async () => {
    const engine = await ensureReportAndKnowledge();
    if (engine) engine.copyFullAIPrompt();
  });

  document.getElementById('btn-toggle-theme')?.addEventListener('click', () => {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
  });

  document.querySelectorAll('[data-layout-btn]').forEach((btn) => {
    btn.addEventListener('click', () => applyDesktopLayout(btn.dataset.layoutBtn));
  });

  document.querySelectorAll('[data-detail-mode]').forEach((btn) => {
    btn.addEventListener('click', () => applyDetailMode(btn.dataset.detailMode));
  });

  document.querySelectorAll('[data-conn-mode]').forEach((btn) => {
    btn.addEventListener('click', () => applyConnMode(btn.dataset.connMode));
  });

  document.getElementById('btn-toggle-plain')?.addEventListener('click', () => {
    applyPlainMode(!state.plainMode);
    showToast(state.plainMode ? '已開啟「白話翻譯」宮職標籤模式' : '已切回傳統紫微宮職名稱');
  });

  // Rectification Shichen Stepper (◀ 上一時辰 / 下一時辰 ▶)
  const stepShichen = (delta) => {
    if (!state.profile) return;
    const shifted = shiftProfileShichen(state.profile, delta);
    loadAndRenderProfile(shifted, { resetHoroscope: false, resetSelectedPalace: false });
    const hr = CHINESE_HOURS[state.chart.meta.timeIndex] || CHINESE_HOURS[0];
    showToast(`定盤切換：${state.chart.meta.solarDate} ${hr.label}（${state.chart.meta.fiveElementsClass}）`);
  };
  document.getElementById('btn-prev-shichen')?.addEventListener('click', () => stepShichen(-1));
  document.getElementById('btn-next-shichen')?.addEventListener('click', () => stepShichen(1));

  // Custom Ten-Stem Mutagens Modal
  document.getElementById('btn-edit-custom-mutagens')?.addEventListener('click', openCustomMutagensModal);
  document.getElementById('btn-close-custom-mutagens')?.addEventListener('click', closeCustomMutagensModal);
  document.getElementById('btn-cancel-custom-mutagens')?.addEventListener('click', closeCustomMutagensModal);
  document.getElementById('custom-mutagens-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'custom-mutagens-backdrop') closeCustomMutagensModal();
  });
  document.getElementById('btn-save-custom-mutagens')?.addEventListener('click', () => {
    const tbody = document.getElementById('custom-mutagens-tbody');
    const errEl = document.getElementById('custom-mutagens-error');
    if (!tbody) return;
    const table = {};
    for (const stem of HEAVENLY_STEMS_ORDER) {
      const selects = [0, 1, 2, 3].map((i) => tbody.querySelector(`[data-cm-stem="${stem}"][data-cm-idx="${i}"]`)?.value || '');
      if (new Set(selects).size !== 4) {
        if (errEl) {
          errEl.textContent = `「${stem}」干的祿、權、科、忌出現重複星曜，請為四化選擇四顆不同星曜。`;
          errEl.classList.remove('hidden');
        }
        return;
      }
      table[stem] = selects;
    }
    const saved = CustomMutagensStore.save(table);
    const sectSel = document.getElementById('input-sect');
    if (sectSel) sectSel.value = 'custom';
    updateSectDescription();
    closeCustomMutagensModal();
    const nextProfile = { ...readProfileFromForm(), sect: 'custom', customMutagens: saved };
    loadAndRenderProfile(nextProfile, { resetHoroscope: false, resetSelectedPalace: false });
    showToast('已儲存並套用自訂十干四化表');
  });

  // Divide Rules persistence (yearDivide / horoscopeDivide / ageDivide)
  ['input-year-divide', 'input-horoscope-divide', 'input-age-divide'].forEach((id) => {
    document.getElementById(id)?.addEventListener('change', () => {
      RulesStore.save({
        yearDivide: document.getElementById('input-year-divide')?.value || 'normal',
        horoscopeDivide: document.getElementById('input-horoscope-divide')?.value || 'normal',
        ageDivide: document.getElementById('input-age-divide')?.value || 'normal',
      });
    });
  });

  document.getElementById('input-use-dst')?.addEventListener('change', () => {
    updateTstPreview();
    updateDateConvertHint();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const cm = document.getElementById('custom-mutagens-backdrop');
      if (cm && !cm.hidden) closeCustomMutagensModal();
    }
  });

  document.querySelectorAll('[data-mobile-view-btn]').forEach((btn) => {
    btn.addEventListener('click', () => applyMobileView(btn.dataset.mobileViewBtn));
  });

  document.querySelectorAll('[data-zoom-delta]').forEach((btn) => {
    btn.addEventListener('click', () => setMobileScale(state.mobileScale + Number(btn.dataset.zoomDelta)));
  });

  // Gender pills
  document.querySelectorAll('[data-gender-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.genderInput = btn.dataset.genderBtn;
      document.querySelectorAll('[data-gender-btn]').forEach((b) => b.classList.toggle('is-active', b === btn));
    });
  });

  // Calendar switch with automatic bidirectional Solar <-> Lunar conversion!
  document.querySelectorAll('[data-calendar-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextCal = btn.dataset.calendarBtn;
      if (nextCal === state.calendarInput) return;

      try {
        if (nextCal === 'lunar') {
          const sDate = document.getElementById('input-date').value;
          if (sDate) setLunarInputs(solarToLunar(sDate));
        } else {
          const lv = readLunarInputs();
          document.getElementById('input-date').value = lunarToSolar(lv).solarDateStr;
        }
      } catch (err) {
        console.warn('Calendar convert skipped:', err.message);
      }

      state.calendarInput = nextCal;
      updateCalendarWrapVisibility();
      updateTstPreview();
    });
  });

  // Solar date & hour change -> keep hint (incl. late-Rat rollover) & TST preview updated
  document.getElementById('input-date')?.addEventListener('input', () => {
    updateDateConvertHint();
    updateTstPreview();
  });
  document.getElementById('input-hour')?.addEventListener('change', () => {
    updateDateConvertHint();
  });
  document.getElementById('input-fix-leap')?.addEventListener('change', () => {
    updateDateConvertHint();
  });

  // Lunar 3-part selectors change -> dynamically update leap months & 29/30 day cap!
  document.getElementById('input-lunar-year')?.addEventListener('change', () => {
    const lv = readLunarInputs();
    populateLunarMonths(lv.lunarYear, lv.lunarMonth, lv.isLeap);
    const updated = readLunarInputs();
    populateLunarDays(updated.lunarYear, updated.lunarMonth, updated.isLeap, updated.lunarDay);
    updateDateConvertHint();
    updateTstPreview();
  });
  document.getElementById('input-lunar-month')?.addEventListener('change', () => {
    const lv = readLunarInputs();
    populateLunarDays(lv.lunarYear, lv.lunarMonth, lv.isLeap, lv.lunarDay);
    updateDateConvertHint();
    updateTstPreview();
  });
  document.getElementById('input-lunar-day')?.addEventListener('change', () => {
    updateDateConvertHint();
    updateTstPreview();
  });

  // Sample Chart buttons (preserving user's True Solar Time / Sect preference)
  document.querySelectorAll('[data-sample-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sample = SAMPLE_PROFILES.find((s) => s.id === btn.dataset.sampleId);
      if (sample) {
        const { profile: merged, keptPrefs } = applySampleWithUserPrefs(sample);
        loadAndRenderProfile(merged, { resetHoroscope: true });
        showToast(keptPrefs
          ? `已切換至「${sample.nickname}」（已保留目前的真太陽時／流派設定）`
          : `已切換至「${sample.nickname}」`);
      }
    });
  });

  // Advanced Sect & True Solar Time listeners
  document.getElementById('input-sect')?.addEventListener('change', updateSectDescription);
  document.getElementById('input-use-tst')?.addEventListener('change', (e) => {
    document.getElementById('tst-fields-wrap').classList.toggle('hidden', !e.target.checked);
    syncHourLockForTst();
    updateTstPreview();
    updateDateConvertHint();
  });
  document.getElementById('input-city')?.addEventListener('change', (e) => {
    const cityId = e.target.value;
    if (cityId !== 'custom') {
      const city = CITY_PRESETS.find((c) => c.id === cityId);
      if (city) {
        document.getElementById('input-longitude').value = String(city.longitude);
        document.getElementById('input-utc').value = String(city.utcOffset);
      }
    }
    updateTstPreview();
    updateDateConvertHint();
  });
  ['input-longitude', 'input-utc'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', () => {
      const citySel = document.getElementById('input-city');
      if (citySel && citySel.value !== 'custom') citySel.value = 'custom';
      updateTstPreview();
      updateDateConvertHint();
    });
  });
  document.getElementById('input-clock-time')?.addEventListener('input', () => {
    updateTstPreview();
    updateDateConvertHint();
  });

  // Privacy Share Link button (uses URL #hash to prevent server log / Referer leakage + keeps view state)
  document.getElementById('btn-share-link')?.addEventListener('click', async () => {
    try {
      const draft = readProfileFromForm();
      const qs = encodeShareParams(draft, {
        selectedYear: state.horoscopeOpts.selectedYear,
        selectedMonthIndex: state.horoscopeOpts.selectedMonthIndex,
        selectedDailyDate: state.horoscopeOpts.selectedDailyDate,
        selectedPalaceIndex: state.selectedPalaceIndex,
      });
      const url = `${window.location.origin}${window.location.pathname}#${qs}`;
      await navigator.clipboard.writeText(url);
      showToast('已複製隱私分享連結（#hash 傳遞，不含稱呼並保留當前運限與宮位）');
    } catch {
      showToast('複製失敗，請確認瀏覽器剪貼簿權限');
    }
  });

  // Form submit -> Recalculate Chart
  document.getElementById('birth-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const nextProfile = readProfileFromForm();
    loadAndRenderProfile(nextProfile, { resetHoroscope: true });
    toggleDrawer(false);
    showToast(`已更新命盤與策略報告（${state.chart.meta.nickname} · ${state.chart.meta.fiveElementsClass}）`);
  });

  // Save to localStorage profile store WITH calibrated True Solar Time metadata & instant Header sync!
  document.getElementById('btn-save-profile')?.addEventListener('click', () => {
    try {
      const draft = readProfileFromForm();
      const previewChart = generateChart(draft);
      draft.calibratedMeta = {
        effectiveSolarDate: previewChart.meta.solarDate,
        effectiveLunarDate: previewChart.meta.lunarDate,
        effectiveTimeIndex: previewChart.meta.timeIndex,
        fiveElementsClass: previewChart.meta.fiveElementsClass,
        tstAdjustedTime: previewChart.meta.trueSolarInfo ? previewChart.meta.trueSolarInfo.adjustedTimeStr : null,
        tstDayShift: previewChart.meta.trueSolarInfo ? previewChart.meta.trueSolarInfo.dayShift : 0,
      };
      const saved = ProfileStore.save(draft);
      loadAndRenderProfile(saved, { resetHoroscope: false, resetSelectedPalace: false });
      showToast(`已儲存並套用「${saved.name}」（${previewChart.meta.fiveElementsClass}）`);
    } catch (err) {
      showToast(`儲存失敗：${err.message}`);
    }
  });

  // JSON Backup Export & Import
  document.getElementById('btn-export-profiles')?.addEventListener('click', () => {
    const json = ProfileStore.exportJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `星曜策_命例備份_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已匯出本機命例備份檔 (.json)');
  });

  const importFileInput = document.getElementById('input-import-file');
  document.getElementById('btn-import-profiles')?.addEventListener('click', () => {
    if (importFileInput) importFileInput.click();
  });
  importFileInput?.addEventListener('change', async () => {
    const file = importFileInput.files && importFileInput.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const { importedCount } = ProfileStore.importJson(text);
      renderSavedProfilesList();
      showToast(`已成功匯入 ${importedCount} 筆命例`);
    } catch (err) {
      showToast(`匯入失敗：${err.message}`);
    } finally {
      importFileInput.value = '';
    }
  });

  // Export PNG & PDF (desktop + mobile buttons)
  const triggerPng = async () => {
    const stage = document.getElementById('png-export-stage');
    const engine = await ensureReportAndKnowledge();
    if (engine && stage) engine.exportSummaryPng(stage, state.theme);
  };
  const triggerPdf = async () => {
    const engine = await ensureReportAndKnowledge();
    if (engine) engine.triggerPrintPdf();
  };
  document.getElementById('btn-export-png')?.addEventListener('click', triggerPng);
  document.getElementById('btn-export-png-mobile')?.addEventListener('click', triggerPng);
  document.getElementById('btn-export-pdf')?.addEventListener('click', triggerPdf);
  document.getElementById('btn-export-pdf-mobile')?.addEventListener('click', triggerPdf);
}

function init() {
  loadPrefs();
  populateStaticSelects();

  chartUI = new ChartUI(
    {
      grid: document.getElementById('astrolabe-grid'),
      timeline: document.getElementById('horoscope-timeline'),
      mobileCards: document.getElementById('mobile-cards-container'),
    },
    {
      onSelectPalace: (idx) => {
        state.selectedPalaceIndex = idx;
      },
      onHoroscopeChange: handleHoroscopeChange,
      onJumpToReport: (hash) => {
        if (state.desktopLayout === 'chart') applyDesktopLayout('split');
        const target = document.querySelector(hash);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      },
      onOpenCreateDrawer: () => {
        toggleDrawer(true);
        setTimeout(() => document.getElementById('input-nickname')?.focus(), 120);
      },
      translateRoleShort: translateRolePlainShort,
      translateRoleFull: translateRolePlainFull,
    },
  );

  guideUI = new GuideUI();

  applyTheme(state.theme, false);
  applyDesktopLayout(state.desktopLayout);
  applyDetailMode(state.chartDetailMode);
  applyConnMode(state.connMode);
  applyPlainMode(state.plainMode);
  applyMobileView(state.mobileView);
  setMobileScale(state.mobileScale);
  bindGlobalEvents();

  // Boot: Shared URL #hash params (fallback to legacy ?search) take priority -> saved profile -> Sample 1
  const applySharedProfile = (shared) => {
    const vs = shared.viewState || {};
    state.horoscopeOpts = {
      mode: 'horoscope',
      decadalStepIndex: null,
      selectedYear: vs.selectedYear || new Date().getFullYear(),
      selectedMonthIndex: vs.selectedMonthIndex !== null && vs.selectedMonthIndex !== undefined ? vs.selectedMonthIndex : null,
      selectedDailyDate: vs.selectedDailyDate || null,
    };
    state.selectedPalaceIndex = vs.selectedPalaceIndex !== null && vs.selectedPalaceIndex !== undefined ? vs.selectedPalaceIndex : null;
    loadAndRenderProfile(shared, {
      resetHoroscope: false,
      resetSelectedPalace: state.selectedPalaceIndex === null,
    });
  };

  const sharedProfile = decodeShareParams(window.location.hash, window.location.search);
  if (sharedProfile) {
    applySharedProfile(sharedProfile);
    showToast('已載入分享連結的命盤與檢視狀態（已移除個人稱呼）');
  } else {
    const initialProfile = ProfileStore.getInitialProfile();
    loadAndRenderProfile(initialProfile, { resetHoroscope: true });
    guideUI.maybeStartOnboarding();
  }

  window.addEventListener('hashchange', () => {
    const nextShared = decodeShareParams(window.location.hash, '');
    if (nextShared) {
      applySharedProfile(nextShared);
      showToast('已更新為分享連結中的命盤與檢視狀態');
    }
  });

  if ('serviceWorker' in navigator && import.meta.env?.PROD) {
    const swUrl = new URL('./sw.js', window.location.href).pathname;
    navigator.serviceWorker.register(swUrl).catch(() => {});
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
