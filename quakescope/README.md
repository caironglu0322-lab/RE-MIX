# QuakeScope 地震觀測台

即時串接 USGS 地震資料的網站：3D 地球首頁、查詢、統計、分類、避難路線規劃，以及可以操作網站的地震助理。

## 線上版（GitHub Pages）

整個資料夾是純靜態網站，放上 GitHub Pages 就能使用，不需要伺服器：
`https://caironglu0322-lab.github.io/RE-MIX/quakescope/`（需在 repo 的 Settings → Pages 開啟，來源選要發布的分支、資料夾選 `/ (root)`）。

線上版的地震助理是**規則式**（`js/chat.js` 的 rule-based assistant）：在瀏覽器裡從問題抓出意圖與條件（地區、時間、規模、地址），呼叫同一組工具（查 USGS、檢索知識庫、找避難所、操作網站），再用模板整理回覆，並提供可點的後續問題。查到的資料都是即時、真實的，只是不會像 AI 模型那樣自由對話。

聽得懂的問題類型：
- 查地震：「花蓮今年規模 5 以上的地震」「過去 30 天全球最大的地震」「2024年4月3日花蓮的地震」「台灣史上最大的地震」；可以接著問「那日本呢」「那規模 4 以上呢」「看最大那起的細節」「在地球上顯示這些」
- 地震知識（`data/kb.js`）：「震度和規模差在哪」「收到國家級警報要怎麼做」「地震可以預測嗎」
- 避難：「台北車站附近的避難所」「用我的位置找避難所」「規劃步行路線」
- 操作網站：「地球上只顯示規模 6 以上」「清除篩選」「現在畫面上最大的地震」「打開統計頁」
- 緊急狀況（「正在地震」「受困」）會先給立即行動與 119

想改回真正的模型：在 `index.html` 載入 `js/chat.js` 之前加 `<script>window.QUAKE_CHAT_CONFIG = {mode:'llm'}</script>`，並照下面的方式執行伺服器。

## 本機執行（接模型時才需要）

需要 Node.js 18 以上，不用安裝任何套件。

```bash
node server/server.mjs
# 打開 http://localhost:8787
```

直接雙擊 `index.html` 也能使用全部功能（規則式助理）。只有改成 `mode:'llm'` 時，地震助理才需要上面的伺服器（它負責保管模型的 API key）。

## 串接模型 API

把 `server/.env.example` 複製成 `server/.env`，填入 `LLM_BASE_URL`、`LLM_MODEL`、`LLM_API_KEY`，重新啟動即可。沒有填 key 時是**示範模式**：回覆是固定腳本，但工具呼叫、查 USGS、找避難所的流程都是真的，可以先確認畫面和流程。

伺服器預設使用 OpenAI 相容的 `/chat/completions` 格式（含 `tools` / `tool_calls`），OpenAI、Claude 的相容端點、本機 Ollama 都能直接用。想改用其他格式（例如各家原生 API），只要改 `server/server.mjs` 裡的 `callLLM()`，讓它輸入輸出維持 OpenAI 格式，前端完全不用動。

## 地震助理的架構：為什麼不是單純 RAG

| 問題類型 | 做法 | 原因 |
|---|---|---|
| 最近、某時段、某地區的地震 | 工具 `search_earthquakes`、`get_earthquake_detail` 直接查 USGS | 資料每分鐘都在變，放進向量庫馬上過期 |
| 名詞、制度、防災知識 | 工具 `search_knowledge` 檢索 `data/kb.js`（BM25） | 知識庫只有約 20 篇，BM25 就夠準，不需要向量資料庫 |
| 「這個」「畫面上的」 | 工具 `get_site_context` | 讓模型知道使用者正在看什麼 |
| 在地球上顯示、規劃避難路線 | 工具 `focus_earthquake`、`filter_globe`、`open_shelter_route`… | 助理可以直接操作網站，而不只是回答文字 |

工具迴圈在瀏覽器執行（`js/chat.js`），伺服器只轉送模型請求。新增工具只要在 `TOOLS` 加說明、在 `RUN` 加實作。

知識庫擴充：在 `data/kb.js` 加 `{id, title, tags, text, source}`，一筆講一件事。等內容多到數百篇、或要放氣象署報告全文時，再把 `searchKB()` 換成向量檢索（embedding）或混合檢索。

## 避難路線怎麼避開危險

1. **你標記的危險區**（封路、倒塌、火災）：當成 Valhalla 的 `exclude_polygons`，路線一定不會經過。
2. **橋梁、隧道**：先取得最多 3 條候選路線，用 `trace_attributes` 找出每條經過的橋梁（20 公尺以上）與隧道並評分；選出的路線若還有橋梁或隧道，就把那幾段框起來排除再算一次。繞路超過你設定的比例（預設多走 50%）就保留原路線並提醒。
3. **窄巷**：提高 `alley_factor`，盡量走大路（招牌、外牆掉落風險較低）。
4. **電梯**：一律避開（`elevator_penalty`）。
5. **階梯**：可選，給推輪椅、嬰兒車或行動不便的人。

危險區會存在瀏覽器（localStorage），下次打開還在。

## 資料來源

- 地震：USGS Earthquake Hazards Program（FDSN Event Web Service、GeoJSON feeds）
- 台灣避難收容處所：內政部消防署「避難收容處所點位檔」（政府資料開放平臺 dataset 73242，政府資料開放授權條款第 1 版）。更新：`node server/update-shelters.mjs`
  - 原始資料有部分座標錯誤（例如多筆嘉義、台東的處所被放在台北市中心的同一個點），更新程式會自動排除，並列出被排除的處所。
- 台灣以外的避難點：OpenStreetMap（Overpass API，`emergency=assembly_point`、`social_facility=shelter`）；找不到時改列公園、運動場、學校，並標示「非官方」
- 步行路線：Valhalla（FOSSGIS 公開伺服器 valhalla1.openstreetmap.de），路網 © OpenStreetMap 貢獻者
- 地址查詢：Nominatim（每秒最多 1 次）。台灣門牌覆蓋不完整，找不到時會退到巷、路段、行政區，並請使用者拖曳標記校正
- 底圖：Esri Dark Gray Canvas

公開伺服器（Valhalla、Overpass、Nominatim）都有使用量限制，適合個人專案與展示。要正式上線，建議自架 Valhalla，並把地址查詢換成 TGOS（需申請金鑰）。

## 可以再加的

- 中央氣象署開放資料 API：台灣各縣市震度、顯著有感地震報告（需授權碼，經由 server 代理）
- 地質調查及礦業管理中心的土壤液化潛勢、活動斷層圖層，疊在避難地圖上或納入避開條件
- 群眾回報的危險區：把 localStorage 換成資料庫，讓大家共享封路與倒塌資訊

## 檔案

```
index.html              主頁面（首頁、查詢、統計、分類、避難、助理面板）
js/shelter.js           避難處所與安全路線
js/chat.js              地震助理：工具定義、工具實作、規則式助理、（選用）模型對話迴圈、知識庫檢索
data/shelters-tw.js     台灣避難收容處所（已清理）
data/kb.js              地震知識庫
server/server.mjs       網站伺服器 + 模型 API 代理 + 示範模式
server/update-shelters.mjs  重新下載並清理避難收容處所資料
server/.env.example     模型設定範例
```
