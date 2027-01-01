/**
 * guide-ui.js
 * Three-Layer Help System for 星曜策:
 * 1. Help Modal (3 accessible Tabs: 快速上手 / 盤面符號速查 / 常見問題與進階功能)
 * 2. First-visit 3-Step Spotlight Onboarding (localStorage: ziwei_onboarding_done)
 * 3. Contextual Hover/Focus Tooltip for chart symbols (↑自化 / ↓向心 / 來因 / 身 / 借 / 四化)
 */

const ONBOARDING_STORAGE_KEY = 'ziwei_onboarding_done';

const SVG_ICON_CLOSE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>';
const SVG_ICON_CHEVRON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>';

const ONBOARDING_STEPS = [
  {
    step: 1,
    title: '輸入你的專屬生辰',
    body: '點這裡輸入你的出生時間，取代範例命盤',
    getTarget: () => document.getElementById('btn-toggle-drawer'),
  },
  {
    step: 2,
    title: '點擊高亮三方四正',
    body: '點擊宮位可高亮三方四正，中宮與右側報告會同步導讀',
    getTarget: () => {
      const mobileCard = document.querySelector('#astrolabe-pane[data-mobile-view="cards"] .mobile-palace-card.is-target');
      if (mobileCard && mobileCard.offsetParent !== null) return mobileCard;
      return document.querySelector('#astrolabe-grid .palace-cell.is-target')
        || document.querySelector('#astrolabe-grid .palace-cell');
    },
  },
  {
    step: 3,
    title: '切換運限與定位今日',
    body: '這裡可切換大限、流年，或點「定位今日」看當下運勢',
    getTarget: () => document.getElementById('horoscope-timeline'),
  },
];

function buildHelpModalMarkup() {
  return `
    <div id="help-modal-backdrop" class="help-modal-backdrop no-print" hidden aria-hidden="true">
      <div id="help-modal-dialog" class="help-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="help-modal-title">
        <div class="help-modal-header">
          <div>
            <div class="text-[0.68rem] font-bold tracking-widest text-[var(--accent-primary-strong)] uppercase">USER GUIDE &amp; GLOSSARY</div>
            <h2 id="help-modal-title" class="font-serif-tc font-bold text-xl text-[var(--text-primary)] mt-0.5">星曜策 · 使用說明與符號速查</h2>
          </div>
          <button type="button" id="btn-close-help" class="btn-ghost rounded-full w-8 h-8 inline-flex items-center justify-center cursor-pointer flex-shrink-0" aria-label="關閉使用說明視窗">
            ${SVG_ICON_CLOSE}
          </button>
        </div>

        <!-- Tabs -->
        <div class="help-tablist" role="tablist" aria-label="使用說明分類">
          <button type="button" role="tab" id="help-tab-start" class="help-tab-btn is-active" data-help-tab="start" aria-selected="true" aria-controls="help-panel-start" aria-label="快速上手分頁">快速上手</button>
          <button type="button" role="tab" id="help-tab-symbols" class="help-tab-btn" data-help-tab="symbols" aria-selected="false" aria-controls="help-panel-symbols" aria-label="盤面符號速查分頁">盤面符號速查</button>
          <button type="button" role="tab" id="help-tab-faq" class="help-tab-btn" data-help-tab="faq" aria-selected="false" aria-controls="help-panel-faq" aria-label="常見問題與進階功能分頁">常見問題與進階功能</button>
        </div>

        <!-- Tab Panels -->
        <div class="help-modal-body">
          <!-- Panel 1: Quick Start -->
          <section id="help-panel-start" role="tabpanel" aria-labelledby="help-tab-start" class="help-tabpanel">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
              <div class="help-step-card">
                <div class="help-step-num">1</div>
                <div>
                  <h3 class="font-serif-tc font-bold text-sm text-[var(--text-primary)] mb-1">輸入生辰排盤</h3>
                  <p class="text-xs leading-relaxed text-[var(--text-secondary)] m-0">點擊右上角生辰膠囊，填入國曆或農曆出生年月日、性別與時辰，即可取代範例命盤並可儲存至本機命例庫。</p>
                </div>
              </div>
              <div class="help-step-card">
                <div class="help-step-num">2</div>
                <div>
                  <h3 class="font-serif-tc font-bold text-sm text-[var(--text-primary)] mb-1">查看三方四正互動</h3>
                  <p class="text-xs leading-relaxed text-[var(--text-secondary)] m-0">點擊或懸停任一宮位，中宮會高亮繪製對宮與三合連線，並同步顯示白話定位與對應報告跳轉入口。</p>
                </div>
              </div>
              <div class="help-step-card">
                <div class="help-step-num">3</div>
                <div>
                  <h3 class="font-serif-tc font-bold text-sm text-[var(--text-primary)] mb-1">切換運限或定位今日</h3>
                  <p class="text-xs leading-relaxed text-[var(--text-secondary)] m-0">捲動左側星盤下方時間軸切換十年大限、流年與農曆流月，或直接點擊「定位今日」一鍵展開流月與流日戰術卡。</p>
                </div>
              </div>
              <div class="help-step-card">
                <div class="help-step-num">4</div>
                <div>
                  <h3 class="font-serif-tc font-bold text-sm text-[var(--text-primary)] mb-1">版面切換、匯出與 AI 深析</h3>
                  <p class="text-xs leading-relaxed text-[var(--text-secondary)] m-0">頂部可切換「雙欄對照／全寬星盤／深度報告」，並支援下載 PNG 長圖、高對比宣紙 PDF 及免金鑰複製 AI 解盤指令。</p>
                </div>
              </div>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--border-card)]">
              <p class="text-xs text-[var(--text-secondary)] m-0">想再看一次畫面重點提示？可隨時重啟 3 步聚光燈導覽。</p>
              <button type="button" id="btn-restart-onboarding" class="btn-primary rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer" aria-label="重新啟動 3 步新手導覽">
                重新啟動 3 步新手導覽
              </button>
            </div>
          </section>

          <!-- Panel 2: Symbol Glossary -->
          <section id="help-panel-symbols" role="tabpanel" aria-labelledby="help-tab-symbols" class="help-tabpanel hidden">
            <div class="space-y-4">
              <div>
                <h3 class="font-serif-tc font-bold text-sm text-[var(--accent-primary-strong)] mb-2">四化能量徽章（祿／權／科／忌）與五層運限邊框</h3>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div class="help-glossary-row">
                    <span class="mutagen-pill scope-origin type-祿">祿</span>
                    <div class="text-xs text-[var(--text-secondary)]"><strong class="text-[var(--text-primary)]">化祿：</strong>資源流入、好機會、順風與人緣打開之處。</div>
                  </div>
                  <div class="help-glossary-row">
                    <span class="mutagen-pill scope-origin type-權">權</span>
                    <div class="text-xs text-[var(--text-secondary)]"><strong class="text-[var(--text-primary)]">化權：</strong>主導話語權、責任承擔與積極推進動能。</div>
                  </div>
                  <div class="help-glossary-row">
                    <span class="mutagen-pill scope-origin type-科">科</span>
                    <div class="text-xs text-[var(--text-secondary)]"><strong class="text-[var(--text-primary)]">化科：</strong>專業聲譽、方法論沉澱與貴人解圍。</div>
                  </div>
                  <div class="help-glossary-row">
                    <span class="mutagen-pill scope-origin type-忌">忌</span>
                    <div class="text-xs text-[var(--text-secondary)]"><strong class="text-[var(--text-primary)]">化忌：</strong>高關注課題與能量收斂區，宜設立防呆緩衝。</div>
                  </div>
                </div>
                <div class="flex flex-wrap items-center gap-2 mt-2.5 text-[0.72rem] text-[var(--text-secondary)]">
                  <span class="inline-flex items-center gap-1"><span class="mutagen-pill scope-origin type-祿">祿</span>實心＝本命</span>
                  <span class="inline-flex items-center gap-1"><span class="mutagen-pill scope-decadal type-權">大權</span>實線＝大限</span>
                  <span class="inline-flex items-center gap-1"><span class="mutagen-pill scope-yearly type-科">流科</span>虛線＝流年</span>
                  <span class="inline-flex items-center gap-1"><span class="mutagen-pill scope-monthly type-祿">月祿</span>點線＝流月</span>
                  <span class="inline-flex items-center gap-1"><span class="mutagen-pill scope-daily type-忌">日忌</span>細框＝流日</span>
                </div>
              </div>

              <div>
                <h3 class="font-serif-tc font-bold text-sm text-[var(--accent-primary-strong)] mb-2">宮位標記、自化／向心箭頭與亮度圓點</h3>
                <div class="space-y-2">
                  <div class="help-glossary-row">
                    <span class="self-mutagen-chip is-outward">↑自祿/權/科/忌</span>
                    <div class="text-xs text-[var(--text-secondary)]"><strong class="text-[var(--text-primary)]">離心自化（↑）：</strong>宮干飛化回到本宮星曜，代表該領域能量容易外放、變動較快或自行消耗。</div>
                  </div>
                  <div class="help-glossary-row">
                    <span class="self-mutagen-chip is-inward">↓向祿/權/科/忌</span>
                    <div class="text-xs text-[var(--text-secondary)]"><strong class="text-[var(--text-primary)]">向心自化（↓）：</strong>標示於<strong>發射宮</strong>，表示本宮宮干化祿／權／科／忌射入對宮；懸停或點擊可於星盤繪製指向對宮之虛線箭頭。</div>
                  </div>
                  <div class="help-glossary-row">
                    <span class="inline-flex gap-1"><span class="seal-badge">因</span><span class="seal-badge">身</span></span>
                    <div class="text-xs text-[var(--text-secondary)]"><strong class="text-[var(--text-primary)]">來因宮（因）與身宮（身）：</strong>「因」為生年天干所在宮位，代表人生核心課題起點；「身」為後天行動重心。</div>
                  </div>
                  <div class="help-glossary-row">
                    <span class="empty-palace-label"><span class="seal-badge !text-[0.58rem]">借</span>借星</span>
                    <div class="text-xs text-[var(--text-secondary)]"><strong class="text-[var(--text-primary)]">空宮借星（借）：</strong>本宮無正曜主星時借入對宮主星參考（約 70–84% 權重），代表環境適應力與可塑性高。</div>
                  </div>
                  <div class="help-glossary-row">
                    <span class="inline-flex items-center gap-2 text-[0.7rem] text-[var(--text-secondary)]">
                      <span class="inline-flex items-center gap-1"><span class="brightness-dot tier-high"></span>廟旺</span>
                      <span class="inline-flex items-center gap-1"><span class="brightness-dot tier-mid"></span>得利平</span>
                      <span class="inline-flex items-center gap-1"><span class="brightness-dot tier-low"></span>不陷</span>
                    </span>
                    <div class="text-xs text-[var(--text-secondary)]"><strong class="text-[var(--text-primary)]">星曜亮度指示點：</strong>實心亮點表示能量順暢發揮；半實表示平穩可調；空心表示宜搭配策略轉化。</div>
                  </div>
                </div>
              </div>

              <div>
                <h3 class="font-serif-tc font-bold text-sm text-[var(--accent-primary-strong)] mb-2">「美學閱讀」vs.「專業全盤」差異</h3>
                <div class="data-table-wrap">
                  <table class="data-table !min-w-0">
                    <thead>
                      <tr><th>模式</th><th>呈現內容</th><th>適合情境</th></tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td class="font-semibold whitespace-nowrap">美學閱讀（預設）</td>
                        <td>主星、亮度點、四化徽章、大限區間與清晰留白（不需捲動即可看全圖例）。</td>
                        <td>初學閱讀、日常查看運勢與視覺重點導讀。</td>
                      </tr>
                      <tr>
                        <td class="font-semibold whitespace-nowrap">專業全盤</td>
                        <td>額外展開六吉六煞、雜曜、流年／大限流曜、長生／博士／歲前／將前神煞、小限與自化箭頭。</td>
                        <td>進階研究者核對輔煞沖照與四化飛星細節。</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </section>

          <!-- Panel 3: FAQ & Advanced Features -->
          <section id="help-panel-faq" role="tabpanel" aria-labelledby="help-tab-faq" class="help-tabpanel hidden">
            <div class="space-y-2.5">
              <details class="clean-details help-faq-item" open>
                <summary class="help-faq-summary">
                  <span>為什麼晚子時（23:00–23:59）農曆會多一天？</span>
                  <span class="chev">${SVG_ICON_CHEVRON}</span>
                </summary>
                <div class="help-faq-content">
                  傳統曆法與 <code>iztro</code> 預設採用「夜子換日」規則：每天 23:00 起進入下一個日柱與農曆日期，但仍區分「早子時（00:00–00:59，當日干支）」與「晚子時（23:00–23:59，隔日干支）」。因此選擇晚子時時，生辰抽屜的農曆預覽會自動加一天並標記「晚子時自動換日」。
                </div>
              </details>

              <details class="clean-details help-faq-item">
                <summary class="help-faq-summary">
                  <span>什麼時候要開「真太陽時校正」？開啟後以哪個時間為準？</span>
                  <span class="chev">${SVG_ICON_CHEVRON}</span>
                </summary>
                <div class="help-faq-content">
                  當出生時間靠近奇數整點交界（如 00:50–01:10、12:50–13:10、22:50–23:10），或出生地經度明顯偏離時區中央經線（如台灣西部、港澳、新加坡、東京等）時，建議開啟真太陽時校正。開啟後上方「出生時辰」下拉選單會自動鎖定，排盤<strong>一律以真太陽時自動換算後的日期與時辰為準</strong>（包含跨日換時）。
                </div>
              </details>

              <details class="clean-details help-faq-item">
                <summary class="help-faq-summary">
                  <span>三合主流派／中州派／北派參考有哪些差異？</span>
                  <span class="chev">${SVG_ICON_CHEVRON}</span>
                </summary>
                <div class="help-faq-content">
                  <ul class="m-0 pl-4 space-y-1 list-disc">
                    <li><strong>三合主流派（全書標準）</strong>：最通行之基礎體系，庚干「陽武陰同」、壬干「梁紫左武」。</li>
                    <li><strong>中州派（王亭之體系）</strong>：啟用歲破規則，並調整庚干「陽武同陰」、壬干「梁紫府武」四化。</li>
                    <li><strong>北派／欽天四化參考</strong>：庚干採「陽武同陰」，並於美學模式也直接顯示「來因」與「↑自化／↓向心」標記。</li>
                  </ul>
                </div>
              </details>

              <details class="clean-details help-faq-item">
                <summary class="help-faq-summary">
                  <span>隱私保護與 AI 交叉解盤（免金鑰／BYOK）怎麼用？</span>
                  <span class="chev">${SVG_ICON_CHEVRON}</span>
                </summary>
                <div class="help-faq-content">
                  所有命例與偏好僅儲存在您的瀏覽器本機 <code>localStorage</code>，絕不上傳第三方伺服器；「複製盤面分享連結」會自動移除稱呼姓名做到去識別化。AI 解盤有兩種方式：<strong>（1）免金鑰模式</strong>：直接點擊「複製 AI JSON」或「複製完整 Prompt」，貼到常用 AI 對話工具即可；<strong>（2）BYOK 直連模式</strong>：自填 Gemini API Key 或本機 Ollama 端點（金鑰預設僅存當次分頁 <code>sessionStorage</code>，關閉分頁即清除）。
                </div>
              </details>
            </div>
          </section>
        </div>
      </div>
    </div>
  `;
}

function buildOnboardingMarkup() {
  return `
    <div id="onboarding-overlay" class="onboarding-overlay no-print" hidden aria-hidden="true">
      <div id="onboarding-spotlight" class="onboarding-spotlight"></div>
      <div id="onboarding-popover" class="onboarding-popover" role="dialog" aria-modal="false" aria-labelledby="onboarding-title">
        <div class="flex items-center justify-between gap-2 mb-1.5">
          <span id="onboarding-step-badge" class="text-[0.68rem] font-bold tracking-wider text-[var(--accent-primary-strong)]">導覽 1 / 3</span>
          <button type="button" id="onboarding-btn-skip" class="text-[0.72rem] text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline cursor-pointer bg-transparent border-0 p-0" aria-label="跳過新手導覽">跳過</button>
        </div>
        <h3 id="onboarding-title" class="font-serif-tc font-bold text-base text-[var(--text-primary)] mb-1"></h3>
        <p id="onboarding-body" class="text-xs leading-relaxed text-[var(--text-secondary)] mb-3.5"></p>
        <div class="flex items-center justify-between gap-2">
          <button type="button" id="onboarding-btn-prev" class="btn-ghost rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer" aria-label="返回上一步導覽">上一步</button>
          <button type="button" id="onboarding-btn-next" class="btn-primary rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer" aria-label="前往下一步導覽">下一步</button>
        </div>
      </div>
    </div>
  `;
}

export class GuideUI {
  constructor() {
    this.helpOpen = false;
    this.onboardingActive = false;
    this.onboardingIndex = 0;
    this.lastFocusedBeforeHelp = null;
    this.tooltipEl = null;
    this._mountDOM();
    this._bindEvents();
  }

  _mountDOM() {
    if (!document.getElementById('help-modal-backdrop')) {
      document.body.insertAdjacentHTML('beforeend', buildHelpModalMarkup());
    }
    if (!document.getElementById('onboarding-overlay')) {
      document.body.insertAdjacentHTML('beforeend', buildOnboardingMarkup());
    }
    if (!document.getElementById('astro-tooltip')) {
      const tip = document.createElement('div');
      tip.id = 'astro-tooltip';
      tip.className = 'astro-tooltip no-print';
      tip.setAttribute('role', 'tooltip');
      tip.setAttribute('aria-hidden', 'true');
      document.body.appendChild(tip);
      this.tooltipEl = tip;
    } else {
      this.tooltipEl = document.getElementById('astro-tooltip');
    }
  }

  _bindEvents() {
    // Help Modal Open / Close
    document.getElementById('btn-open-help')?.addEventListener('click', () => this.openHelp('start'));
    document.getElementById('btn-close-help')?.addEventListener('click', () => this.closeHelp());
    document.getElementById('help-modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'help-modal-backdrop') this.closeHelp();
    });

    // Help Modal Tabs
    document.querySelectorAll('[data-help-tab]').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => this.switchHelpTab(tabBtn.dataset.helpTab));
    });

    // Restart Onboarding button inside Help Modal
    document.getElementById('btn-restart-onboarding')?.addEventListener('click', () => {
      this.closeHelp();
      setTimeout(() => this.startOnboarding(true), 80);
    });

    // Onboarding buttons
    document.getElementById('onboarding-btn-prev')?.addEventListener('click', () => {
      if (this.onboardingIndex > 0) {
        this.onboardingIndex -= 1;
        this._renderOnboardingStep();
      }
    });
    document.getElementById('onboarding-btn-next')?.addEventListener('click', () => {
      if (this.onboardingIndex < ONBOARDING_STEPS.length - 1) {
        this.onboardingIndex += 1;
        this._renderOnboardingStep();
      } else {
        this.finishOnboarding();
      }
    });
    document.getElementById('onboarding-btn-skip')?.addEventListener('click', () => this.finishOnboarding());

    // If user clicks Step 1's real target (#btn-toggle-drawer), dismiss onboarding smoothly
    document.getElementById('btn-toggle-drawer')?.addEventListener('click', () => {
      if (this.onboardingActive && this.onboardingIndex === 0) {
        this.finishOnboarding();
      }
    });

    // Keyboard Escape handler
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (this.helpOpen) {
        this.closeHelp();
      } else if (this.onboardingActive) {
        this.finishOnboarding();
      }
      this.hideTooltip();
    });

    // Keep onboarding spotlight anchored on resize/scroll
    const reposition = () => {
      if (this.onboardingActive) this._positionOnboarding();
      this.hideTooltip();
    };
    window.addEventListener('resize', reposition, { passive: true });
    window.addEventListener('scroll', reposition, { passive: true });

    // Delegated contextual tooltip for all [data-astro-tip] elements (hover + keyboard focus)
    document.addEventListener('pointerover', (e) => {
      const target = e.target && e.target.closest ? e.target.closest('[data-astro-tip]') : null;
      if (target) this.showTooltip(target);
    });
    document.addEventListener('pointerout', (e) => {
      const from = e.target && e.target.closest ? e.target.closest('[data-astro-tip]') : null;
      if (from) this.hideTooltip();
    });
    document.addEventListener('focusin', (e) => {
      const target = e.target && e.target.closest ? e.target.closest('[data-astro-tip]') : null;
      if (target) this.showTooltip(target);
    });
    document.addEventListener('focusout', (e) => {
      const from = e.target && e.target.closest ? e.target.closest('[data-astro-tip]') : null;
      if (from) this.hideTooltip();
    });
  }

  openHelp(initialTab = 'start') {
    const backdrop = document.getElementById('help-modal-backdrop');
    if (!backdrop) return;
    this.hideTooltip();
    if (this.onboardingActive) this.finishOnboarding();
    this.lastFocusedBeforeHelp = document.activeElement;
    this.switchHelpTab(initialTab);
    backdrop.hidden = false;
    backdrop.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => backdrop.classList.add('is-open'));
    this.helpOpen = true;
    document.getElementById('btn-close-help')?.focus();
  }

  closeHelp() {
    const backdrop = document.getElementById('help-modal-backdrop');
    if (!backdrop) return;
    backdrop.classList.remove('is-open');
    backdrop.setAttribute('aria-hidden', 'true');
    this.helpOpen = false;
    setTimeout(() => {
      if (!this.helpOpen) backdrop.hidden = true;
    }, 180);
    if (this.lastFocusedBeforeHelp && typeof this.lastFocusedBeforeHelp.focus === 'function') {
      this.lastFocusedBeforeHelp.focus();
    }
  }

  switchHelpTab(tabName = 'start') {
    const valid = ['start', 'symbols', 'faq'].includes(tabName) ? tabName : 'start';
    document.querySelectorAll('[data-help-tab]').forEach((btn) => {
      const isActive = btn.dataset.helpTab === valid;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });
    ['start', 'symbols', 'faq'].forEach((name) => {
      const panel = document.getElementById(`help-panel-${name}`);
      if (panel) panel.classList.toggle('hidden', name !== valid);
    });
  }

  hasCompletedOnboarding() {
    try {
      return localStorage.getItem(ONBOARDING_STORAGE_KEY) === '1';
    } catch {
      return true;
    }
  }

  maybeStartOnboarding() {
    if (!this.hasCompletedOnboarding()) {
      // Slight delay so initial chart layout & SVG settle cleanly
      setTimeout(() => this.startOnboarding(false), 420);
    }
  }

  startOnboarding(forceRestart = false) {
    if (!forceRestart && this.hasCompletedOnboarding()) return;
    const overlay = document.getElementById('onboarding-overlay');
    if (!overlay) return;
    this.onboardingActive = true;
    this.onboardingIndex = 0;
    overlay.hidden = false;
    overlay.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => {
      overlay.classList.add('is-open');
      this._renderOnboardingStep();
    });
  }

  finishOnboarding() {
    const overlay = document.getElementById('onboarding-overlay');
    this.onboardingActive = false;
    try {
      localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
    } catch {
      // ignore storage failure
    }
    if (overlay) {
      overlay.classList.remove('is-open');
      overlay.setAttribute('aria-hidden', 'true');
      setTimeout(() => {
        if (!this.onboardingActive) overlay.hidden = true;
      }, 180);
    }
  }

  _renderOnboardingStep() {
    const stepDef = ONBOARDING_STEPS[this.onboardingIndex];
    if (!stepDef) return;
    const target = stepDef.getTarget();
    if (target && typeof target.scrollIntoView === 'function') {
      const rect = target.getBoundingClientRect();
      if (rect.top < 72 || rect.bottom > window.innerHeight - 24) {
        target.scrollIntoView({ behavior: 'auto', block: 'center' });
      }
    }

    document.getElementById('onboarding-step-badge').textContent = `導覽 ${stepDef.step} / ${ONBOARDING_STEPS.length}`;
    document.getElementById('onboarding-title').textContent = stepDef.title;
    document.getElementById('onboarding-body').textContent = stepDef.body;

    const prevBtn = document.getElementById('onboarding-btn-prev');
    const nextBtn = document.getElementById('onboarding-btn-next');
    if (prevBtn) {
      prevBtn.disabled = this.onboardingIndex === 0;
      prevBtn.classList.toggle('opacity-40', this.onboardingIndex === 0);
      prevBtn.classList.toggle('pointer-events-none', this.onboardingIndex === 0);
    }
    if (nextBtn) {
      const isLast = this.onboardingIndex === ONBOARDING_STEPS.length - 1;
      nextBtn.textContent = isLast ? '完成導覽' : '下一步';
      nextBtn.setAttribute('aria-label', isLast ? '完成新手導覽' : '前往下一步導覽');
    }

    requestAnimationFrame(() => this._positionOnboarding());
  }

  _positionOnboarding() {
    const stepDef = ONBOARDING_STEPS[this.onboardingIndex];
    const spot = document.getElementById('onboarding-spotlight');
    const pop = document.getElementById('onboarding-popover');
    if (!stepDef || !spot || !pop) return;

    const target = stepDef.getTarget();
    if (!target) {
      spot.style.opacity = '0';
      pop.style.left = '50%';
      pop.style.top = '50%';
      pop.style.transform = 'translate(-50%, -50%)';
      return;
    }

    const pad = 6;
    const rect = target.getBoundingClientRect();
    const sTop = Math.max(4, rect.top - pad);
    const sLeft = Math.max(4, rect.left - pad);
    const sWidth = Math.min(window.innerWidth - 8, rect.width + pad * 2);
    const sHeight = Math.min(window.innerHeight - 8, rect.height + pad * 2);

    spot.style.opacity = '1';
    spot.style.top = `${sTop}px`;
    spot.style.left = `${sLeft}px`;
    spot.style.width = `${sWidth}px`;
    spot.style.height = `${sHeight}px`;

    // Position popover cleanly without overflowing viewport
    const popWidth = Math.min(320, window.innerWidth - 24);
    pop.style.width = `${popWidth}px`;
    pop.style.transform = 'none';
    const popRect = pop.getBoundingClientRect();
    const gap = 12;

    let left = sLeft + sWidth / 2 - popWidth / 2;
    left = Math.max(12, Math.min(window.innerWidth - popWidth - 12, left));

    let top = sTop + sHeight + gap;
    if (top + popRect.height > window.innerHeight - 12) {
      top = Math.max(12, sTop - popRect.height - gap);
    }
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
  }

  showTooltip(anchorEl) {
    if (!this.tooltipEl || !anchorEl) return;
    const text = anchorEl.getAttribute('data-astro-tip');
    if (!text) return;
    this.tooltipEl.textContent = text;
    this.tooltipEl.classList.add('is-visible');
    this.tooltipEl.setAttribute('aria-hidden', 'false');

    const aRect = anchorEl.getBoundingClientRect();
    const tRect = this.tooltipEl.getBoundingClientRect();
    let left = aRect.left + aRect.width / 2 - tRect.width / 2;
    left = Math.max(10, Math.min(window.innerWidth - tRect.width - 10, left));

    let top = aRect.top - tRect.height - 8;
    if (top < 10) {
      top = Math.min(window.innerHeight - tRect.height - 10, aRect.bottom + 8);
    }
    this.tooltipEl.style.left = `${left}px`;
    this.tooltipEl.style.top = `${top}px`;
  }

  hideTooltip() {
    if (!this.tooltipEl) return;
    this.tooltipEl.classList.remove('is-visible');
    this.tooltipEl.setAttribute('aria-hidden', 'true');
  }
}
