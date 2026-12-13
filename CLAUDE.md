# CLAUDE.md — FF14 Raid Planner 專案規範

架構與計畫見 [PROJECT_PLAN.md](PROJECT_PLAN.md)，進度見 [PROGRESS.md](PROGRESS.md)。

## 工作流程

- 依 PROJECT_PLAN.md 的階段順序開發，**未經使用者確認不得進入下一階段**。
- 每完成一個階段：執行測試、更新 PROGRESS.md、提供可操作版本與操作說明給使用者確認。
- 不擅自刪除或覆蓋專案資料夾以外的檔案。

## 內容規範

- **不得將任何副本機制、攻略、條件寫死在核心程式中**。所有副本資料都是使用者建立的資料。
- 使用者提供的攻略規則照實使用，**不自行推測或補充攻略**。
- 範例/測試資料只能放在測試檔或明確標示的範例 JSON，不可混入核心邏輯。
- ACT / OverlayPlugin 的事件名稱、API、資料格式、技能 ID **必須來自實際文件**（https://overlayplugin.github.io/docs/），並在 `docs/ACT_INTEGRATION.md` 註明出處；查不到就不使用。
- 不修改遊戲檔案、不注入遊戲、不自動操作角色。
- 只使用免費開源套件，不依賴付費 API。

## 程式規範

- React + TypeScript（strict）+ Vite；介面文字一律繁體中文，共用名稱（元素、職位等）集中於 `src/shared/labels.ts`。
- `src/model`、`src/engine` 不得 import React，需可在 Node 中單元測試。
- 編輯器與戰鬥模式共用 `src/render` 的 SVG 渲染元件。
- 戰鬥模式（`src/overlay`）不得 import 編輯器 UI 程式碼。
- 戰鬥事件一律透過 `src/events` 的 Adapter 轉成內部 `BattleEvent`，引擎不直接接觸 ACT 資料。
- **不得有假按鈕**：畫面上的每個按鈕都必須有實際功能；尚未實作的功能不顯示按鈕。
- 條件運算使用三值邏輯（true/false/unknown），unknown 時顯示明確提示，**絕不猜測結果**。
- 匯入 JSON 必須經 Zod 驗證，資料帶 `schemaVersion`。新增資料欄位時必須加進 `src/model/schema.ts`（Zod 會丟棄未定義的欄位），並更新「匯出格式完整性」測試。
- 一般瀏覽器與 ACT 內建瀏覽器的 IndexedDB 不共用，資料搬移靠 JSON 匯入匯出。

## 極簡戰鬥模式（Compact Overlay Mode）規範 — 最高優先級

核心原則：**只在玩家需要資訊時提供資訊，只在玩家需要操作時提供按鈕。**

- 戰鬥模式是獨立的懸浮視窗介面，不是縮小的編輯器。
- 預設視窗 240 × 280 px，可自由縮放；戰術圖占絕大部分面積。
- 戰術圖等比例縮放、不變形、不裁切（SVG `viewBox` + `preserveAspectRatio="xMidYMid meet"`，圖片 `object-fit: contain`）。
- 不顯示側欄、頁面列表、完整時間軸、工具列、專案名稱等非必要資訊。
- 平時只顯示戰術圖與小型上一頁/下一頁按鈕；非必要控制項僅在滑鼠移入時顯示。
- 戰鬥時間、頁碼、機制名稱各自可獨立開關。
- 條件按鈕只在機制需要選擇時出現，文字為使用者自訂的選項名稱；選擇後立即切圖並收起。
- 必須保留快速修正已選條件的方式。
- **條件按鈕與提示一律為覆蓋層（absolute 定位），出現/消失不得改變戰術圖大小或位置。**
- ACT OverlayPlugin 的內建瀏覽器無法展開原生 `<select>` 下拉選單：戰鬥模式內一律用按鈕（`src/shared/ButtonPicker.tsx`），不得使用 `<select>`。
- 背景透明度只調整背景色 alpha，不得對包含圖或文字的容器使用 `opacity`。
- 禁止非必要的動畫、transition、陰影、裝飾與大面積留白。
- 記住視窗大小、位置、透明度、顯示偏好與快捷鍵設定。
- 快捷鍵可自訂（翻頁、條件選擇、時間校正、重置），並提示可能與遊戲衝突的按鍵。
- 無邊框、置頂、拖曳、鎖定位置、滑鼠穿透等視窗能力依 OverlayPlugin 實際能力實作；穿透模式下必須仍有解除穿透與選擇條件的方式。

### 戰鬥模式每次修改的檢查清單

1. 240 × 280 下戰術圖清楚可讀、占主要面積。
2. 縮放成極寬/極高視窗時不變形、不裁切。
3. 條件按鈕出現/消失前後，戰術圖位置與大小完全不變。
4. 背景透明度 0%～100% 下，圖與文字清晰度不變。
5. 沒有新增動畫、陰影或非必要的常駐控制項。

## 指令

- `npm install` — 安裝套件
- `npm run dev` — 開發伺服器
- `npm run build` — 建置
- `npm test` — 單元測試
- `npm run typecheck` — 型別檢查
