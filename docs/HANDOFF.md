# lead-sheet 接手紀錄

> **狀態：本機已驗收提交，待 GH 發布員單線建倉與 Pages 發布**

## 目標與使用情境

- 產品：**和弦簡譜排版器 Lead Sheet**（9 人陪審團公投榜 `#099`｜音樂音訊與樂器學習）。
- 對標與 80/20 核心：針對 iReal Pro / ChordPro 買斷又另售譜包、跨裝置同步麻煩的痛點，提供純前端零後端、開箱即用的歌詞上方自動對齊和弦、一鍵移調（含 Capo 與級數譜）、自動捲動與乾淨 PDF 列印，並附一鍵 JSON / `.cho` 匯入匯出備份與 PWA 主畫面安裝引導。
- 類別：`(C)` 可泛化工具（不標記 `data-region` 硬地區限定）。

## 預覽編號與交付狀態

- 目前版號：**`v001 · Beta`**（`version.js` 維持 `const RELEASE = 'v001';`，頁首低調顯示 `v001 · Beta · by TaiOne`）。
- 本機路徑：`C:\projects\webApp\lead-sheet`（獨立 Git 儲存庫，分支 `main`）。
- GitHub 預定目的地：`https://github.com/peterkuo/lead-sheet`（公開倉、`main` 根目錄啟用 Pages）、預定正式網址 `https://peterkuo.github.io/lead-sheet/`。
- **尚未建倉／尚未推送／尚未啟用 Pages／尚未投遞 `directory-queue`**：依「新 App 首發 GH 單線解耦」鐵律，本對話不執行 `gh repo create`、不修改 `webApps`，統一交由常駐窗口「**GH 發布員**」單線排隊建倉、推送、啟用 Pages 與投遞公開目錄。

## 施工前查核與適用條件

- 查核日期：2026-12-26（台灣時間）。
- 參考規範：`C:\projects\webApp\AGENTS.md`、`C:\projects\webApp\webapp-kit\AGENTS.md`、`START.md`、`publishing.md`、`languages.md`、`legal.md`、`docs/TASTE.md`。
- 裝置範圍：全裝置 RWD（桌面 `1280×800` 預設雙欄編輯＋譜面、手機 `390×844` 預設譜面並提供快速切換編輯與和弦點插鍵盤列）。
- 硬體權限與效能紅線：零麥克風／鏡頭需求、零外部執行期 CDN、無大型 AI 模型、無 FFmpeg.wasm（無 COOP/COEP 需求）。

## 檔案分工、資料保存、版本與快取機制

- `index.html` / `style.css`：語意化版面、暖紙低彩度色系（`#f5f3ec` / `#fffef9` / `#253028` / `#345747`）、純線條 SVG 圖示、頂部安全區 `--top-gap`、RTL 支援、R098 `popover="manual"` Toast、`@media print` A4/Letter 列印樣式。
- `music.js`：純邏輯樂理與解析引擎（零 DOM 依賴），支援 ChordPro `[C]歌詞`、純小節線、雙行和弦歌詞自動轉 `[和弦]`、等音記號（自動／♯／♭）移調、Capo 彈奏指型換算、Nashville 級數譜（`1–7`）、順階和弦快插清單、CJK 字寬對齊純文字匯出。
- `samples.js`：3 首原創無版權示範曲（*Harbor Light*、*晚風海港*、*Sunday Coffee*）。
- `app.js`：曲庫與狀態管理、`localStorage` 儲存鍵（`lead-sheet:data:v1`、`lead-sheet:lang:v1`，全部讀寫與 `JSON.parse` 皆包 `try/catch` 容錯）、`requestAnimationFrame` delta-time 自動捲動（離開分頁自動暫停）、Undo 復原、兩段式刪除確認、`.cho` 與 JSON 備份還原。
- `locales.js`：保留範本 18 語系基礎鍵（`verify.mjs` / `stability-lint.mjs` 通過且 `ar` RTL 正常），額外以 `uiMessages` 提供完整繁中（`zh-TW`）＋英文（`en`）雙語 UI（Beta 期其他語系平滑回退至英文）。
- `sw.js` / `site.js` / `download.js` / `versions.js` / `offline.html`：瀏覽器開啟自動查版、獨立安裝版手動更新（編輯中／自動捲動中不強制重載）、`offline.html` 固定版本單檔下載、GoatCounter 限定正式站 `/lead-sheet/`。
- `tools/directory-names.json`：已填妥 18 語系在地名稱（繁中「和弦簡譜排版器」、簡中「和弦简谱排版器」、英文「Lead Sheet」）。
- `history/index.json`：`[]`（首版無舊版）。

## 正式站瀏覽統計與意見箱

- GoatCounter 端點：`https://taione.goatcounter.com/count`，限定 `https://peterkuo.github.io/lead-sheet/` 與 `/lead-sheet/index.html`，固定標題與隨機防快取值，絕不夾帶歌詞、曲名或網址參數。
- 「？」說明頁底部保留意見箱連結：`https://peterkuo.github.io/webApps/feedback/?app=lead-sheet&lang=en`（隨介面語系帶 `lang`），`offline.html` 亦保留並通過白名單檢核。

## 共用測試清單與公開目錄狀態

- Local `webApps.html`：完成驗收與本機提交後執行 `node tools/catalog.mjs --add lead-sheet` 與 `--refresh` 登記。
- GitHub 公開 `webApps` 目錄：**待 GH 發布員單線處理**（尚未建倉／未投遞 `directory-queue`）。

## 已測項目與結果、實機待測項目

- **已完成（2026-12-26）**：
  - `node tools/icons.mjs`：已產生 `icons/app-180.png`、`app-192.png`、`app-512.png`。
  - `node tools/prepare-preview.mjs`：建置 `v001` 與 `offline.html` 單檔（與來源完全同步）。
  - `node --check *.js`：全部 JS 零語法錯誤；無重複 HTML `id`、無寫死根路徑。
  - `node --test tools/verify.mjs`：**20 / 20 PASS**（含 18 語系基礎鍵、離線單檔一致性與白名單、SW 預快取、`history.mjs` 隔離、`preview.mjs` 放行、互動控件接線、`music.js` 移調／等音記號／Capo／Nashville／雙行對齊／CJK 純文字匯出單元測試）。
  - `node ../webapp-kit/tools/stability-lint.mjs lead-sheet`：**PASS（0 error, 0 warn）**。
  - 無頭 Chromium（Edge CDP）實機模擬驗證：**PASS**（桌面 `1280×800`＋手機 `390×844`＋`file://` 實開 `offline.html`；0 `console.error`、0 `pageerror`、0 HTTP >= 400、0 水平溢位、0 控件遮擋；核心流程含原調 `E7/G♯` 保留、移調 `+2` 重整持久化、重設、Capo 2、Nashville `1–7`、中文曲《晚風海港》、`zh-TW` / `de` / `ar` RTL、雙行對齊與復原、自動捲動控制列、損毀 `localStorage` 回復、手機版快速插入和弦與「？」說明彈窗全部通過）。
  - 視覺抽查：已檢視桌面雙欄（繁中）與手機譜面（英文）截圖，排版清晰低彩度、和弦精準對齊字詞上方。
- **實機待測（發布後）**：iPhone Safari 加入主畫面與斷網重開、iPad 橫直向雙欄列印 PDF、Android Chrome 安裝與自動捲動手感、行動鍵盤輸入 `[` 和弦與點插鍵盤列體驗。

## 本機預覽、測試與發布指令

```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node ../webapp-kit/tools/stability-lint.mjs lead-sheet
node tools/preview.mjs
```

## 轉正（移除 Beta）前待辦

- 補齊其餘 16 語系完整 `uiMessages` 產品翻譯。
- 通過 5 角色黑盒假人驗貨（Persona QA）。
- 依實際樂手試用回饋打磨列印分頁、自動捲動速度與雙行譜辨識邊界案例。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T17:23:51.950Z
- **GitHub 儲存庫**：https://github.com/peterkuo/lead-sheet（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/lead-sheet/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs lead-sheet --sync --queue` 投遞至 `webApps` 待合批收錄。

- 2026-12-27 (v002): 依 R105/R154 補齊 `[hidden] { display: none !important; }` / `#toast:not(:popover-open):not(.show)` 防護，`stability-lint` 0 錯誤與 `stability-smoke` 8/8 通過。
