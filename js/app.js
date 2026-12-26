/**
 * app.js
 * Central reactive state coordinator for 星曜策 (Modern Zi Wei Dou Shu Astrolabe).
 * Connects astro-engine.js, chart-ui.js, and report-engine.js with localStorage persistence.
 */

import {
  CHINESE_HOURS,
  CITY_PRESETS,
  SECT_PRESETS,
  SAMPLE_PROFILES,
  ProfileStore,
  calculateTrueSolarTime,
  generateChart,
  resolveHoroscope,
} from './astro-engine.js';
import { ChartUI } from './chart-ui.js';
import { ReportEngine } from './report-engine.js';

const PREF_THEME_KEY = 'ziwei_theme_v1';
const PREF_LAYOUT_KEY = 'ziwei_layout_v1';
const PREF_DETAIL_KEY = 'ziwei_detail_mode_v1';

const state = {
  theme: 'dark',
  desktopLayout: 'split',
  chartDetailMode: 'aesthetic',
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
let toastTimer = null;

function showToast(message) {
  const el = document.getElementById('app-toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('is-visible');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('is-visible');
  }, 2800);
}

function loadPrefs() {
  try {
    const savedTheme = localStorage.getItem(PREF_THEME_KEY);
    if (savedTheme === 'light' || savedTheme === 'dark') state.theme = savedTheme;
    const savedLayout = localStorage.getItem(PREF_LAYOUT_KEY);
    if (['split', 'chart', 'report'].includes(savedLayout)) state.desktopLayout = savedLayout;
    const savedDetail = localStorage.getItem(PREF_DETAIL_KEY);
    if (savedDetail === 'aesthetic' || savedDetail === 'pro') state.chartDetailMode = savedDetail;
  } catch {
    // ignore storage restriction
  }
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
  if (chartUI) chartUI.setDetailMode(state.chartDetailMode);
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
  if (state.mobileView === 'zoom' && chartUI) {
    setTimeout(() => chartUI.scheduleRedrawConnections(), 60);
  }
}

function setMobileScale(scale) {
  state.mobileScale = Math.max(0.65, Math.min(1.3, Number(scale.toFixed(2))));
  const pane = document.getElementById('astrolabe-pane');
  const label = document.getElementById('mobile-zoom-label');
  if (pane) pane.style.setProperty('--mobile-chart-scale', String(state.mobileScale));
  if (label) label.textContent = `${Math.round(state.mobileScale * 100)}%`;
  if (chartUI) setTimeout(() => chartUI.scheduleRedrawConnections(), 50);
}

function toggleDrawer(forceOpen = null) {
  state.drawerOpen = forceOpen === null ? !state.drawerOpen : Boolean(forceOpen);
  const drawer = document.getElementById('input-drawer');
  if (drawer) drawer.classList.toggle('is-open', state.drawerOpen);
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

  // City Presets grouped
  const citySel = document.getElementById('input-city');
  if (citySel) {
    const groups = ['台灣主要縣市', '亞洲主要城市'];
    citySel.innerHTML = groups.map((g) => `
      <optgroup label="${g}">
        ${CITY_PRESETS.filter((c) => c.group === g).map((c) => `
          <option value="${c.id}">${c.name}（${c.longitude}°E / UTC+${c.utcOffset}）</option>
        `).join('')}
      </optgroup>
    `).join('');
  }
}

function syncFormFromProfile(profile) {
  document.getElementById('input-nickname').value = profile.nickname || '';
  document.getElementById('input-date').value = profile.dateStr || '1989-09-16';
  document.getElementById('input-hour').value = String(profile.timeIndex ?? 6);
  document.getElementById('input-is-leap').checked = Boolean(profile.isLeapMonth);
  document.getElementById('input-fix-leap').checked = profile.fixLeap !== false;
  document.getElementById('input-sect').value = profile.sect || 'default';
  document.getElementById('input-use-tst').checked = Boolean(profile.useTrueSolarTime);
  document.getElementById('input-clock-time').value = profile.clockTime || '12:15';
  document.getElementById('input-city').value = profile.cityId || 'taipei';
  document.getElementById('input-longitude').value = String(profile.longitude ?? 121.56);
  document.getElementById('input-utc').value = String(profile.utcOffset ?? 8);

  state.genderInput = profile.gender === '女' ? '女' : '男';
  state.calendarInput = profile.calendarType === 'lunar' ? 'lunar' : 'solar';

  document.querySelectorAll('[data-gender-btn]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.genderBtn === state.genderInput);
  });
  document.querySelectorAll('[data-calendar-btn]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.calendarBtn === state.calendarInput);
  });
  document.getElementById('leap-month-wrap').classList.toggle('hidden', state.calendarInput !== 'lunar');
  document.getElementById('tst-fields-wrap').classList.toggle('hidden', !profile.useTrueSolarTime);
  updateSectDescription();
  updateTstPreview();
}

function readProfileFromForm() {
  const dateStr = document.getElementById('input-date').value || '1989-09-16';
  const nickname = document.getElementById('input-nickname').value.trim() || '命主';
  return {
    id: state.profile && !state.profile.isSample ? state.profile.id : undefined,
    isSample: false,
    name: nickname,
    nickname,
    gender: state.genderInput,
    calendarType: state.calendarInput,
    dateStr,
    timeIndex: Number(document.getElementById('input-hour').value) || 0,
    isLeapMonth: document.getElementById('input-is-leap').checked,
    fixLeap: document.getElementById('input-fix-leap').checked,
    sect: document.getElementById('input-sect').value || 'default',
    useTrueSolarTime: document.getElementById('input-use-tst').checked,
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
  if (el) el.textContent = info.summary;
}

function updateTstPreview() {
  const enabled = document.getElementById('input-use-tst').checked;
  const box = document.getElementById('tst-preview-box');
  if (!enabled || !box) return;
  const dateStr = document.getElementById('input-date').value || '1989-09-16';
  const clockTime = document.getElementById('input-clock-time').value || '12:00';
  const longitude = Number(document.getElementById('input-longitude').value) || 121.56;
  const utcOffset = Number(document.getElementById('input-utc').value) || 8;
  try {
    const res = calculateTrueSolarTime({ solarDateStr: dateStr, clockTime, longitude, utcOffset });
    box.innerHTML = `預覽校正：鐘錶 <strong>${res.originalDateStr} ${res.originalTimeStr}</strong> → 真太陽時 <strong>${res.adjustedDateStr} ${res.adjustedTimeStr}</strong>（經度差 ${res.lonDiffMinutes >= 0 ? '+' : ''}${res.lonDiffMinutes} 分，均時差 ${res.eotMinutes >= 0 ? '+' : ''}${res.eotMinutes} 分，合計 ${res.deltaMinutes >= 0 ? '+' : ''}${res.deltaMinutes} 分）→ 對應 <strong>${res.hourLabel}（${res.hourRange}）</strong>${res.dayShift !== 0 ? `〔跨日 ${res.dayShift > 0 ? '+1' : '-1'} 日〕` : ''}`;
  } catch {
    box.textContent = '請輸入有效日期與經度以預覽真太陽時校正。';
  }
}

function renderSavedProfilesList() {
  const listEl = document.getElementById('saved-profiles-list');
  if (!listEl) return;
  const all = ProfileStore.listWithSamples();

  listEl.innerHTML = all.map((p) => {
    const isActive = state.profile && state.profile.id === p.id;
    const hInfo = CHINESE_HOURS[p.timeIndex] || CHINESE_HOURS[0];
    return `
      <div class="p-2.5 rounded-xl border transition-all ${isActive ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)]' : 'border-[var(--border-card)] bg-[var(--bg-secondary)]'}">
        <div class="flex items-start justify-between gap-2">
          <button type="button" class="text-left flex-1 min-w-0 cursor-pointer" data-load-profile="${p.id}">
            <div class="font-medium text-sm text-[var(--text-primary)] truncate">${p.name || p.nickname}</div>
            <div class="text-[0.7rem] text-[var(--text-secondary)] mt-0.5">${p.calendarType === 'lunar' ? '農曆' : '國曆'} ${p.dateStr} · ${hInfo.label} · ${p.gender}</div>
          </button>
          <div class="flex items-center gap-1 flex-shrink-0">
            ${p.isSample ? '<span class="text-[0.62rem] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-card)] text-[var(--text-muted)]">範例</span>' : `
              <button type="button" class="text-[0.68rem] px-1.5 py-0.5 rounded border border-[var(--border-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer" data-rename-profile="${p.id}">改名</button>
              <button type="button" class="text-[0.68rem] px-1.5 py-0.5 rounded border border-[var(--mutagen-ji-border)] text-[var(--mutagen-ji-text)] cursor-pointer" data-delete-profile="${p.id}">刪除</button>
            `}
          </div>
        </div>
      </div>
    `;
  }).join('');

  listEl.querySelectorAll('[data-load-profile]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = all.find((x) => x.id === btn.dataset.loadProfile);
      if (target) {
        loadAndRenderProfile(target, { resetHoroscope: true });
        showToast(`已載入「${target.nickname || target.name}」命盤`);
      }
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
      ProfileStore.remove(id);
      renderSavedProfilesList();
      showToast('已刪除該筆本機命例');
    });
  });
}

function updateTopbarLabel() {
  const lbl = document.getElementById('topbar-profile-label');
  if (lbl && state.chart) {
    lbl.textContent = `${state.chart.meta.nickname} · ${state.chart.meta.fiveElementsClass}`;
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
    renderSavedProfilesList();

    chartUI.render(state.chart, state.horoscope, {
      selectedPalaceIndex: state.selectedPalaceIndex,
      chartDetailMode: state.chartDetailMode,
    });
    reportEngine.render(state.chart, state.horoscope, state.theme);
  } catch (err) {
    showToast(`排盤失敗：${err.message}`);
    console.error('[ZiWei App Error]', err);
  }
}

function handleHoroscopeChange(patch) {
  state.horoscopeOpts = { ...state.horoscopeOpts, ...patch };
  // If decadal changed without explicit year, clear selectedYear so resolver picks first valid year inside that decadal
  if ('decadalStepIndex' in patch && patch.decadalStepIndex !== null && !('selectedYear' in patch)) {
    state.horoscopeOpts.selectedYear = null;
  }
  state.horoscope = resolveHoroscope(state.chart, state.horoscopeOpts);
  state.horoscopeOpts.decadalStepIndex = state.horoscope.decadalStepIndex;
  state.horoscopeOpts.selectedYear = state.horoscope.selectedYear;

  chartUI.render(state.chart, state.horoscope, {
    selectedPalaceIndex: state.selectedPalaceIndex,
    chartDetailMode: state.chartDetailMode,
  });
  reportEngine.render(state.chart, state.horoscope, state.theme);
}

function bindGlobalEvents() {
  document.getElementById('btn-toggle-drawer')?.addEventListener('click', () => toggleDrawer());
  document.getElementById('btn-close-drawer')?.addEventListener('click', () => toggleDrawer(false));

  document.getElementById('btn-toggle-theme')?.addEventListener('click', () => {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
  });

  document.querySelectorAll('[data-layout-btn]').forEach((btn) => {
    btn.addEventListener('click', () => applyDesktopLayout(btn.dataset.layoutBtn));
  });

  document.querySelectorAll('[data-detail-mode]').forEach((btn) => {
    btn.addEventListener('click', () => applyDetailMode(btn.dataset.detailMode));
  });

  document.querySelectorAll('[data-mobile-view-btn]').forEach((btn) => {
    btn.addEventListener('click', () => applyMobileView(btn.dataset.mobileViewBtn));
  });

  document.querySelectorAll('[data-zoom-delta]').forEach((btn) => {
    btn.addEventListener('click', () => setMobileScale(state.mobileScale + Number(btn.dataset.zoomDelta)));
  });

  // Gender & Calendar pills
  document.querySelectorAll('[data-gender-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.genderInput = btn.dataset.genderBtn;
      document.querySelectorAll('[data-gender-btn]').forEach((b) => b.classList.toggle('is-active', b === btn));
    });
  });

  document.querySelectorAll('[data-calendar-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.calendarInput = btn.dataset.calendarBtn;
      document.querySelectorAll('[data-calendar-btn]').forEach((b) => b.classList.toggle('is-active', b === btn));
      document.getElementById('leap-month-wrap').classList.toggle('hidden', state.calendarInput !== 'lunar');
    });
  });

  // Sample Chart buttons
  document.querySelectorAll('[data-sample-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sample = SAMPLE_PROFILES.find((s) => s.id === btn.dataset.sampleId);
      if (sample) {
        loadAndRenderProfile(sample, { resetHoroscope: true });
        showToast(`已切換至「${sample.nickname}」`);
      }
    });
  });

  // Advanced Sect & True Solar Time listeners
  document.getElementById('input-sect')?.addEventListener('change', updateSectDescription);
  document.getElementById('input-use-tst')?.addEventListener('change', (e) => {
    document.getElementById('tst-fields-wrap').classList.toggle('hidden', !e.target.checked);
    updateTstPreview();
  });
  document.getElementById('input-city')?.addEventListener('change', (e) => {
    const city = CITY_PRESETS.find((c) => c.id === e.target.value);
    if (city) {
      document.getElementById('input-longitude').value = String(city.longitude);
      document.getElementById('input-utc').value = String(city.utcOffset);
      updateTstPreview();
    }
  });
  ['input-date', 'input-clock-time', 'input-longitude', 'input-utc'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', updateTstPreview);
  });

  // Form submit -> Recalculate Chart
  document.getElementById('birth-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const nextProfile = readProfileFromForm();
    loadAndRenderProfile(nextProfile, { resetHoroscope: true });
    toggleDrawer(false);
    showToast(`排盤完成：${state.chart.meta.nickname}（${state.chart.meta.fiveElementsClass}）`);
  });

  // Save to localStorage profile store
  document.getElementById('btn-save-profile')?.addEventListener('click', () => {
    const draft = readProfileFromForm();
    const saved = ProfileStore.save(draft);
    state.profile = saved;
    renderSavedProfilesList();
    updateTopbarLabel();
    showToast(`已儲存「${saved.name}」至本機命例庫`);
  });

  // Export PNG & PDF (desktop + mobile buttons)
  const triggerPng = () => {
    const stage = document.getElementById('png-export-stage');
    if (reportEngine && stage) reportEngine.exportSummaryPng(stage, state.theme);
  };
  const triggerPdf = () => {
    if (reportEngine) reportEngine.triggerPrintPdf();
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
    },
  );

  reportEngine = new ReportEngine(document.getElementById('report-container'), {
    onToast: showToast,
  });

  applyTheme(state.theme, false);
  applyDesktopLayout(state.desktopLayout);
  applyDetailMode(state.chartDetailMode);
  applyMobileView(state.mobileView);
  setMobileScale(state.mobileScale);
  bindGlobalEvents();

  // Boot with saved profile or curated benchmark Sample 1
  const initialProfile = ProfileStore.getInitialProfile();
  loadAndRenderProfile(initialProfile, { resetHoroscope: true });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
