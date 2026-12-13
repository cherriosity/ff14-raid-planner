# ACT OverlayPlugin 整合說明

本文件記錄整合所依據的**實際文件**與實作方式。所有事件名稱、訊息格式、記錄行格式都來自下列來源，未記載者不使用。

## 依據來源（2026-12-13 查閱）

| 主題 | 來源 |
|---|---|
| 安裝、建立 overlay、Lock overlay、結束戰鬥設定 | https://overlayplugin.github.io/docs/setup/ 、 https://overlayplugin.github.io/docs/faq/ |
| 開發者 API（common.js、`?OVERLAY_WS=`、WSServer） | https://overlayplugin.github.io/OverlayPlugin/devs/ |
| common.js 原始碼（連線與訊息格式） | https://raw.githubusercontent.com/OverlayPlugin/OverlayPlugin/main/docs/assets/shared/common.js |
| 事件種類與欄位 | https://overlayplugin.github.io/OverlayPlugin/devs/event_types |
| 記錄行格式（260 InCombat、33 ActorControl、268 Countdown） | https://github.com/OverlayPlugin/cactbot/blob/main/docs/LogGuide.md |

## 連線方式（`src/events/overlayplugin.ts`）

依 common.js 的實作，本程式自行實作相同協定（不從網路載入外部腳本）：

1. **在 ACT overlay 內執行**：等待 `window.OverlayPluginApi.ready`，設定 `window.__OverlayCallback` 接收事件，以 `OverlayPluginApi.callHandler(JSON字串, callback)` 送出 `{"call":"subscribe","events":["LogLine"]}`。
2. **在一般瀏覽器執行**：以 WebSocket 連線。網址可用 `?OVERLAY_WS=ws://127.0.0.1:10501/ws` 指定（與 common.js 相同規則），或在戰鬥模式設定中填寫。需先在 ACT 的 **Plugins → OverlayPlugin WSServer → Stream/Local Overlay** 按 Start。

實測（2026-12-13，使用者的 OverlayPlugin 0.19.114）：瀏覽器成功連上 `ws://127.0.0.1:10501/ws`，送出 `{"call":"getLanguage","rseq":0}` 收到帶相同 `rseq` 的回應，與 common.js 的行為一致。遊戲未啟動，因此尚未收到戰鬥記錄行。

## 戰鬥事件判斷

只訂閱 `LogLine` 事件（文件：`line` 為以 `|` 分割的陣列、`rawLine` 為原始字串）。

| 記錄行 | 欄位（LogGuide） | 本程式的事件 |
|---|---|---|
| `260` InCombat | `260\|timestamp\|inACTCombat\|inGameCombat\|isACTChanged\|isGameChanged` | `inGameCombat` 0→1：戰鬥開始（計時歸零、清除條件、開始計時）；1→0：戰鬥結束（停止計時）。第一次收到只記錄狀態 |
| `33` ActorControl（Director） | `33\|timestamp\|instance\|command\|data0..3` | command `40000005`（fade out，文件標示 wipe）、`4000000F`（6.2 後的滅團判斷）、`40000010`（6.2 前的滅團判斷）：滅團（重置）；`40000003`／`40000002`（victory）：戰鬥結束 |

不使用任何技能 ID。**時間校正與轉階段**由使用者在編輯器「ACT 校正」中自行設定比對文字（從自己的 ACT 記錄複製），本程式不內建任何副本資料。

## 在 ACT 中使用戰鬥模式（第七階段實測用步驟）

1. 啟動本機伺服器：`npm run dev`（或 `npm run build` 後 `npm run preview`）。
   直接以 `file://` 開啟 `dist/index.html` 通常會被瀏覽器引擎擋下模組腳本，未驗證可用，不建議。
2. ACT → **Plugins → OverlayPlugin.dll** → **New**，類型選 **MiniParse**，名稱自訂。
3. **URL** 欄位填入：`http://localhost:5173/#/overlay`（preview 時為 `http://localhost:4173/#/overlay`）
4. 調整 overlay 位置與大小後，勾選 **Lock overlay** 鎖定位置（文件記載的設定）。

### 尚待實測確認的事項

- **資料不共用**：ACT 內建瀏覽器的資料庫與一般瀏覽器不同。目前作法：在一般瀏覽器編輯器「匯出 JSON」，再於 ACT 中戰鬥模式的「⚙ 設定 → 匯入 JSON」。
- **滑鼠穿透、隱藏邊框、置頂**：官方文件未記載頁面可以控制這些功能，需由使用者在 ACT 的 overlay 設定中確認可用選項。
- **快捷鍵**：網頁只有在 overlay 取得焦點時才收得到按鍵。遊戲在前景時是否能觸發，文件未記載，需實測。
- `4000000F` 在 6.2 之後也可能出現在非滅團的場合（LogGuide 描述其與 barrier up 成對出現）；實測若誤判，可改為只使用 `40000005`。
