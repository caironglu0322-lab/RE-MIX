# RE-MIX 線上展場（/exhibition/）

依「RE-MIX_展場模擬交接說明」把屏東王船館 2F 走廊做成可以左右走動的展牆，點展板、平板、繪本就會在同一頁打開作品。

## 要改內容時
- **作品與論述文字**：`js/data.js`（由 Google 文件「展版文字校稿區」整理）。團隊名單填在各作品的 `team`。
- **作品的嵌入連結、影片**：`js/data.js` 每件作品的 `media`。`type` 可用 `site`（iframe）、`book`、`video-embed`、`video`（本站 mp4）、`external`（無法嵌入，只給按鈕）。
- **展板位置與圖**：`js/app.js` 的 `BOARDS`、`TABLETS`、`BOOKS`（單位：公分，x 從窗面左緣起算）。單元一、二目前用網頁排版代替設計稿，有圖之後在該展板加上 `img` 即可。
- **自架的作品**：`works/`（QuakeScope、EmoGuard、TITAN、通報平台）。QuakeScope 的地震助理改成在瀏覽器跑示範模式（`works/quakescope/js/mock.js`），不需要伺服器。

## 待補
- 2-2《一顆種子的十年》的 HTML 檔（目前只有 claude.ai 連結，無法嵌入）
- 單元一、二的展板設計稿、作品圖、團隊成員
