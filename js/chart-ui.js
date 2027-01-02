/**
 * chart-ui.js
 * Boutique 4x4 Interactive Zi Wei Dou Shu Astrolabe, SVG Sanfang Sizheng Bezier Engine,
 * Center Palace Plain-Language Locator, Horizontal Horoscope Timeline, and Mobile Dual Views.
 */

import { formatPalaceTitle, getLocalTodayDateStr } from './astro-engine.js';

const GRID_BRANCH_ORDER = ['巳', '午', '未', '申', '辰', '酉', '卯', '戌', '寅', '丑', '子', '亥'];

/**
 * Compute exact inner-perimeter anchor coordinate relative to `.astrolabe-grid`
 * so SVG Bezier curves stay 100% inside the Center Palace boundary and never cover star text.
 */
export function computeInnerAnchor(branch, cellRect, gridRect) {
  const left = cellRect.left - gridRect.left;
  const right = cellRect.right - gridRect.left;
  const top = cellRect.top - gridRect.top;
  const bottom = cellRect.bottom - gridRect.top;
  const midX = left + cellRect.width / 2;
  const midY = top + cellRect.height / 2;

  switch (branch) {
    case '巳': return { x: right, y: bottom }; // top-left corner touching center
    case '申': return { x: left, y: bottom };  // top-right corner touching center
    case '寅': return { x: right, y: top };    // bottom-left corner touching center
    case '亥': return { x: left, y: top };     // bottom-right corner touching center
    case '午':
    case '未': return { x: midX, y: bottom };  // top edge of center
    case '丑':
    case '子': return { x: midX, y: top };     // bottom edge of center
    case '辰':
    case '卯': return { x: right, y: midY };   // left edge of center
    case '酉':
    case '戌': return { x: left, y: midY };    // right edge of center
    default:   return { x: midX, y: midY };
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getBrightnessDotTitle(brightness) {
  if (!brightness) return '';
  if (brightness === '廟' || brightness === '旺') return `${brightness}（能量最旺，順暢發揮）`;
  if (brightness === '得' || brightness === '利' || brightness === '平') return `${brightness}（平穩發揮，具調整彈性）`;
  return `${brightness}（需留心轉化，宜搭配策略）`;
}

function buildPalaceOneLiner(palace, overlay, kb = null) {
  const stars = palace.effectiveMajorStars;
  let coreLine = '';

  if (stars.length === 0) {
    coreLine = '本宮無主星，環境適應力強，重在觀察輔煞與流運引動。';
  } else if (stars.length >= 2) {
    const combo = kb?.getDualStarCombo ? kb.getDualStarCombo(stars[0].name, stars[1].name) : null;
    if (combo) {
      coreLine = `${palace.isEmptyMajor ? '借對宮「' : '「'}${stars[0].name}＋${stars[1].name}${palace.isEmptyMajor ? '」：' : '」：'}${combo.headline}`;
    } else {
      const m1 = kb?.MAJOR_STARS?.[stars[0].name];
      coreLine = `${stars[0].name}、${stars[1].name}同宮，${m1 ? m1.essence : '融合多元特質並進。'}`;
    }
  } else {
    const s = stars[0];
    const info = kb?.MAJOR_STARS?.[s.name];
    coreLine = `${palace.isEmptyMajor ? `借對宮${s.name}` : s.name}（${s.brightness || '平'}）：${info ? info.essence : '具備鮮明核心特質。'}`;
  }

  const activeMutagens = overlay && overlay.mutagenBadges ? overlay.mutagenBadges.slice(0, 3) : [];
  if (activeMutagens.length > 0) {
    const mSummary = activeMutagens.map((b) => `${b.label}(${b.starName})`).join('、');
    return `${coreLine} 焦點四化：${mSummary}。`;
  }
  return coreLine;
}

function getReportAnchorForPalace(canonicalName) {
  switch (canonicalName) {
    case '命宮':
    case '遷移': return { target: '#chapter-1', label: '前往第一章・命格核心畫像' };
    case '官祿': return { target: '#dim-career', label: '前往第二章・職涯與發展賽道' };
    case '財帛':
    case '田宅': return { target: '#dim-wealth', label: '前往第二章・財富與金流節奏' };
    case '夫妻':
    case '僕役':
    case '兄弟': return { target: '#dim-relationship', label: '前往第二章・人際與親密關係' };
    case '疾厄':
    case '福德': return { target: '#dim-wellness', label: '前往第二章・身心節律與壓力' };
    default: return { target: '#chapter-3', label: '前往第三章・大限與流年導航' };
  }
}

export class ChartUI {
  constructor(elements, callbacks = {}) {
    this.el = elements;
    this.cb = callbacks;
    this.chart = null;
    this.horoscope = null;
    this.selectedPalaceIndex = null;
    this.hoveredPalaceIndex = null;
    this.chartDetailMode = 'aesthetic'; // 'aesthetic' | 'pro'
    this.connMode = 'sanfang'; // 'sanfang' | 'flying'
    this.plainMode = false;
    this.hasUserProfiles = false;
    this.kb = null;
    this.hoveredCentripetal = null; // { fromIdx, toIdx, type }
    this.timelineCompactGrid = false;
    this.mobileFilter = 'all';
    this.resizeObserver = null;
    this.rafId = null;

    this._setupResizeObserver();
  }

  setKnowledgeBase(kb) {
    this.kb = kb || null;
    if (this.chart && this.horoscope) {
      this.renderGrid();
      this.applyFocusClasses();
      this.renderCenterDashboard();
      this.renderMobileCards();
      this.scheduleRedrawConnections();
    }
  }

  _setupResizeObserver() {
    if (typeof ResizeObserver !== 'undefined' && this.el.grid) {
      this.resizeObserver = new ResizeObserver(() => {
        this.scheduleRedrawConnections();
      });
      this.resizeObserver.observe(this.el.grid);
    }
    window.addEventListener('resize', () => this.scheduleRedrawConnections());
  }

  scheduleRedrawConnections() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = requestAnimationFrame(() => {
      this.rafId = null;
      this.renderSanfangConnections();
    });
  }

  getActiveFocusIndex() {
    if (this.hoveredPalaceIndex !== null) return this.hoveredPalaceIndex;
    if (this.selectedPalaceIndex !== null) return this.selectedPalaceIndex;
    return this.chart ? this.chart.meta.lifePalaceIndex : 0;
  }

  setConnMode(mode) {
    this.connMode = mode === 'flying' ? 'flying' : 'sanfang';
    this.hoveredCentripetal = null;
    this.applyFocusClasses();
    this.renderCenterDashboard();
    this.scheduleRedrawConnections();
  }

  setPlainMode(enabled) {
    this.plainMode = Boolean(enabled);
    if (this.chart && this.horoscope) {
      this.renderGrid();
      this.applyFocusClasses();
      this.renderMobileCards();
      this.scheduleRedrawConnections();
    }
  }

  setHasUserProfiles(flag) {
    this.hasUserProfiles = Boolean(flag);
    if (this.chart) this.renderCenterDashboard();
  }

  setDetailMode(mode) {
    this.chartDetailMode = mode === 'pro' ? 'pro' : 'aesthetic';
    if (this.el.grid) {
      this.el.grid.classList.toggle('chart-mode-pro', this.chartDetailMode === 'pro');
      this.el.grid.classList.toggle('chart-mode-aesthetic', this.chartDetailMode !== 'pro');
    }
    this.scheduleRedrawConnections();
  }

  _updateFocusScopeAttr() {
    if (!this.el.grid || !this.horoscope) return;
    const scope = this.horoscope.mode !== 'horoscope'
      ? 'origin'
      : this.horoscope.activeDaily
        ? 'daily'
        : this.horoscope.activeMonthly
          ? 'monthly'
          : 'yearly';
    this.el.grid.setAttribute('data-focus-scope', scope);
  }

  render(chart, horoscope, options = {}) {
    this.chart = chart;
    this.horoscope = horoscope;
    if (Number.isInteger(options.selectedPalaceIndex)) {
      this.selectedPalaceIndex = options.selectedPalaceIndex;
    } else if (this.selectedPalaceIndex === null) {
      this.selectedPalaceIndex = chart.meta.lifePalaceIndex;
    }
    if (options.chartDetailMode) {
      this.setDetailMode(options.chartDetailMode);
    }
    if (options.connMode) {
      this.connMode = options.connMode === 'flying' ? 'flying' : 'sanfang';
    }
    if (typeof options.plainMode === 'boolean') {
      this.plainMode = options.plainMode;
    }
    if (typeof options.hasUserProfiles === 'boolean') {
      this.hasUserProfiles = options.hasUserProfiles;
    }

    this._updateFocusScopeAttr();
    this.renderGrid();
    this.renderTimeline();
    this.renderMobileCards();
    this.applyFocusClasses();
    this.scheduleRedrawConnections();
  }

  selectPalace(palaceIndex, triggerCallback = true) {
    if (!this.chart || palaceIndex < 0 || palaceIndex > 11) return;
    this.selectedPalaceIndex = palaceIndex;
    this.hoveredPalaceIndex = null;
    this.renderCenterDashboard();
    this.applyFocusClasses();
    this.renderMobileCards();
    this.renderSanfangConnections();
    if (triggerCallback && this.cb.onSelectPalace) {
      this.cb.onSelectPalace(palaceIndex);
    }
  }

  renderGrid() {
    if (!this.el.grid || !this.chart) return;
    const grid = this.el.grid;

    // Build 12 palace cells + center palace + SVG overlay
    const cellsHtml = GRID_BRANCH_ORDER.map((branch) => {
      const palace = this.chart.palaces.find((p) => p.earthlyBranch === branch);
      if (!palace) return '';
      const overlay = this.horoscope ? this.horoscope.palaceOverlays[palace.index] : null;
      return this._buildPalaceCellHtml(palace, overlay);
    }).join('');

    grid.innerHTML = `
      ${cellsHtml}
      <div class="center-palace" id="center-palace-dashboard"></div>
      <svg id="sanfang-svg" class="sanfang-svg-overlay" aria-hidden="true"></svg>
    `;

    // Bind pointer events for all 12 cells
    grid.querySelectorAll('.palace-cell').forEach((cell) => {
      const idx = Number(cell.dataset.palaceIndex);
      cell.addEventListener('click', () => this.selectPalace(idx));
      cell.addEventListener('mouseenter', () => {
        if (window.matchMedia('(hover: hover)').matches) {
          this.hoveredPalaceIndex = idx;
          this.applyFocusClasses();
          this.renderCenterDashboard();
          this.renderSanfangConnections();
        }
      });
      cell.addEventListener('mouseleave', () => {
        if (window.matchMedia('(hover: hover)').matches) {
          this.hoveredPalaceIndex = null;
          this.hoveredCentripetal = null;
          this.applyFocusClasses();
          this.renderCenterDashboard();
          this.renderSanfangConnections();
        }
      });
    });

    // Hover / Focus / Click on centripetal ↓ arrows draws dashed SVG arrow to opposite palace
    grid.querySelectorAll('[data-centripetal-from]').forEach((chip) => {
      const info = {
        fromIdx: Number(chip.dataset.centripetalFrom),
        toIdx: Number(chip.dataset.centripetalTo),
        type: chip.dataset.centripetalType,
      };
      const show = () => {
        this.hoveredCentripetal = info;
        this.renderSanfangConnections();
      };
      const hide = () => {
        this.hoveredCentripetal = null;
        this.renderSanfangConnections();
      };
      chip.addEventListener('mouseenter', show);
      chip.addEventListener('focus', show);
      chip.addEventListener('mouseleave', hide);
      chip.addEventListener('blur', hide);
    });

    this.renderCenterDashboard();
  }

  _formatRoleChipLabel(prefix, canonical, shortFallback) {
    if (!this.plainMode || !this.cb.translateRoleShort) return shortFallback;
    return this.cb.translateRoleShort(prefix, canonical) || shortFallback;
  }

  _buildPalaceCellHtml(palace, overlay) {
    const roleChips = [];
    if (overlay && this.horoscope.mode === 'horoscope') {
      if (overlay.decadalRole) {
        const lbl = this._formatRoleChipLabel('大', overlay.decadalCanonical, overlay.decadalRole);
        roleChips.push(`<span class="role-chip scope-decadal" title="大限${escapeHtml(overlay.decadalCanonical)}">${escapeHtml(lbl)}</span>`);
      }
      if (overlay.yearlyRole) {
        const lbl = this._formatRoleChipLabel('流', overlay.yearlyCanonical, overlay.yearlyRole);
        roleChips.push(`<span class="role-chip scope-yearly" title="${this.horoscope.selectedYear}流年${escapeHtml(overlay.yearlyCanonical)}">${escapeHtml(lbl)}</span>`);
      }
      if (overlay.monthlyRole) {
        const lbl = this._formatRoleChipLabel('月', overlay.monthlyCanonical, overlay.monthlyRole);
        roleChips.push(`<span class="role-chip scope-monthly" title="流月${escapeHtml(overlay.monthlyCanonical)}">${escapeHtml(lbl)}</span>`);
      }
      if (overlay.dailyRole) {
        const lbl = this._formatRoleChipLabel('日', overlay.dailyCanonical, overlay.dailyRole);
        roleChips.push(`<span class="role-chip scope-daily" title="流日${escapeHtml(overlay.dailyCanonical)}">${escapeHtml(lbl)}</span>`);
      }
    }

    const oppTitle = escapeHtml(this.chart.palaces[palace.oppositeIndex].title);
    const oppShort = escapeHtml(this.chart.palaces[palace.oppositeIndex].name);
    const majorHtml = palace.isEmptyMajor
      ? `<div class="empty-palace-label" tabindex="0" data-astro-tip="空宮借星：本宮無正曜主星，借入對宮（${oppTitle}）主星約 70–84% 能量參考，代表環境適應力與可塑性高。" aria-label="空宮借對宮${oppTitle}主星">
           <span class="seal-badge !text-[0.52rem] !px-1 !py-[1px]">借</span>
           <span>借${oppShort}</span>
         </div>
         <div class="major-stars-row">
           ${palace.borrowedMajorStars.map((s) => this._renderMajorStarItem(s, true)).join('')}
         </div>`
      : `<div class="major-stars-row">
           ${palace.majorStars.map((s) => this._renderMajorStarItem(s, false)).join('')}
         </div>`;

    const mutagenBadges = overlay ? overlay.mutagenBadges : [];
    const mutagenHtml = mutagenBadges.length
      ? `<div class="mutagen-row">
           ${mutagenBadges.map((b) => {
             const shortMeaning = this.kb?.MUTAGEN_SHORT_MEANING?.[b.type] || '';
             const scopeWord = b.scope === 'origin' ? '本命' : b.scope === 'decadal' ? '大限' : b.scope === 'yearly' ? '流年' : b.scope === 'monthly' ? '流月' : '流日';
             const tipText = `${scopeWord}四化「${b.starName}${b.label}」：${shortMeaning}`;
             return `<span class="mutagen-pill scope-${b.scope} type-${b.type}" tabindex="0" data-astro-tip="${escapeHtml(tipText)}" aria-label="${escapeHtml(tipText)}">${escapeHtml(b.label)}</span>`;
           }).join('')}
         </div>`
      : '';

    // Professional-only layer: minor stars, adjective stars, flow stars, shensha
    const minorItems = palace.minorStars.map((s) => {
      const cls = s.type === 'soft' ? 'star-auspicious' : s.type === 'tough' ? 'star-malefic' : 'star-helper';
      const mut = s.mutagen ? `(${s.mutagen})` : '';
      return `<span class="${cls}">${escapeHtml(s.name)}${escapeHtml(s.brightness)}${escapeHtml(mut)}</span>`;
    });
    if (overlay && this.horoscope.mode === 'horoscope') {
      overlay.flowStars.yearly.forEach((n) => minorItems.push(`<span class="star-helper">${escapeHtml(n)}</span>`));
      overlay.flowStars.decadal.slice(0, 3).forEach((n) => minorItems.push(`<span class="star-adj">${escapeHtml(n)}</span>`));
    }
    const adjItems = palace.adjectiveStars.slice(0, 5).map((s) => `<span class="star-adj">${escapeHtml(s.name)}</span>`);
    const suiqian = (overlay && overlay.flowStars.suiqian12) || palace.suiqian12;
    const jiangqian = (overlay && overlay.flowStars.jiangqian12) || palace.jiangqian12;

    const isBeipai = this.chart && this.chart.meta.sectInfo && this.chart.meta.sectInfo.id === 'beipai';
    const outwardList = palace.outwardSelfMutagens || palace.selfMutagens || [];
    const centripetalList = palace.centripetalMutagens || [];
    const selfMutHtml = (outwardList.length || centripetalList.length)
      ? `<div class="self-mutagen-row ${isBeipai ? '' : 'pro-only-layer'}">
           ${outwardList.map((m) => {
             const tip = `離心自化${m.type}（${m.starName}）：本宮宮干（${palace.heavenlyStem}）化${m.type}回本宮星曜，代表此處能量較外放、變動快或容易自行消耗。`;
             return `<span class="self-mutagen-chip is-outward" tabindex="0" data-astro-tip="${escapeHtml(tip)}" aria-label="${escapeHtml(tip)}">↑自${escapeHtml(m.type)}</span>`;
           }).join('')}
           ${centripetalList.map((m) => {
             const tip = `向心自化${m.type}：本宮宮干（${palace.heavenlyStem}）化${m.type}（${m.starName}）射入對宮（${m.targetPalaceTitle}）。`;
             return `<span class="self-mutagen-chip is-inward" tabindex="0" data-centripetal-from="${palace.index}" data-centripetal-to="${m.targetPalaceIndex}" data-centripetal-type="${escapeHtml(m.type)}" data-astro-tip="${escapeHtml(tip)}" aria-label="${escapeHtml(tip)}">↓向${escapeHtml(m.type)}</span>`;
           }).join('')}
         </div>`
      : '';

    const proLayerHtml = `
      <div class="pro-only-layer">
        ${(minorItems.length || adjItems.length) ? `<div class="minor-stars-list">${minorItems.join('')}${adjItems.join('')}</div>` : ''}
        <div class="shensha-strip">
          <span title="長生十二神">${escapeHtml(palace.changsheng12)}</span>
          <span title="博士十二神">${escapeHtml(palace.boshi12)}</span>
          <span title="歲前十二神">${escapeHtml(suiqian)}</span>
          <span title="將前十二神">${escapeHtml(jiangqian)}</span>
        </div>
      </div>
    `;

    const origBadgeText = isBeipai || this.chartDetailMode === 'pro' ? '來因' : '因';
    const isMultiLayerRoles = roleChips.length >= 3;

    return `
      <button type="button"
        class="palace-cell palace-area-${palace.earthlyBranch} text-left"
        data-palace-index="${palace.index}"
        data-branch="${palace.earthlyBranch}"
        data-palace-name="${palace.name}"
        aria-label="${palace.title} ${palace.ganZhi}">
        <div>
          <div class="palace-header">
            <div class="palace-title-wrap">
              <span class="palace-name">${escapeHtml(palace.name === '命宮' ? '命宮' : palace.name)}</span>
              ${palace.isBodyPalace ? '<span class="seal-badge" tabindex="0" data-astro-tip="身宮：代表三十歲後行動重心與後天努力方向最集中的宮位。" aria-label="身宮所在">身</span>' : ''}
              ${palace.isOriginalPalace ? `<span class="seal-badge" tabindex="0" data-astro-tip="來因宮：出生年天干所在的宮位，常被視為一生核心課題與緣分起點。" aria-label="來因宮所在">${origBadgeText}</span>` : ''}
              <span class="palace-relation-tag hidden" data-role="rel-tag"></span>
            </div>
            <div class="role-chip-row ${isMultiLayerRoles ? 'is-multi-layer' : ''}">${roleChips.join('')}</div>
          </div>

          <div class="palace-stars-area">
            ${majorHtml}
            ${mutagenHtml}
            ${selfMutHtml}
          </div>
          ${proLayerHtml}
        </div>

        <div class="palace-footer">
          <span class="palace-decadal-age" title="大限虛歲區間">${palace.decadal.range[0]}–${palace.decadal.range[1]}</span>
          <span class="pro-only-layer text-[0.6rem] text-[var(--text-muted)]">小限 ${palace.ages.slice(0, 3).join('.')}</span>
          <span class="palace-ganzhi">${escapeHtml(palace.ganZhi)}</span>
        </div>
      </button>
    `;
  }

  _renderMajorStarItem(star, isBorrowed) {
    return `
      <span class="major-star-item ${isBorrowed ? 'is-borrowed' : ''}">
        <span class="major-star-name">${escapeHtml(star.name)}</span>
        ${star.brightness ? `
          <span class="brightness-indicator" title="${escapeHtml(getBrightnessDotTitle(star.brightness))}">
            <span class="brightness-dot tier-${star.brightnessTier}"></span>
            <span>${escapeHtml(star.brightness)}</span>
          </span>` : ''}
      </span>
    `;
  }

  applyFocusClasses() {
    if (!this.el.grid || !this.chart) return;
    const focusIdx = this.getActiveFocusIndex();
    const focusPalace = this.chart.palaces[focusIdx];

    if (this.connMode === 'flying') {
      const targetTypesByIdx = new Map();
      const activeSet = new Set([focusIdx]);
      let jiClashIdx = -1;
      (focusPalace.flyingMutagens || []).forEach((f) => {
        if (f.targetPalaceIndex >= 0) {
          activeSet.add(f.targetPalaceIndex);
          if (!targetTypesByIdx.has(f.targetPalaceIndex)) targetTypesByIdx.set(f.targetPalaceIndex, []);
          targetTypesByIdx.get(f.targetPalaceIndex).push(f.type);
          if (f.type === '忌' && f.clashPalaceIndex >= 0) {
            jiClashIdx = f.clashPalaceIndex;
            activeSet.add(jiClashIdx);
          }
        }
      });

      this.el.grid.querySelectorAll('.palace-cell').forEach((cell) => {
        const idx = Number(cell.dataset.palaceIndex);
        cell.classList.remove('is-target', 'is-opposite', 'is-triad', 'is-dimmed', 'is-jichong', 'is-flying-target');
        const relTag = cell.querySelector('[data-role="rel-tag"]');
        if (relTag) {
          relTag.className = 'palace-relation-tag hidden';
          relTag.textContent = '';
        }

        if (idx === focusIdx) {
          cell.classList.add('is-target');
          if (relTag) { relTag.className = 'palace-relation-tag rel-target'; relTag.textContent = '發'; }
        } else if (idx === jiClashIdx && !targetTypesByIdx.has(idx)) {
          cell.classList.add('is-jichong');
          if (relTag) { relTag.className = 'palace-relation-tag rel-jichong'; relTag.textContent = '忌沖'; }
        } else if (targetTypesByIdx.has(idx)) {
          const types = targetTypesByIdx.get(idx);
          cell.classList.add('is-flying-target');
          if (idx === jiClashIdx) cell.classList.add('is-jichong');
          if (relTag) {
            const firstType = types[0];
            relTag.className = `palace-relation-tag rel-fly-${firstType}`;
            relTag.textContent = idx === jiClashIdx ? `飛${types.join('')}·忌沖` : `飛${types.join('')}`;
          }
        } else if (!activeSet.has(idx)) {
          cell.classList.add('is-dimmed');
        }
      });
      return;
    }

    const oppIdx = focusPalace.sanfang.oppositeIndex;
    const triadSet = new Set(focusPalace.sanfang.triadIndices);
    const activeSet = new Set(focusPalace.sanfang.allIndices);

    this.el.grid.querySelectorAll('.palace-cell').forEach((cell) => {
      const idx = Number(cell.dataset.palaceIndex);
      cell.classList.remove('is-target', 'is-opposite', 'is-triad', 'is-dimmed', 'is-jichong', 'is-flying-target');
      const relTag = cell.querySelector('[data-role="rel-tag"]');
      if (relTag) {
        relTag.className = 'palace-relation-tag hidden';
        relTag.textContent = '';
      }

      if (idx === focusIdx) {
        cell.classList.add('is-target');
        if (relTag) { relTag.className = 'palace-relation-tag rel-target'; relTag.textContent = '本'; }
      } else if (idx === oppIdx) {
        cell.classList.add('is-opposite');
        if (relTag) { relTag.className = 'palace-relation-tag rel-opposite'; relTag.textContent = '對'; }
      } else if (triadSet.has(idx)) {
        cell.classList.add('is-triad');
        if (relTag) { relTag.className = 'palace-relation-tag rel-triad'; relTag.textContent = '合'; }
      } else if (!activeSet.has(idx)) {
        cell.classList.add('is-dimmed');
      }
    });
  }

  renderCenterDashboard() {
    const center = document.getElementById('center-palace-dashboard');
    if (!center || !this.chart) return;

    const { meta } = this.chart;
    const focusIdx = this.getActiveFocusIndex();
    const palace = this.chart.palaces[focusIdx];
    const overlay = this.horoscope ? this.horoscope.palaceOverlays[focusIdx] : null;
    const essence = this.kb?.PALACE_ESSENCE?.[palace.name] || this.kb?.PALACE_ESSENCE?.['命宮'] || {
      modernDomain: palace.title,
      coreQuestion: '聚焦本宮核心結構與四化引動。',
    };
    const opp = this.chart.palaces[palace.sanfang.oppositeIndex];
    const triads = palace.sanfang.triadIndices.map((i) => this.chart.palaces[i]);
    const reportJump = getReportAnchorForPalace(palace.name);

    const roleText = this.horoscope && this.horoscope.mode === 'horoscope'
      ? [
          overlay.decadalRole ? (this.plainMode && this.cb.translateRoleFull ? this.cb.translateRoleFull('大', overlay.decadalCanonical) : `大限${overlay.decadalCanonical}`) : '',
          overlay.yearlyRole ? (this.plainMode && this.cb.translateRoleFull ? this.cb.translateRoleFull('流', overlay.yearlyCanonical) : `${this.horoscope.selectedYear} 流年${overlay.yearlyCanonical}`) : '',
          overlay.monthlyRole && this.horoscope.activeMonthly ? (this.plainMode && this.cb.translateRoleFull ? this.cb.translateRoleFull('月', overlay.monthlyCanonical) : `農曆${this.horoscope.activeMonthly.label}${overlay.monthlyCanonical}`) : '',
          overlay.dailyRole && this.horoscope.activeDaily
            ? (this.plainMode && this.cb.translateRoleFull
                ? `${this.horoscope.activeDaily.shortMd} ${this.cb.translateRoleFull('日', overlay.dailyCanonical)}`
                : (palace.index === this.horoscope.activeDaily.lifePalaceIndex
                    ? `${this.horoscope.activeDaily.shortMd} 日命（${palace.title}）`
                    : `${this.horoscope.activeDaily.shortMd} ${overlay.dailyRole}（日命：${this.horoscope.activeDaily.lifePalaceTitle}）`))
            : '',
        ].filter(Boolean).join(' · ')
      : '純本命盤視圖';

    const oneLiner = buildPalaceOneLiner(palace, overlay, this.kb);
    const isSampleOnly = !this.hasUserProfiles && Boolean(meta.profile && meta.profile.isSample);

    const flyingSummaryHtml = this.connMode === 'flying'
      ? `<div class="grid grid-cols-2 gap-1 mt-1.5 text-[0.65rem]">
           ${(palace.flyingMutagens || []).map((f) => {
             const clashNote = f.type === '忌' && f.clashPalaceTitle ? `（沖${escapeHtml(f.clashPalaceTitle)}）` : '';
             const selfNote = f.isSelfMutagen ? '·自化' : '';
             return `<button type="button" class="text-left px-1.5 py-0.5 rounded border border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer hover:border-[var(--accent-primary-border)]" data-jump-palace="${f.targetPalaceIndex}" aria-label="飛${escapeHtml(f.type)}${escapeHtml(f.starName)}入${escapeHtml(f.targetPalaceTitle)}">
               <span class="font-bold text-[var(--mutagen-${f.type === '祿' ? 'lu' : f.type === '權' ? 'quan' : f.type === '科' ? 'ke' : 'ji'}-text)]">飛${escapeHtml(f.type)}</span> ${escapeHtml(f.starName)} → ${escapeHtml(f.targetPalaceTitle)}${selfNote}${clashNote}
             </button>`;
           }).join('')}
         </div>`
      : '';

    center.innerHTML = `
      <div class="center-inner-card">
        <!-- Core Chart Meta Header -->
        <div class="flex flex-wrap items-start justify-between gap-2 pb-2.5 mb-2.5 border-b border-[var(--border-card)]">
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-serif-tc font-bold text-base text-[var(--text-primary)]">${escapeHtml(meta.nickname)}</span>
              <span class="text-[0.68rem] px-2 py-0.5 rounded-full border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary-strong)] font-semibold">${escapeHtml(meta.fiveElementsClass)}</span>
              <span class="text-[0.68rem] px-1.5 py-0.5 rounded border border-[var(--border-card)] text-[var(--text-secondary)]">${escapeHtml(meta.gender)} · ${escapeHtml(meta.zodiac)}</span>
            </div>
            <div class="text-[0.72rem] text-[var(--text-secondary)] mt-1 space-x-2">
              <span>陽 ${escapeHtml(meta.solarDate)}</span>
              <span>陰 ${escapeHtml(meta.lunarDate)}</span>
            </div>
          </div>
          <div class="text-right text-[0.7rem] text-[var(--text-secondary)] leading-snug">
            <div>命主 <strong class="text-[var(--text-primary)] font-serif-tc">${escapeHtml(meta.soul)}</strong> · 身主 <strong class="text-[var(--text-primary)] font-serif-tc">${escapeHtml(meta.body)}</strong></div>
            <div class="font-serif-tc tracking-wider text-[var(--text-primary)] mt-0.5">${escapeHtml(meta.chineseDate)}</div>
          </div>
        </div>

        ${meta.trueSolarInfo ? `
          <div class="text-[0.68rem] mb-2 px-2 py-1 rounded-lg bg-[var(--accent-secondary-soft)] text-[var(--text-primary)] border border-[var(--mutagen-ke-border)] flex flex-wrap items-center justify-between gap-1">
            <span>真太陽時已校正：${escapeHtml(meta.trueSolarInfo.originalTimeStr)} → <strong>${escapeHtml(meta.trueSolarInfo.adjustedTimeStr)}</strong></span>
            <span>(${meta.trueSolarInfo.deltaMinutes >= 0 ? '+' : ''}${meta.trueSolarInfo.deltaMinutes} 分 · ${escapeHtml(meta.trueSolarInfo.hourLabel)})</span>
          </div>
        ` : ''}

        <!-- Active Selected Palace Plain-Language Card -->
        <div class="rounded-xl p-2.5 bg-[var(--bg-secondary)] border border-[var(--border-card)]">
          <div class="flex flex-wrap items-center justify-between gap-1 mb-1">
            <div class="flex items-center gap-1.5">
              <span class="inline-block w-1.5 h-4 rounded-full bg-[var(--accent-primary)]"></span>
              <span class="font-serif-tc font-bold text-sm text-[var(--text-primary)]">${escapeHtml(palace.title)}${palace.isBodyPalace ? '（身宮）' : ''} · ${escapeHtml(palace.ganZhi)}</span>
            </div>
            <span class="text-[0.66rem] text-[var(--accent-primary-strong)] font-medium">${escapeHtml(roleText)}</span>
          </div>
          ${this.connMode === 'flying'
            ? `<div class="text-[0.71rem] font-semibold text-[var(--accent-primary-strong)] mb-0.5">${escapeHtml(palace.title)}（${escapeHtml(palace.heavenlyStem)}干）四化飛宮摘要</div>${flyingSummaryHtml}`
            : `<div class="text-[0.72rem] font-semibold text-[var(--accent-primary-strong)] mb-1">${escapeHtml(essence.modernDomain)} — ${escapeHtml(essence.shortTagline)}</div>
               <p class="text-[0.74rem] leading-relaxed text-[var(--text-secondary)] m-0">${escapeHtml(oneLiner)}</p>`}

          <div class="flex flex-wrap items-center justify-between gap-2 mt-2 pt-2 border-t border-[var(--border-card)]">
            <div class="flex flex-wrap gap-1.5 text-[0.66rem]">
              <button type="button" class="px-1.5 py-0.5 rounded border border-[var(--mutagen-quan-border)] bg-[var(--mutagen-quan-bg)] text-[var(--mutagen-quan-text)] cursor-pointer hover:brightness-110" data-jump-palace="${opp.index}" aria-label="跳轉檢視對宮${escapeHtml(opp.title)}">對宮 ${escapeHtml(opp.title)}</button>
              ${triads.map((t) => `<button type="button" class="px-1.5 py-0.5 rounded border border-[var(--mutagen-ke-border)] bg-[var(--mutagen-ke-bg)] text-[var(--mutagen-ke-text)] cursor-pointer hover:brightness-110" data-jump-palace="${t.index}" aria-label="跳轉檢視三合${escapeHtml(t.title)}">三合 ${escapeHtml(t.title)}</button>`).join('')}
            </div>
            <a href="${reportJump.target}" class="no-print text-[0.68rem] font-semibold text-[var(--accent-primary-strong)] hover:underline whitespace-nowrap" data-report-jump="${reportJump.target}">${escapeHtml(reportJump.label)} →</a>
          </div>
          ${isSampleOnly ? `
            <div class="no-print mt-2 pt-2 border-t border-[var(--border-card)]">
              <button type="button" id="btn-center-create-chart" class="btn-primary w-full rounded-lg py-1.5 px-3 text-xs font-semibold cursor-pointer" aria-label="立即排我的專屬命盤">
                立即排我的命盤
              </button>
            </div>
          ` : ''}
        </div>
      </div>
    `;

    center.querySelector('#btn-center-create-chart')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.cb.onOpenCreateDrawer) this.cb.onOpenCreateDrawer();
    });

    center.querySelectorAll('[data-jump-palace]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.selectPalace(Number(btn.dataset.jumpPalace));
      });
    });

    center.querySelectorAll('[data-report-jump]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        if (this.cb.onJumpToReport) {
          this.cb.onJumpToReport(link.dataset.reportJump);
        }
      });
    });
  }

  /**
   * Draw precision glowing SVG Bezier curves connecting target, opposite, and triad palaces
   * strictly within the inner perimeter of the 4x4 grid.
   */
  renderSanfangConnections() {
    const svg = document.getElementById('sanfang-svg');
    const grid = this.el.grid;
    const centerEl = document.getElementById('center-palace-dashboard');
    if (!svg || !grid || !centerEl || !this.chart) return;

    const gridRect = grid.getBoundingClientRect();
    if (gridRect.width < 10 || gridRect.height < 10) return;

    const centerRect = centerEl.getBoundingClientRect();
    const cx = centerRect.left - gridRect.left + centerRect.width / 2;
    const cy = centerRect.top - gridRect.top + centerRect.height / 2;

    const focusIdx = this.getActiveFocusIndex();
    const focusPalace = this.chart.palaces[focusIdx];
    const oppIdx = focusPalace.sanfang.oppositeIndex;
    const [wIdx, cIdx] = focusPalace.sanfang.triadIndices;

    const getAnchor = (pIdx) => {
      const p = this.chart.palaces[pIdx];
      const cell = grid.querySelector(`[data-palace-index="${pIdx}"]`);
      if (!cell) return { x: cx, y: cy };
      return computeInnerAnchor(p.earthlyBranch, cell.getBoundingClientRect(), gridRect);
    };

    const aTarget = getAnchor(focusIdx);
    const aOpp = getAnchor(oppIdx);
    const aW = getAnchor(wIdx);
    const aC = getAnchor(cIdx);

    // Quadratic curve pulled gently toward center so curves arc gracefully around center card
    const makeArc = (p1, p2, pull = 0.28) => {
      const mx = (p1.x + p2.x) / 2;
      const my = (p1.y + p2.y) / 2;
      const qx = mx + (cx - mx) * pull;
      const qy = my + (cy - my) * pull;
      return `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} Q ${qx.toFixed(1)} ${qy.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    };

    const styles = getComputedStyle(document.documentElement);
    const colPrimary = styles.getPropertyValue('--svg-primary').trim() || '#D4AF37';
    const colOpposite = styles.getPropertyValue('--svg-opposite').trim() || '#F59E0B';
    const colTriad = styles.getPropertyValue('--svg-triad').trim() || '#60A5FA';
    const colChord = styles.getPropertyValue('--svg-chord').trim() || 'rgba(212,175,55,0.35)';
    const colLu = styles.getPropertyValue('--mutagen-lu').trim() || '#34D399';
    const colQuan = styles.getPropertyValue('--mutagen-quan').trim() || '#F59E0B';
    const colKe = styles.getPropertyValue('--mutagen-ke').trim() || '#60A5FA';
    const colJi = styles.getPropertyValue('--mutagen-ji').trim() || '#F87171';
    const typeColorMap = { '祿': colLu, '權': colQuan, '科': colKe, '忌': colJi };

    const markerDefs = ['祿', '權', '科', '忌'].map((t) => `
      <marker id="arrow-${t}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
        <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="${typeColorMap[t]}" />
      </marker>
    `).join('');

    // Optional overlay arrow when hovering/focusing a centripetal ↓ chip
    let centripetalArrowSvg = '';
    if (this.hoveredCentripetal) {
      const { fromIdx, toIdx, type } = this.hoveredCentripetal;
      const pFrom = getAnchor(fromIdx);
      const pTo = getAnchor(toIdx);
      const col = typeColorMap[type] || colKe;
      centripetalArrowSvg = `
        <path d="${makeArc(pFrom, pTo, 0.14)}"
          fill="none" stroke="${col}" stroke-width="2.8" stroke-dasharray="6 4"
          marker-end="url(#arrow-${type})" filter="url(#astrolabe-glow)" opacity="0.98" />
        <circle cx="${pFrom.x.toFixed(1)}" cy="${pFrom.y.toFixed(1)}" r="5" fill="${col}" stroke="#FFFFFF" stroke-width="1.2" />
      `;
    }

    svg.setAttribute('viewBox', `0 0 ${gridRect.width.toFixed(1)} ${gridRect.height.toFixed(1)}`);

    // FLYING MUTAGENS MODE: draw 4 semantic arrows (祿/權/科/忌) + 忌沖 dotted line
    if (this.connMode === 'flying') {
      const landingCounts = new Map();
      const pathsHtml = [];
      const selfFlies = (focusPalace.flyingMutagens || []).filter((f) => f.targetPalaceIndex >= 0 && f.isSelfMutagen);
      if (selfFlies.length > 0) {
        selfFlies.forEach((sf, idx) => {
          const sfCol = typeColorMap[sf.type] || colPrimary;
          const r = (12 + idx * 3.5).toFixed(1);
          pathsHtml.push(`<circle cx="${aTarget.x.toFixed(1)}" cy="${aTarget.y.toFixed(1)}" r="${r}" fill="none" stroke="${sfCol}" stroke-width="2.2" stroke-dasharray="4 3" />`);
        });
        const dx = Math.abs(aTarget.x - cx) < 8 ? 0 : (aTarget.x > cx ? -10 : 10);
        const anchor = Math.abs(aTarget.x - cx) < 8 ? 'middle' : (aTarget.x > cx ? 'end' : 'start');
        const dy = aTarget.y > cy ? -16 : 18;
        const tspans = selfFlies
          .map((sf, i) => `${i > 0 ? `<tspan fill="${colPrimary}">・</tspan>` : ''}<tspan fill="${typeColorMap[sf.type] || colPrimary}">自${sf.type}</tspan>`)
          .join('');
        pathsHtml.push(`<text x="${(aTarget.x + dx).toFixed(1)}" y="${(aTarget.y + dy).toFixed(1)}" font-size="11" font-weight="700" text-anchor="${anchor}">${tspans}</text>`);
      }

      (focusPalace.flyingMutagens || []).forEach((f) => {
        if (f.targetPalaceIndex < 0) return;
        if (f.isSelfMutagen) return;
        const col = typeColorMap[f.type] || colPrimary;
        const count = landingCounts.get(f.targetPalaceIndex) || 0;
        landingCounts.set(f.targetPalaceIndex, count + 1);
        const pull = 0.22 + count * 0.24 * (count % 2 === 0 ? -1 : 1);
        const pEnd = getAnchor(f.targetPalaceIndex);
        const mx = (aTarget.x + pEnd.x) / 2;
        const my = (aTarget.y + pEnd.y) / 2;
        const qx = mx + (cx - mx) * pull;
        const qy = my + (cy - my) * pull;
        const lx = 0.25 * aTarget.x + 0.5 * qx + 0.25 * pEnd.x;
        const ly = 0.25 * aTarget.y + 0.5 * qy + 0.25 * pEnd.y;
        pathsHtml.push(`
          <path d="M ${aTarget.x.toFixed(1)} ${aTarget.y.toFixed(1)} Q ${qx.toFixed(1)} ${qy.toFixed(1)} ${pEnd.x.toFixed(1)} ${pEnd.y.toFixed(1)}"
            fill="none" stroke="${col}" stroke-width="2.5" stroke-linecap="round"
            marker-end="url(#arrow-${f.type})" filter="url(#astrolabe-glow)" opacity="0.94" />
          <circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="9" fill="#0B0F19" stroke="${col}" stroke-width="1.4" />
          <text x="${lx.toFixed(1)}" y="${(ly + 3.8).toFixed(1)}" fill="${col}" font-size="10" font-weight="700" text-anchor="middle">${f.type}</text>
        `);
        if (f.type === '忌' && f.clashPalaceIndex >= 0) {
          const pClash = getAnchor(f.clashPalaceIndex);
          pathsHtml.push(`
            <path d="${makeArc(pEnd, pClash, 0.08)}"
              fill="none" stroke="${colJi}" stroke-width="2" stroke-dasharray="4 4"
              marker-end="url(#arrow-忌)" opacity="0.86" />
          `);
        }
      });

      svg.innerHTML = `
        <defs>
          <filter id="astrolabe-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          ${markerDefs}
        </defs>
        ${pathsHtml.join('')}
        <circle class="svg-node-pulse" cx="${aTarget.x.toFixed(1)}" cy="${aTarget.y.toFixed(1)}" r="9.5" fill="${colPrimary}" opacity="0.28" />
        <circle cx="${aTarget.x.toFixed(1)}" cy="${aTarget.y.toFixed(1)}" r="5.5" fill="${colPrimary}" stroke="#FFFFFF" stroke-width="1.4" />
        ${centripetalArrowSvg}
      `;
      return;
    }

    // Two-pass SVG layering: glowing beams traverse cleanly beneath the frosted center card
    // while pulsing border anchor nodes render crisply right at the palace perimeter junctions
    svg.innerHTML = `
      <defs>
        <filter id="astrolabe-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.8" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        ${markerDefs}
        <linearGradient id="grad-opp" x1="${aTarget.x}" y1="${aTarget.y}" x2="${aOpp.x}" y2="${aOpp.y}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="${colPrimary}" stop-opacity="0.98" />
          <stop offset="100%" stop-color="${colOpposite}" stop-opacity="0.92" />
        </linearGradient>
        <linearGradient id="grad-triad-1" x1="${aTarget.x}" y1="${aTarget.y}" x2="${aW.x}" y2="${aW.y}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="${colPrimary}" stop-opacity="0.95" />
          <stop offset="100%" stop-color="${colTriad}" stop-opacity="0.92" />
        </linearGradient>
        <linearGradient id="grad-triad-2" x1="${aTarget.x}" y1="${aTarget.y}" x2="${aC.x}" y2="${aC.y}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="${colPrimary}" stop-opacity="0.95" />
          <stop offset="100%" stop-color="${colTriad}" stop-opacity="0.92" />
        </linearGradient>
      </defs>

      <!-- Triad Base Chord (subtle dashed arc pulled gracefully toward edge corridor) -->
      <path d="${makeArc(aW, aC, 0.14)}"
        fill="none" stroke="${colChord}" stroke-width="1.5" stroke-dasharray="5 5" opacity="0.82" />

      <!-- Primary Triad Curves (Target <-> Wealth / Career) -->
      <path d="${makeArc(aTarget, aW, 0.18)}"
        fill="none" stroke="url(#grad-triad-1)" stroke-width="2.6" stroke-linecap="round"
        filter="url(#astrolabe-glow)" opacity="0.92" />
      <path d="${makeArc(aTarget, aC, 0.18)}"
        fill="none" stroke="url(#grad-triad-2)" stroke-width="2.6" stroke-linecap="round"
        filter="url(#astrolabe-glow)" opacity="0.92" />

      <!-- Primary Opposite Axis -->
      <path d="${makeArc(aTarget, aOpp, 0.08)}"
        fill="none" stroke="url(#grad-opp)" stroke-width="2.7" stroke-linecap="round"
        stroke-dasharray="8 5" filter="url(#astrolabe-glow)" opacity="0.95" />

      <!-- Anchor Glowing Nodes -->
      <g filter="url(#astrolabe-glow)">
        <circle cx="${aW.x.toFixed(1)}" cy="${aW.y.toFixed(1)}" r="5" fill="${colTriad}" stroke="#FFFFFF" stroke-width="1.1" />
        <circle cx="${aC.x.toFixed(1)}" cy="${aC.y.toFixed(1)}" r="5" fill="${colTriad}" stroke="#FFFFFF" stroke-width="1.1" />
        <circle cx="${aOpp.x.toFixed(1)}" cy="${aOpp.y.toFixed(1)}" r="5.5" fill="${colOpposite}" stroke="#FFFFFF" stroke-width="1.1" />
        <circle class="svg-node-pulse" cx="${aTarget.x.toFixed(1)}" cy="${aTarget.y.toFixed(1)}" r="10" fill="${colPrimary}" opacity="0.32" />
        <circle cx="${aTarget.x.toFixed(1)}" cy="${aTarget.y.toFixed(1)}" r="6" fill="${colPrimary}" stroke="#FFFFFF" stroke-width="1.5" />
      </g>
      ${centripetalArrowSvg}
    `;
  }

  /**
   * Render Horizontal Decadal -> Yearly -> Monthly -> Daily Horoscope Timeline
   * with desktop chevron buttons, edge fade masks, wheel-to-horizontal, drag-to-scroll,
   * and optional zero-scroll 5x2 / 6x2 grid mode.
   */
  _ensureRailItemVisible(rail, activeEl) {
    if (!rail || !activeEl) return;
    const itemLeft = activeEl.offsetLeft;
    const itemRight = itemLeft + activeEl.offsetWidth;
    const viewLeft = rail.scrollLeft;
    const viewRight = viewLeft + rail.clientWidth;
    const pad = 36;
    if (itemLeft >= viewLeft && itemRight <= viewRight) return; // Already cleanly visible — don't clip start items!
    if (itemLeft < viewLeft) {
      rail.scrollLeft = Math.max(0, itemLeft - pad);
    } else {
      rail.scrollLeft = Math.max(0, itemRight - rail.clientWidth + pad);
    }
  }

  _bindTimelineRailEnhancements(shell) {
    const rail = shell.querySelector('.timeline-scroll');
    const prevBtn = shell.querySelector('.timeline-nav-arrow.is-prev');
    const nextBtn = shell.querySelector('.timeline-nav-arrow.is-next');
    if (!rail) return;

    const updateEdges = () => {
      const maxScroll = Math.max(0, rail.scrollWidth - rail.clientWidth);
      shell.classList.toggle('can-scroll-left', rail.scrollLeft > 4);
      shell.classList.toggle('can-scroll-right', maxScroll > 4 && rail.scrollLeft < maxScroll - 4);
    };

    rail.addEventListener('scroll', updateEdges, { passive: true });
    requestAnimationFrame(updateEdges);

    // Arrow buttons
    const step = () => Math.max(200, Math.round(rail.clientWidth * 0.65));
    if (prevBtn) prevBtn.addEventListener('click', () => rail.scrollBy({ left: -step(), behavior: 'smooth' }));
    if (nextBtn) nextBtn.addEventListener('click', () => rail.scrollBy({ left: step(), behavior: 'smooth' }));

    // Mouse wheel vertical -> horizontal when hovering over overflowing rail
    rail.addEventListener('wheel', (e) => {
      if (rail.scrollWidth <= rail.clientWidth + 2) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        const atStart = rail.scrollLeft <= 1 && e.deltaY < 0;
        const atEnd = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 1 && e.deltaY > 0;
        if (!atStart && !atEnd) {
          e.preventDefault();
          rail.scrollLeft += e.deltaY;
        }
      }
    }, { passive: false });

    // Mouse drag-to-scroll with click protection threshold
    let isDown = false;
    let startX = 0;
    let startLeft = 0;
    let dragged = false;

    rail.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || rail.scrollWidth <= rail.clientWidth + 2) return;
      isDown = true;
      dragged = false;
      startX = e.pageX;
      startLeft = rail.scrollLeft;
    });
    window.addEventListener('mousemove', (e) => {
      if (!isDown) return;
      const dx = e.pageX - startX;
      if (Math.abs(dx) > 5) {
        dragged = true;
        rail.classList.add('is-dragging');
        rail.scrollLeft = startLeft - dx;
      }
    });
    window.addEventListener('mouseup', () => {
      if (!isDown) return;
      isDown = false;
      rail.classList.remove('is-dragging');
      if (dragged) {
        const swallowClick = (ev) => {
          ev.stopPropagation();
          ev.preventDefault();
        };
        rail.addEventListener('click', swallowClick, { capture: true, once: true });
        setTimeout(() => rail.removeEventListener('click', swallowClick, { capture: true }), 40);
      }
    });

    shell._updateTimelineEdges = updateEdges;
  }

  renderTimeline() {
    const container = this.el.timeline;
    if (!container || !this.chart || !this.horoscope) return;

    const h = this.horoscope;
    const isNatal = h.mode === 'natal';
    const currentYear = new Date().getFullYear();
    const isGrid = this.timelineCompactGrid;

    const decadalsHtml = this.chart.decadals.map((d) => {
      const active = !isNatal && d.stepIndex === h.decadalStepIndex;
      const isCurrentEra = currentYear >= d.yearRange[0] && currentYear <= d.yearRange[1];
      return `
        <button type="button" class="timeline-decadal-btn ${active ? 'is-active' : ''}" data-decadal-step="${d.stepIndex}" aria-label="切換至 ${d.ageRange[0]} 至 ${d.ageRange[1]} 歲 ${escapeHtml(d.ganZhi)}大限 ${escapeHtml(d.palaceTitle)}">
          <span class="text-[0.68rem] font-semibold opacity-80">${d.ageRange[0]}–${d.ageRange[1]} 歲${isCurrentEra ? ' · 當前' : ''}</span>
          <span class="font-serif-tc font-bold text-sm mt-0.5">${escapeHtml(d.ganZhi)}限</span>
          <span class="text-[0.66rem] opacity-75 mt-0.5">${escapeHtml(d.palaceTitle)}</span>
        </button>
      `;
    }).join('');

    const yearlyHtml = h.yearlyList.map((y) => {
      const active = !isNatal && y.year === h.selectedYear;
      return `
        <button type="button" class="timeline-pill-btn ${active ? 'is-active' : ''}" data-year="${y.year}" title="${y.year} ${y.ganZhi}年（流命在${y.lifePalaceTitle}）" aria-label="切換至 ${y.year} ${escapeHtml(y.ganZhi)}流年">
          ${y.year} ${escapeHtml(y.ganZhi)} <span class="opacity-75 text-[0.68rem]">${y.age}歲</span>
        </button>
      `;
    }).join('');

    const monthlyHtml = h.monthlyList.map((m) => {
      const active = !isNatal && h.selectedMonthIndex === m.listIndex;
      return `
        <button type="button" class="timeline-pill-btn ${active ? 'is-active' : ''}" data-month-index="${m.listIndex}" title="農曆${m.label} · ${m.ganZhi} · 流月命宮在${m.lifePalaceTitle}" aria-label="切換至農曆${escapeHtml(m.label)} ${escapeHtml(m.ganZhi)}流月">
          ${escapeHtml(m.label)} <span class="opacity-70 text-[0.66rem]">${escapeHtml(m.ganZhi)}</span>
        </button>
      `;
    }).join('');

    const wrapRail = (id, innerHtml) => `
      <div class="timeline-rail-shell">
        <button type="button" class="timeline-nav-arrow is-prev" aria-label="向左捲動">‹</button>
        <div class="timeline-scroll" id="${id}">${innerHtml}</div>
        <button type="button" class="timeline-nav-arrow is-next" aria-label="向右捲動">›</button>
      </div>
    `;

    container.innerHTML = `
      <div class="surface-card p-3.5 sm:p-4">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-serif-tc font-bold text-sm text-[var(--text-primary)]">運限時間軸導航</span>
            <span class="text-[0.72rem] text-[var(--text-secondary)]">
              ${isNatal
                ? '目前顯示：純本命盤'
                : `${h.activeDecadal.ganZhi}大限（${h.activeDecadal.ageRange[0]}–${h.activeDecadal.ageRange[1]}歲） × ${h.activeYearly.year} ${h.activeYearly.ganZhi}流年${h.activeMonthly ? ` × 農曆${h.activeMonthly.label}` : ''}${h.activeDaily ? ` × ${h.activeDaily.shortMd}流日` : ''}`}
            </span>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <button type="button" class="btn-ghost rounded-lg px-2 py-1 text-[0.7rem] font-medium cursor-pointer" data-timeline-action="toggle-grid" title="在橫向滑動與展開網格間切換" aria-label="${isGrid ? '切換為單列滑動時間軸' : '切換為網格展開時間軸'}">${isGrid ? '單列滑動' : '網格展開'}</button>
            <button type="button" class="btn-ghost rounded-lg px-2.5 py-1 text-[0.7rem] font-medium cursor-pointer" data-timeline-action="today" aria-label="切回今年流年">切回今年</button>
            <button type="button" class="btn-primary rounded-lg px-2.5 py-1 text-[0.7rem] font-semibold cursor-pointer" data-timeline-action="locate-today" title="一鍵定位系統今日的大限、流年、農曆流月與今日流日" aria-label="定位系統今日的大限、流年、農曆流月與流日">定位今日</button>
            <button type="button" class="btn-ghost rounded-lg px-2.5 py-1 text-[0.7rem] font-medium cursor-pointer ${isNatal ? 'border-[var(--accent-primary)] text-[var(--accent-primary-strong)] bg-[var(--accent-primary-soft)]' : ''}" data-timeline-action="natal" aria-label="${isNatal ? '顯示運限疊加視圖' : '切換為純本命視圖'}">${isNatal ? '顯示運限疊加' : '純本命視圖'}</button>
          </div>
        </div>

        <!-- Level 1: Decadal Rail -->
        <div class="flex items-center justify-between gap-2 mb-1">
          <span class="text-[0.68rem] font-semibold text-[var(--text-muted)] tracking-wider">十年大限</span>
          <span class="hidden sm:inline text-[0.66rem] text-[var(--text-muted)]">支援箭頭、滑鼠滾輪或拖曳左右滑動</span>
        </div>
        ${wrapRail('timeline-decadal-rail', decadalsHtml)}

        <!-- Level 2: Yearly Pills / Grid -->
        <div class="mt-2.5 pt-2.5 border-t border-[var(--border-card)] ${isNatal ? 'opacity-50 pointer-events-none' : ''}">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <span class="text-[0.68rem] font-semibold text-[var(--text-muted)] tracking-wider">${escapeHtml(h.activeDecadal.ganZhi)}大限流年（${h.activeDecadal.yearRange[0]}–${h.activeDecadal.yearRange[1]}）</span>
            <span class="text-[0.68rem] text-[var(--accent-primary-strong)]">
              流四化：${h.mutagenPaths.yearly.map((m) => `${m.starName}${m.type}`).join(' · ')}
            </span>
          </div>
          ${isGrid ? `<div class="timeline-grid-yearly" id="timeline-yearly-rail">${yearlyHtml}</div>` : wrapRail('timeline-yearly-rail', yearlyHtml)}
        </div>

        <!-- Level 3: Monthly Pills / Grid + Optional Daily Date -->
        <div class="mt-2 pt-2 border-t border-[var(--border-card)] ${isNatal ? 'opacity-50 pointer-events-none' : ''}">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <span class="text-[0.68rem] font-semibold text-[var(--text-muted)] tracking-wider">${h.selectedYear} 農曆流月（點選可疊加流月宮職與四化）</span>
            <div class="flex items-center gap-1.5">
              ${h.selectedMonthIndex !== null ? '<button type="button" class="text-[0.68rem] text-[var(--text-secondary)] hover:text-[var(--accent-primary-strong)] underline cursor-pointer" data-timeline-action="clear-month" aria-label="取消流月疊加">取消流月</button>' : ''}
              <label class="text-[0.68rem] text-[var(--text-muted)]" for="daily-date-picker">流日</label>
              <input type="date" id="daily-date-picker" class="field-input !w-auto !py-1 !px-2 !text-[0.72rem]" value="${escapeHtml(h.selectedDailyDate || '')}" />
              ${h.selectedDailyDate ? '<button type="button" class="text-[0.68rem] text-[var(--text-secondary)] hover:underline cursor-pointer" data-timeline-action="clear-daily" aria-label="清除流日選取">清除</button>' : ''}
            </div>
          </div>
          ${isGrid ? `<div class="timeline-grid-monthly" id="timeline-monthly-rail">${monthlyHtml}</div>` : wrapRail('timeline-monthly-rail', monthlyHtml)}
        </div>
      </div>
    `;

    // Enhance every rail shell with arrows, fade masks, wheel, and drag-to-scroll
    container.querySelectorAll('.timeline-rail-shell').forEach((shell) => {
      this._bindTimelineRailEnhancements(shell);
    });

    // Smart visibility (never crops start items when already visible!)
    this._ensureRailItemVisible(container.querySelector('#timeline-decadal-rail'), container.querySelector('#timeline-decadal-rail .is-active'));
    this._ensureRailItemVisible(container.querySelector('#timeline-yearly-rail'), container.querySelector('#timeline-yearly-rail .is-active'));
    this._ensureRailItemVisible(container.querySelector('#timeline-monthly-rail'), container.querySelector('#timeline-monthly-rail .is-active'));

    // Recompute fade edges after initial scroll adjustments
    requestAnimationFrame(() => {
      container.querySelectorAll('.timeline-rail-shell').forEach((shell) => {
        if (shell._updateTimelineEdges) shell._updateTimelineEdges();
      });
    });

    // Bind events
    container.querySelectorAll('[data-decadal-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.cb.onHoroscopeChange) {
          this.cb.onHoroscopeChange({ mode: 'horoscope', decadalStepIndex: Number(btn.dataset.decadalStep), selectedMonthIndex: null, selectedDailyDate: null });
        }
      });
    });
    container.querySelectorAll('[data-year]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.cb.onHoroscopeChange) {
          this.cb.onHoroscopeChange({ mode: 'horoscope', selectedYear: Number(btn.dataset.year), selectedMonthIndex: null, selectedDailyDate: null });
        }
      });
    });
    container.querySelectorAll('[data-month-index]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextIdx = Number(btn.dataset.monthIndex);
        if (this.cb.onHoroscopeChange) {
          this.cb.onHoroscopeChange({
            mode: 'horoscope',
            selectedMonthIndex: this.horoscope.selectedMonthIndex === nextIdx ? null : nextIdx,
            selectedDailyDate: null,
          });
        }
      });
    });
    const dailyInput = container.querySelector('#daily-date-picker');
    if (dailyInput) {
      dailyInput.addEventListener('change', () => {
        if (this.cb.onHoroscopeChange) {
          const val = dailyInput.value || null;
          this.cb.onHoroscopeChange({
            mode: 'horoscope',
            selectedDailyDate: val,
            syncFromDaily: Boolean(val),
          }, { scrollToTactical: Boolean(val) });
        }
      });
    }
    container.querySelectorAll('[data-timeline-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.timelineAction;
        if (act === 'toggle-grid') {
          this.timelineCompactGrid = !this.timelineCompactGrid;
          this.renderTimeline();
          return;
        }
        if (!this.cb.onHoroscopeChange) return;
        if (act === 'locate-today') {
          const todayStr = getLocalTodayDateStr();
          this.cb.onHoroscopeChange({
            mode: 'horoscope',
            selectedDailyDate: todayStr,
            syncFromDaily: true,
          }, { scrollToTactical: true, focusDaily: true });
        } else if (act === 'today') {
          this.cb.onHoroscopeChange({ mode: 'horoscope', decadalStepIndex: null, selectedYear: new Date().getFullYear(), selectedMonthIndex: null, selectedDailyDate: null });
        } else if (act === 'natal') {
          this.cb.onHoroscopeChange({ mode: this.horoscope.mode === 'natal' ? 'horoscope' : 'natal' });
        } else if (act === 'clear-month') {
          this.cb.onHoroscopeChange({ selectedMonthIndex: null, selectedDailyDate: null });
        } else if (act === 'clear-daily') {
          this.cb.onHoroscopeChange({ selectedDailyDate: null });
        }
      });
    });
  }

  /**
   * Render Mobile (< 768px) Swipeable Palace Card Stream.
   */
  renderMobileCards() {
    const container = this.el.mobileCards;
    if (!container || !this.chart) return;

    const filterGroups = {
      all: this.chart.palaces.map((p) => p.name),
      core: ['命宮', '官祿', '財帛', '遷移', '福德'],
      relations: ['夫妻', '僕役', '兄弟', '子女', '父母'],
      assets: ['田宅', '疾厄', '福德', '財帛'],
    };
    const allowed = new Set(filterGroups[this.mobileFilter] || filterGroups.all);
    const ordered = [
      this.chart.palaceByName['命宮'],
      this.chart.palaceByName['官祿'],
      this.chart.palaceByName['財帛'],
      this.chart.palaceByName['遷移'],
      this.chart.palaceByName['夫妻'],
      this.chart.palaceByName['福德'],
      this.chart.palaceByName['田宅'],
      this.chart.palaceByName['疾厄'],
      this.chart.palaceByName['僕役'],
      this.chart.palaceByName['兄弟'],
      this.chart.palaceByName['子女'],
      this.chart.palaceByName['父母'],
    ].filter((p) => p && allowed.has(p.name));

    const chipsHtml = [
      { id: 'all', label: '全部十二宮' },
      { id: 'core', label: '命身與事業' },
      { id: 'relations', label: '感情與人際' },
      { id: 'assets', label: '資產與身心' },
    ].map((c) => `
      <button type="button" class="timeline-pill-btn ${this.mobileFilter === c.id ? 'is-active' : ''}" data-mobile-filter="${c.id}" aria-label="篩選手機宮位卡片：${c.label}">${c.label}</button>
    `).join('');

    const cardsHtml = ordered.map((palace) => {
      const overlay = this.horoscope ? this.horoscope.palaceOverlays[palace.index] : null;
      const essence = this.kb?.PALACE_ESSENCE?.[palace.name] || this.kb?.PALACE_ESSENCE?.['命宮'] || {
      modernDomain: palace.title,
      coreQuestion: '聚焦本宮核心結構與四化引動。',
    };
      const isSelected = palace.index === this.selectedPalaceIndex;
      const opp = this.chart.palaces[palace.sanfang.oppositeIndex];
      const triads = palace.sanfang.triadIndices.map((i) => this.chart.palaces[i]);
      const oneLiner = buildPalaceOneLiner(palace, overlay, this.kb);

      return `
        <article class="mobile-palace-card ${isSelected ? 'is-target' : ''}" data-mobile-palace="${palace.index}">
          <div class="flex items-start justify-between gap-2 pb-2 mb-2.5 border-b border-[var(--border-card)]">
            <div>
              <div class="flex items-center gap-1.5">
                <span class="font-serif-tc font-bold text-lg text-[var(--text-primary)]">${escapeHtml(palace.title)}</span>
                ${palace.isBodyPalace ? '<span class="seal-badge">身宮</span>' : ''}
              </div>
              <div class="text-[0.74rem] text-[var(--accent-primary-strong)] font-medium mt-0.5">${escapeHtml(essence.modernDomain)}</div>
            </div>
            <div class="text-right">
              <div class="font-serif-tc font-semibold text-sm text-[var(--text-primary)]">${escapeHtml(palace.ganZhi)}</div>
              <div class="text-[0.68rem] text-[var(--text-muted)]">大限 ${palace.decadal.range[0]}–${palace.decadal.range[1]}</div>
            </div>
          </div>

          ${overlay && this.horoscope.mode === 'horoscope' ? `
            <div class="flex flex-wrap gap-1.5 mb-2.5">
              ${overlay.decadalRole ? `<span class="role-chip scope-decadal">大限${escapeHtml(overlay.decadalCanonical)}</span>` : ''}
              ${overlay.yearlyRole ? `<span class="role-chip scope-yearly">${this.horoscope.selectedYear}流年${escapeHtml(overlay.yearlyCanonical)}</span>` : ''}
              ${overlay.monthlyRole && this.horoscope.activeMonthly ? `<span class="role-chip scope-monthly">農曆${escapeHtml(this.horoscope.activeMonthly.label)}${escapeHtml(overlay.monthlyCanonical)}</span>` : ''}
              ${overlay.dailyRole && this.horoscope.activeDaily ? `<span class="role-chip scope-daily">${escapeHtml(this.horoscope.activeDaily.shortMd)}日${escapeHtml(overlay.dailyCanonical)}</span>` : ''}
            </div>
          ` : ''}

          <div class="mb-2">
            ${palace.isEmptyMajor ? `<div class="empty-palace-label mb-1.5">空宮 · 借對宮${escapeHtml(opp.title)}</div>` : ''}
            <div class="major-stars-row">
              ${palace.effectiveMajorStars.map((s) => this._renderMajorStarItem(s, palace.isEmptyMajor)).join('')}
            </div>
            ${overlay && overlay.mutagenBadges.length ? `
              <div class="mutagen-row mt-2">
                ${overlay.mutagenBadges.map((b) => `<span class="mutagen-pill scope-${b.scope} type-${b.type}">${escapeHtml(b.label)} · ${escapeHtml(b.starName)}</span>`).join('')}
              </div>
            ` : ''}
          </div>

          <p class="text-[0.82rem] leading-relaxed text-[var(--text-secondary)] my-2.5">${escapeHtml(oneLiner)}</p>

          <div class="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--border-card)] text-[0.68rem] text-[var(--text-muted)]">
            <span>對宮：${escapeHtml(opp.title)}</span>
            <span>·</span>
            <span>三合：${triads.map((t) => escapeHtml(t.title)).join('、')}</span>
          </div>
          ${palace.minorStars.length ? `
            <div class="flex flex-wrap gap-1.5 mt-2 text-[0.7rem]">
              ${palace.minorStars.map((s) => `<span class="${s.type === 'soft' ? 'star-auspicious' : s.type === 'tough' ? 'star-malefic' : 'star-helper'}">${escapeHtml(s.name)}${escapeHtml(s.brightness)}</span>`).join('')}
            </div>
          ` : ''}
        </article>
      `;
    }).join('');

    const shortChar = (pName) => (pName === '命宮' ? '命' : pName.charAt(0));
    const jumpPillsHtml = ordered.map((p, idx) => `
      <button type="button" class="mobile-jump-pill ${p.index === this.selectedPalaceIndex ? 'is-active' : ''}" data-mobile-jump-idx="${idx}" title="${escapeHtml(p.title)}" aria-label="快速跳轉至${escapeHtml(p.title)}">${escapeHtml(shortChar(p.name))}</button>
    `).join('');

    const activeOrderIdx = Math.max(0, ordered.findIndex((p) => p.index === this.selectedPalaceIndex));
    const activePalaceName = ordered[activeOrderIdx] ? ordered[activeOrderIdx].title : '';

    container.innerHTML = `
      <div class="flex items-center justify-between gap-2 mb-1.5">
        <div class="timeline-scroll !pb-0.5">${chipsHtml}</div>
      </div>
      <div class="flex items-center justify-between gap-2 text-[0.72rem] text-[var(--text-secondary)] mb-1">
        <span id="mobile-card-progress" class="font-semibold text-[var(--accent-primary-strong)] tabular-nums">第 ${activeOrderIdx + 1} / ${ordered.length} 宮 · ${escapeHtml(activePalaceName)}</span>
        <span class="text-[var(--text-muted)]">點擊下方快跳或左右滑動</span>
      </div>
      <div class="mobile-jump-bar" id="mobile-jump-bar">${jumpPillsHtml}</div>
      <div class="mobile-carousel" id="mobile-palace-carousel">${cardsHtml}</div>
    `;

    const carousel = container.querySelector('#mobile-palace-carousel');
    const progressEl = container.querySelector('#mobile-card-progress');
    const jumpButtons = [...container.querySelectorAll('[data-mobile-jump-idx]')];
    const cardEls = [...container.querySelectorAll('.mobile-palace-card')];

    const syncProgress = (idx) => {
      if (idx < 0 || idx >= ordered.length) return;
      if (progressEl) progressEl.textContent = `第 ${idx + 1} / ${ordered.length} 宮 · ${ordered[idx].title}`;
      jumpButtons.forEach((b, i) => b.classList.toggle('is-active', i === idx));
    };

    if (carousel && cardEls.length) {
      let scrollTimer = null;
      carousel.addEventListener('scroll', () => {
        if (scrollTimer) clearTimeout(scrollTimer);
        scrollTimer = setTimeout(() => {
          const centerX = carousel.scrollLeft + carousel.clientWidth / 2;
          let bestIdx = 0;
          let bestDist = Infinity;
          cardEls.forEach((el, i) => {
            const cMid = el.offsetLeft + el.offsetWidth / 2;
            const dist = Math.abs(cMid - centerX);
            if (dist < bestDist) { bestDist = dist; bestIdx = i; }
          });
          syncProgress(bestIdx);
        }, 50);
      }, { passive: true });
    }

    jumpButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.mobileJumpIdx);
        const card = cardEls[idx];
        if (card && carousel) {
          carousel.scrollTo({ left: Math.max(0, card.offsetLeft - (carousel.clientWidth - card.offsetWidth) / 2), behavior: 'smooth' });
          syncProgress(idx);
        }
      });
    });

    container.querySelectorAll('[data-mobile-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.mobileFilter = btn.dataset.mobileFilter;
        this.renderMobileCards();
      });
    });

    container.querySelectorAll('[data-mobile-palace]').forEach((card) => {
      card.addEventListener('click', () => {
        this.selectPalace(Number(card.dataset.mobilePalace));
      });
    });
  }
}
