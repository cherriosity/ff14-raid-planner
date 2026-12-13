# FF14 Raid Planner

FF14 互動式智慧戰術板：依戰鬥時間自動翻頁、支援玩家手動選擇的條件分支、個人職位高亮，以及可疊加於遊戲上方的極簡戰鬥視窗。

所有副本、打法、機制與條件都是使用者自己建立的資料，程式本身不含任何攻略內容。

進度見 [PROGRESS.md](PROGRESS.md)，架構見 [PROJECT_PLAN.md](PROJECT_PLAN.md)，ACT 整合見 [docs/ACT_INTEGRATION.md](docs/ACT_INTEGRATION.md)。

## 直接使用（不用安裝）

- 編輯戰術板：https://cherriosity.github.io/ff14-raid-planner/
- 戰鬥視窗（ACT）：OverlayPlugin → New → 預設樣板選 **Custom**、類型 **MiniParse**，URL 填
  `https://cherriosity.github.io/ff14-raid-planner/#/overlay`

戰術板與設定只存在你自己的電腦（瀏覽器的 IndexedDB），不會上傳。ACT 內與一般瀏覽器的資料不共用，
請在戰鬥視窗按 ⚙ →「匯入 JSON」匯入戰術板（例如 [examples/](examples/) 內的檔案），並設定自己的職位。

以下為自行架設／開發的方式。

## 需求環境

- Node.js 20 以上
- npm

## 啟動

```powershell
npm install
npm run dev
```

用瀏覽器開啟 http://localhost:5173 。

| 指令 | 用途 |
|---|---|
| `npm run dev` | 開發伺服器（編輯模式 `http://localhost:5173/`、戰鬥模式 `http://localhost:5173/#/overlay`） |
| `npm test` | 單元測試 |
| `npm run build` | 建置到 `dist` |
| `npm run preview` | 預覽建置結果（http://localhost:4173） |

## 快速上手

1. **新增戰術板**：輸入名稱、副本、版本、打法。
2. **畫戰術圖**：上方工具列放置場地、BOSS、職位、標記、AOE、箭頭、文字或圖片；拖曳移動，藍色圓點旋轉（Shift 以 15 度為單位），右下方塊縮放。也可以用「以圖片新增」直接把攻略圖當成一頁。
3. **設定時間**：點畫布空白處，在右側「時間軸」填入顯示時間（例：`0:35`）與提前秒數。
4. **條件分支**：「條件變數」建立變數與選項（選項文字就是戰鬥時的按鈕文字）。同一時間放多頁，各自設定「此頁顯示條件」；在要玩家做選擇的頁面勾選「到達此頁時請玩家選擇」。用「檢查條件」找衝突或缺漏。
5. **預覽**：下方播放列可模擬開始、滅團、校正時間、跳轉機制、選擇條件。
6. **戰鬥模式**：在上方選擇「我的職位」，按「開啟戰鬥模式」開啟 240×280 的小視窗。滑鼠移入才會顯示控制項，⚙ 可設定顯示項目、背景透明度、快捷鍵與 ACT 連線。

### 常用快捷鍵（編輯模式）

Ctrl+Z 復原、Ctrl+Y 重做、Ctrl+D 複製元素、Delete 刪除元素、方向鍵微調（Shift ×10）、Esc 取消選取。

戰鬥模式的快捷鍵可在 ⚙ 設定中自訂，預設都搭配 Ctrl+Alt，以避免和遊戲按鍵衝突。

## 範例戰術板

`examples/` 內是可直接「匯入 JSON」的範例（使用者資料，不是程式的一部分）：

- `M12S後半_Game8.json`：ヘビー級零式4層後半，依 Game8 攻略重新繪製，時間依使用者提供的時間軸。由 `node examples/build-m12s-p2.mjs` 產生，修改請改腳本後重新產生。

## 資料儲存

戰術板與圖片存在瀏覽器的 IndexedDB，只存在本機。不同瀏覽器（包含 ACT 內建的瀏覽器）資料不共用，請用「匯出 JSON／匯入 JSON」搬移或備份。

## 安全聲明

本工具只是網頁戰術板，不修改遊戲檔案、不注入遊戲程式、不自動操作角色。ACT 整合只讀取 OverlayPlugin 公開的戰鬥記錄事件。
