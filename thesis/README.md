# 中國 BL 劇研究：碩論架構工作台

- 線上版（Claude Artifact，資料存雲端）：https://claude.ai/artifact/VkuwpqjmhTMPjbKkggupyX
- `index.html`：網站本體，分成兩個區塊：
  - **白板**：嵌入 Excalidraw 0.17.6，會自動存檔
  - **金字塔模型**：可 360° 旋轉的四面體（選取時保留原本顏色，以陰影浮起表示），頂點是性別操演，底面三點是國家審查、作品文本、商業類型，點選頂點、邊或面可編輯筆記；筆記也以可收合的便利貼顯示在模型上（可切換只看選取／頂點／邊／面／全部／隱藏，右側編輯欄可收合）；模型可只看點／邊／面／選取，其他部分變淡或隱藏；可用「建立」自己新增點、線、面（點有自由的 3D 座標，可放在金字塔外、可拖曳移動；原本的金字塔可淡化或隱藏；預設自動配色：點依位置混合四主題色、線為兩端漸層、面為三角混色），自訂內容存在 `thesis/pyramid` 的 `custom` 欄位
- `whiteboard-seed.js`：產生白板初始心智圖（依手稿整理）的腳本，輸出 Excalidraw skeleton JSON

雲端資料位置：`thesis/board`（白板，分塊存在 `thesis/board/chunks/c*`）、`thesis/pyramid`（金字塔筆記）。
在 Artifact 之外開啟時，資料只會存在瀏覽器的 localStorage。
