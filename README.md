# 客語微光 Hakka Pulse

為都會生活設計的客語微學習與情境口說練習原型。現階段提供可直接啟動的響應式前端、Node.js API、示範課程與店家資料；AI 對話可選擇 Gemini API，沒有金鑰時使用示範回覆。

## 快速啟動

需求：Node.js 22.9 或更新版本。此專案使用 Node.js 內建模組，啟動本機示範不需要安裝 npm 套件。

```powershell
Copy-Item .env.example .env
node --env-file-if-exists=.env server.mjs
```

開啟 <http://localhost:3000>。也可以設定下列變數後啟動：

| 變數 | 預設值 | 用途 |
| --- | --- | --- |
| `PORT` | `3000` | HTTP 服務連接埠 |
| `AI_PROVIDER` | `mock` | `mock` 使用本機示範回覆；`gemini` 呼叫 Gemini API |
| `GEMINI_API_KEY` | 空白 | Gemini API 金鑰；只放在伺服器端 `.env` |

使用 Gemini 對話時，將 `.env` 設為：

```dotenv
PORT=3000
AI_PROVIDER=gemini
GEMINI_API_KEY=填入你的金鑰
```

`.env` 已列入 `.gitignore`，請勿將金鑰提交到版本控制。切換回不需金鑰的展示模式，將 `AI_PROVIDER` 設為 `mock`。

## 部署到 Render

專案根目錄的 `render.yaml` 已設定為 Node Web Service，使用新加坡區域、`main` 分支與 `/api/v1/health` 健康檢查。Render 會從 GitHub 取得程式碼；服務建立後，推送到 `main` 會觸發重新部署。

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/szzy1017/coolhakka)

或在 Render Dashboard 選擇 **New → Blueprint**，連結 `szzy1017/coolhakka` repository 並套用 `render.yaml`。部署完成後，Render 會提供 `https://hakka-pulse.onrender.com` 網址；若此服務名稱已被使用，Render 會要求選擇其他名稱。需要 Gemini 時，請在 Render 服務的 Environment 設定 `AI_PROVIDER=gemini` 和 `GEMINI_API_KEY`，然後重新部署。

## 功能

- 今日首頁：每日練習入口、客語詞句、連續學習與週進度視覺。
- 微學習：職場、日常與返鄉情境課程卡片。
- AI 對練：可選情境並傳送訊息；使用 Gemini 或本機示範回覆。
- 客家地圖：雙北友善店家、文化據點與語言小聚示意資料。
- 個人紀錄：學習統計與收藏詞卡介面。
- 手機與桌面響應式版面。

## API

- `GET /api/v1/health`：服務狀態。
- `GET /api/v1/lessons/daily`：每日微學習課程。
- `GET /api/v1/spots/nearby`：附近客家據點示意資料。
- `POST /api/v1/ai/converse`：文字對練；JSON 格式 `{ "message": "你好", "scenario": "職場閒聊" }`。
- `POST /api/v1/progress`：學習進度示範記錄。

## 專案結構

```text
.
├── public/
│   ├── index.html   # 主要介面與各功能頁
│   ├── styles.css   # 響應式視覺樣式
│   └── app.js       # 導覽與 API 串接
├── server.mjs       # Node.js HTTP 伺服器與 API
├── render.yaml      # Render Web Service 部署設定
├── .node-version    # Render Node.js 版本
├── .env.example
└── package.json
```

## 下一階段

目前使用原生 HTML/CSS/JavaScript 與 Node.js 內建 HTTP 模組，讓原型在沒有 npm 套件的環境也能執行。藍圖中的 Expo/React Native App、OAuth、Prisma/PostgreSQL、Redis、持久化學習進度、STT/TTS、GPS 與真實地圖服務尚未接入；目前進度與地點為示範資料。正式開發時可逐項替換 API 實作，再將前端遷移至 Expo/React Native，並在部署平台設定相同的環境變數。
