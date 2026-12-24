# RE-MIX 線上展場（/exhibition/）

依「RE-MIX_展場模擬交接說明」把屏東王船館 2F 走廊做成可以左右走動的展牆，點展板、平板、繪本就會在同一頁打開作品。

## 要改內容時
- **作品與論述文字**：`js/data.js`（由 Google 文件「展版文字校稿區」整理）。團隊名單填在各作品的 `team`。
- **作品的嵌入連結、影片**：`js/data.js` 每件作品的 `media`。`type` 可用 `site`（iframe）、`book`、`video-embed`、`video`（本站 mp4）、`external`（無法嵌入，只給按鈕）。
- **展板位置與圖**：`js/app.js` 的 `BOARDS`、`TABLETS`、`BOOKS`（單位：公分，x 從窗面左緣起算）。單元一、二目前用網頁排版代替設計稿，有圖之後在該展板加上 `img` 即可。
- **自架的作品**：`works/`（QuakeScope、EmoGuard、TITAN、通報平台）。QuakeScope 的地震助理改成在瀏覽器跑示範模式（`works/quakescope/js/mock.js`），不需要伺服器。

## 待補

- 單元一、二的展板設計稿、作品圖、團隊成員

## 單元固定網址（QR code 用，請勿更動）

- 單元一：https://caironglu0322-lab.github.io/RE-MIX/exhibition/unit1/
- 單元二：https://caironglu0322-lab.github.io/RE-MIX/exhibition/unit2/
- 單元三：https://caironglu0322-lab.github.io/RE-MIX/exhibition/unit3/

這三個資料夾只是轉址頁，會導向 `../?unit=N`；網站改版時保留這三個資料夾，QR code 就不用重做。

## 更新後記得換版本號

`index.html` 裡的 `css/style.css?v=…` 與 `js/*.js?v=…` 改成新的日期，訪客才不會讀到 GitHub Pages 快取的舊檔。
