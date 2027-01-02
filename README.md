# 星曜策（MODERN ASTROLABE）｜現代紫微斗數星象儀與深度策略報告

[![Version](https://img.shields.io/badge/version-2.0.0-D4AF37)](https://github.com/kevingitlab-dev/ziwei)
[![Vite](https://img.shields.io/badge/Vite-5.4-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Vitest](https://img.shields.io/badge/Vitest-2.1-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)
[![PWA](https://img.shields.io/badge/PWA-Offline_Ready-5A0FC8)](https://kevingitlab-dev.github.io/ziwei/)
[![License: MIT](https://img.shields.io/badge/License-MIT-2B4C7E)](./LICENSE)

> 結合 `iztro` 繁體中文精準安星核心與現代生涯策略顧問視角的純前端紫微斗數網頁應用——兼具精品星象儀互動體驗、白話四層轉譯深度報告、行動裝置 RWD 與嚴格本機隱私保護。

- **線上立即體驗**：[https://kevingitlab-dev.github.io/ziwei/](https://kevingitlab-dev.github.io/ziwei/)
- **GitHub 原始碼儲存庫**：[https://github.com/kevingitlab-dev/ziwei](https://github.com/kevingitlab-dev/ziwei)

---

## 核心功能亮點

### 一、專業命理排盤與流派支援

- **`iztro` 繁體中文核心（`zh-TW`）**：底層完整採用 [`iztro@2.7.1`](https://github.com/SylarLong/iztro) 進行國農曆雙向換算、農曆大小月與閏月檢核、十二宮干支與主輔雜曜安星，不手寫易出錯的曆法公式。
- **多流派與自訂十干四化表**：內建「三合主流派（全書標準）」、「中州派（王亭之體系）」、「北派／欽天四化參考」，並支援**自訂十干四化編輯彈窗**（可逐干微調甲～癸之祿、權、科、忌星曜並存於瀏覽器本機，自動阻擋同干重複星曜）。
- **精細曆法與分界規則**：
  - 完整 **13 時辰**選單，明確區分**早子時（`00:00–00:59` 當日干支）**與**晚子時（`23:00–23:59` 夜子自動換日預覽）**。
  - 農曆專屬年／月（自動識別該年閏月）／日（依大小月動態限制 29 或 30 日）三段式選擇器。
  - 進階設定開放**閏月分界修正**（前半月隨本月／後半月隨下月 `fixLeap`）、**年柱與四化分界**（`normal` 正月初一／`exact` 立春交節）、**流年運限分界**與**歲數計算方式**（`normal` 虛歲／`birthday` 實歲）。
- **真太陽時校正＋歷史夏令時（DST）＋海外經度**：
  - 依據出生地經度差與天文均時差（Equation of Time）自動換算真太陽時與跨日換時辰。
  - 內建台灣各縣市與亞洲主要城市經度預設，亦支援**自訂經度（`-180°`～`+180°`）與 UTC 時區（`-12`～`+14`）**。
  - 支援**夏令時間／日光節約時間（`-60` 分鐘）**校正，並於輸入台灣（1945–1961、1974–1975、1979）或中國大陸（1986–1991）夏季出生日期時自動顯示溫和提示。
- **雙層盤面資訊密度與北派標記**：支援「**美學閱讀**（主星、七級亮度點、多層四化膠囊、空宮借星）」與「**專業全盤**（展開六吉六煞、雜曜、流曜、長生／博士／歲前／將前十二神、**來因宮**、**`↑` 離心自化**與發射宮 **`↓` 向心自化**）」一鍵切換，搭配運限聚焦降噪與白話符號 Tooltip。
- **「三方四正」與「飛宮四化」雙互動 SVG 連線**：
  - **三方四正模式**：點擊或懸停任一宮位，於中宮內側繪製發光貝茲曲線連接本宮、對宮與三合宮；懸停向心自化徽章時動態繪製射入對宮之虛線箭頭。
  - **飛宮四化模式**：點擊任一宮位即時由該宮宮干射出祿、權、科、忌四色語意箭頭（同宮多自化自動合併為 `自祿・自忌` 防重疊標籤），於化忌對宮標示「**忌沖**」，並於中宮列出四化飛入摘要。
- **定盤效率工具與四層運限時間軸**：
  - 工具列提供「**◀ 上一時辰／下一時辰 ▶**」快速定盤切換（自動處理早晚子時跨日）。
  - 時間軸支援**十年大限 × 流年 × 農曆流月 × 流日**四層疊盤聯動（支援左右箭頭、滑鼠滾輪橫向捲動、按住拖曳與網格展開模式）；選擇流日自動單向反推並同步對應大限、流年與農曆流月，並提供「**定位今日**」一鍵鎖定當下運勢。

### 二、現代顧問式深度報告與 AI 協作

- **四層轉譯結構與五大雜誌章節**：以溫和、重策略的現代顧問語氣取代宿命論與艱深古文，每張分析卡皆具備「**白話結論標題 → 現代生活場景翻譯 → 具體行動建議（依事業／財務／感情／健康宮位語境拆分） → 可展開之專業命理依據**」。報告涵蓋：
  1. **命格核心畫像**：一句話底色定位、天賦標籤、五維度特質雷達圖（含加權算法透明說明）。
  2. **四大生活維度深析**：職涯發展賽道、財富金流節奏、人際與親密關係、身心節律與壓力盲點。
  3. **大限 × 流年運勢導航**：年度機會窗口、風險防線、多層四化交會提示，以及選取流月／流日時動態展開的**【流月戰術卡】**與**【流日快報卡】**。
  4. **年度行動檢核清單**：自動去重之「最值得推進的 3 件事」與「最該避開的 3 個慣性陷阱」（支援進度勾選與紙本手寫列印框）。
  5. **專業盤面附錄**：本命與各層流運四化飛星路徑表、十二宮星曜亮度總表、空宮借星一覽。
- **「白話翻譯」模式**：開啟後將盤面疊宮標籤（如 `大官`、`流僕`）即時轉譯為生活化描述（如 `十年事業`、`今年人脈`），並於雷達圖標註非宿命論解讀提醒。
- **5 組問題導向情境膠囊**：報告頂部提供「今年適合轉職嗎？」「財運與破口在哪？」「感情與伴侶動向」「人際與貴人運」「身心健康節律」快速入口，點擊即同步聚焦對應核心宮位、捲動至相關段落並提供專屬 AI 提問詞複製。
- **互動式量化圖表（`Chart.js`）**：內建五維度特質雷達圖、`0–100` 年度六大領域能量橫向長條圖，以及支援**雙向點擊切換流月**的十二農曆流月節律曲線。
- **免金鑰一鍵複製 AI Prompt ＋ BYOK 深度交叉解盤**：
  - **免金鑰協作**：頂部與報告區皆可一鍵「**複製給 AI 深度解盤**」，將顧問級 System Prompt 與完整結構化盤面 JSON（含當前所選大限／流年／流月／流日四化）複製貼入 ChatGPT、Gemini 或 Claude。
  - **BYOK 直連解盤**：支援於瀏覽器端填入 Google Gemini API Key，或連接 OpenAI 相容端點／本機 Ollama（內建連線測試與 `OLLAMA_ORIGINS` CORS 設定指引）。

### 三、視覺設計、行動體驗與匯出

- **雙主題美學系統**：預設深色「**星夜鎏金**」（深空底 `#0B0F19` 搭配香檳金 `#D4AF37`）與淺色「**宣紙墨韻**」（宣紙底 `#F7F4EE` 搭配黛青 `#2B4C7E`），搭配 `Noto Serif TC`／`Noto Sans TC` 字體與 `prefers-reduced-motion` 無障礙減敏支援。
- **桌面三視圖與手機雙視圖 RWD**：
  - 桌面版支援「**雙欄對照**」、「**全寬星盤**」、「**深度報告**」三種版面切換。
  - 手機版（`< 768px`）提供「**宮位卡片流**（含分類篩選與 `N / 12` 進度跳轉）」與「**縮放星盤**（動態同步縮放容器高度消除底部空白）」雙視圖，表單輸入框固定 `16px` 防止 iOS Safari 自動放大，核心觸控熱區皆 `≥ 40px`，抽屜支援 `100dvh` 與 `safe-area-inset-bottom`。
- **三層式新手引導**：包含首次進站 3 步聚光燈導覽（Onboarding）、頂部 3 分頁「使用說明與盤面符號速查」Modal，以及盤面徽章情境式 Tooltip。
- **多元匯出與本機備份**：
  - **PNG 摘要長圖**：透過按需載入的 `html2canvas` 產出高解析度可分享命盤摘要海報。
  - **高對比宣紙 PDF 列印**：專屬 `@media print` 樣式與 `beforeprint`／`afterprint` 圖表深色字體同步，自動隱藏純網頁按鈕、重置十二宮不透明度並避免跨頁斷裂。
  - **命例庫管理與 JSON 備份**：支援多組本機命例儲存、5 秒復原（Undo）防誤刪，以及 `.json` 檔案匯出／匯入遷移。
- **PWA 離線排盤**：內建 `manifest.json` 與 Service Worker（`sw.js`），支援安裝至桌面／主畫面與離線排盤。

---

## 隱私與資安架構

| 防護面向 | 實作機制 | 對使用者的保障 |
| :--- | :--- | :--- |
| **零後端資料留存** | 純靜態前端架構，命例、自訂四化表與介面偏好僅存於使用者瀏覽器 `localStorage` | 生辰與命盤資料不會上傳至任何網站後端伺服器或資料庫 |
| **URL `#hash` 去識別化分享** | `encodeShareParams()` 自動剔除個人稱呼／姓名，並將生辰與檢視狀態（`yr`/`mo`/`dy`/`p`）編碼於 URL Fragment（`#...`），向下相容舊版 `?query` | URL `#hash` 不會隨 HTTP 請求傳送至伺服器存取日誌（Access Logs）或寫入 `Referer` 標頭 |
| **BYOK 金鑰預設 `sessionStorage`** | API Key 預設僅暫存於當次分頁 `sessionStorage`（關閉分頁即銷毀）；僅在使用者明確勾選並閱讀風險提醒後才寫入 `localStorage` | 降低公用電腦或跨工作階段遺留明文 API Key 的風險 |
| **嚴格 CSP 與 DOM 安全** | 移除執行期 Tailwind Play CDN 與 `style-src 'unsafe-inline'`（僅針對 `html2canvas` 單一靜態偽元素樣式白名單標註 `sha256` 雜湊）；使用者輸入與 AI 回覆渲染皆經 `escapeHtml`／`textContent` 過濾 | 大幅收斂第三方腳本與 XSS 注入攻擊面，明確限制 `connect-src` 可連線之 AI API 來源 |

---

## 技術棧與專案結構

### 技術棧與建置分塊（Code Splitting）

- **排盤與圖表匯出核心**：`iztro@2.7.1`、`chart.js@4.4.4`、`html2canvas@1.4.1`
- **建置與樣式工具**：`Vite 5.4`、`Tailwind CSS 3.4`、`PostCSS`、`Autoprefixer`（純原生 ES Modules 架構，零前端框架執行期負擔）
- **測試框架**：`Vitest 2.1`（黃金命例回歸測試）
- **按需載入與 `manualChunks` 拆分策略**（定義於 `vite.config.js` 與 `js/app.js`、`js/report-engine.js`）：
  - 首屏核心包（`index`）：僅載入介面骨架、互動星盤與輕量白話宮職映射（`plain-roles.js`），確保首屏快速互動。
  - `vendor-iztro`：獨立拆分 `iztro` 排盤核心套件以利瀏覽器長效快取。
  - `knowledge-base` 與 `report-engine`：於首屏星盤繪製後透過動態 `import()` 非同步載入星曜語料庫與深度報告引擎。
  - `vendor-chartjs`：僅在報告渲染 Canvas 圖表時動態 `import('chart.js/auto')`。
  - `vendor-html2canvas`：僅在使用者點擊「下載 PNG」按鈕時才動態 `import('html2canvas')`，平時零下載成本。

### 專案目錄結構

```text
ziwei/
├── .github/
│   └── workflows/
│       └── deploy.yml          # GitHub Actions：自動執行 npm ci → npm test → npm run build 並部署 Pages
├── css/
│   ├── tailwind.css            # Tailwind CSS @tailwind base / components / utilities 入口
│   └── theme.css               # 星夜鎏金／宣紙墨韻雙主題變數、4×4 星盤網格、RWD 與 @media print 列印樣式
├── js/
│   ├── app.js                  # 應用程式狀態協調器、表單與抽屜互動、動態模組載入與 Service Worker 註冊
│   ├── astro-engine.js         # iztro (zh-TW) 封裝、國農曆換算、真太陽時＋夏令時、流派／自訂四化、飛宮與 #hash 編解碼
│   ├── chart-ui.js             # 4×4 互動星盤、三方四正／飛宮四化 SVG 引擎、中宮摘要、四層運限時間軸與手機卡片流
│   ├── guide-ui.js             # 3 分頁使用說明與符號速查 Modal、首次 3 步聚光燈導覽、情境式白話 Tooltip
│   ├── knowledge-base.js       # 14 主星、雙星組合、宮位語境行動建議、六吉六煞、四化落十二宮與流日白話語料庫
│   ├── plain-roles.js          # 輕量級白話宮職標籤映射表（供首屏星盤即時切換）
│   └── report-engine.js        # 五章節四層轉譯報告生成器、Chart.js 圖表、流月／流日戰術卡、BYOK AI 與 PNG/PDF 匯出
├── public/
│   ├── icons/
│   │   └── icon.svg            # 應用程式與 PWA 向量圖示
│   ├── manifest.json           # PWA Web App Manifest
│   └── sw.js                   # PWA Service Worker（同源靜態資源快取與離線導覽支援）
├── tests/
│   └── astro-engine.test.js    # Vitest 黃金命例回歸測試（曆法互轉、早晚子時、閏月、DST、立春分界、流派自化、#hash）
├── index.html                  # 單頁應用入口（含嚴格 CSP、SEO / Open Graph 標籤、抽屜表單與自訂四化彈窗）
├── server.mjs                  # 本機零依賴 Node 靜態預覽伺服器（自動優先服務 dist/ 並相容 /ziwei/ 路徑前綴）
├── vite.config.js              # Vite 建置、VITE_BASE_URL 與 manualChunks 分塊設定
├── tailwind.config.js          # Tailwind CSS 掃描路徑設定
├── postcss.config.js           # PostCSS 設定
├── package.json                # 專案相依套件與 NPM 指令腳本
└── LICENSE                     # MIT 授權條款
```

---

## 本機開發與測試指令

環境需求：**Node.js 20+**（建議 Node.js 22 LTS）與 `npm`。

```bash
# 1. 安裝相依套件
npm install

# 2. 啟動本機開發伺服器（支援 HMR 熱更新）
npm run dev

# 3. 執行 Vitest 黃金命例單元與回歸測試
npm test

# 4. 建置正式環境靜態檔案至 dist/（預設 base 為 /ziwei/）
npm run build

# 5. 於本機預覽 dist/ 正式建置成果
npm run preview
```

### 自訂部署子路徑（`VITE_BASE_URL`）

`vite.config.js` 預設將資源基底路徑設為 `/ziwei/`（對應 `https://<username>.github.io/ziwei/`）。若您欲部署至網域根目錄（`/`）或其他子路徑，可於建置時指定 `VITE_BASE_URL` 環境變數：

```bash
# Linux / macOS
VITE_BASE_URL=/ npm run build

# Windows PowerShell
$env:VITE_BASE_URL="/"; npm run build
```

建置完成後亦可使用內建的輕量靜態伺服器預覽：`node server.mjs --open`（預設監聽 `http://localhost:8765`）。

---

## GitHub Pages 自動部署說明

本專案已內建 [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) 工作流程：

1. 到 GitHub 儲存庫的 **Settings → Pages → Build and deployment**，將 **Source** 設為 **GitHub Actions**。
2. 每當推送提交至 `main` 分支（或於 Actions 頁面手動觸發 `workflow_dispatch`），GitHub Actions 會自動依序執行：
   - `npm ci` 安裝鎖定版本套件
   - `npm test` 執行 Vitest 回歸測試（若測試未通過將自動阻擋部署）
   - `npm run build`（帶入 `VITE_BASE_URL=/ziwei/`）產出最佳化 `dist/`
   - 自動發布至 GitHub Pages（`https://kevingitlab-dev.github.io/ziwei/`）

---

## 免責聲明

本專案（星曜策）提供之紫微斗數排盤、量化視覺圖表、白話策略報告與 AI 延伸解讀內容，旨在協助使用者進行**自我覺察、生涯規劃與決策思考之參考**，不構成任何醫療、心理諮商、法律、投資理財或重大人生決策之專業保證。命盤呈現的是特質傾向與節律視角，實際決策請務必結合現實條件與相關領域專業人士之建議。

---

## 授權條款（License）

本專案採用 [MIT License](./LICENSE) 開源授權。排盤核心依賴開源專案 [`iztro`](https://github.com/SylarLong/iztro)（MIT License）。
