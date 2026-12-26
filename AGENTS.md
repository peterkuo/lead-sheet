# lead-sheet 專案規則

此為獨立的 GitHub Pages Web App（和弦簡譜排版器 / Lead Sheet）。先讀共用庫 `../webapp-kit/AGENTS.md` 及其共用章節。無法存取時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。本專案的具體例外優先。用繁體中文溝通。

- 每次施工先依共用開工流程檢查規範更新，再按順序查 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`、`docs/RIGHTS.md` 和 Git 工作區。預設嚴格隔離，不主動讀其他專案。
- 版號用小寫 `v` 加至少三位十進位整數（首版 `v001`，試作期頁首顯示 `v001 · Beta`）。轉正（移除 `Beta`）前須先通過 5 角色黑盒假人驗貨（Persona QA）並補齊全 18 語系 UI 翻譯。
- App 交付內容修改後先核對 `origin/main`，第一次預覽前執行 `node tools/prepare-preview.mjs` 準備版號與 `offline.html`，再跑 `node --test tools/verify.mjs` 與 `../webapp-kit/tools/stability-lint.mjs lead-sheet`，並用 `node tools/preview.mjs` 預覽。
- 新 App 首發採 GH 單線解耦：完成驗收、乾淨本機 `git commit`、更新交接與 `tools/directory-names.json`、登記 Local `catalog.mjs` 並釋放鎖即可收尾，統一由「GH 發布員」單線建倉、推送、啟用 Pages 與投遞 `directory-queue`。

## 本專案特有需求

- 產品類型：純前端靜態和弦簡譜排版器（對標 iReal Pro / ChordPro 的 80/20 純淨核心，屬 `(C)` 可泛化工具，不標記硬地區限定）。
- 核心功能：ChordPro `[C]歌詞` 即時對齊（中英文不跑位）、純小節線自動辨識、雙行和弦歌詞一鍵轉 `[和弦]` 格式、一鍵移調（含自動升降記號與 Capo 彈奏指型換算）、級數譜（Nashville 1–7）、只顯示和弦、雙欄／字級調整、自動捲動（`requestAnimationFrame` delta-time）、A4/Letter 乾淨 PDF 列印、曲庫管理與一鍵 JSON / `.cho` 匯入匯出備份。
- 隱私與效能底線：零後端、零外部 CDN、無 AI 大模型與無 FFmpeg.wasm；所有樂譜與偏好僅存本機 `localStorage`，且全部讀寫與 `JSON.parse` 皆須包覆 `try/catch` 容錯；渲染一律採 `createElement` + `textContent`，杜絕 XSS。
- 語系現況（Beta）：介面採繁體中文（`zh-TW`）與英文（`en`）完整雙語，`locales.js` 保留共用範本 18 語系基礎鍵與 `ar` RTL 方向支援；`tools/directory-names.json` 已填妥完整 18 語系名稱。
