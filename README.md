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
| `HAKKA_TTS_SPACE` | `united-link/taiwanese-hakka-tts` | 客語四縣腔語音合成服務 |

使用 Gemini 對話時，將 `.env` 設為：

```dotenv
PORT=3000
AI_PROVIDER=gemini
GEMINI_API_KEY=填入你的金鑰
```

`.env` 已列入 `.gitignore`，請勿將金鑰提交到版本控制。切換回不需金鑰的展示模式，將 `AI_PROVIDER` 設為 `mock`。

## 部署到 Render

專案已連結既有的 Render Web Service `coolhakka`，使用 Docker 建置。`Dockerfile` 會啟動 Node 24 服務；`render.yaml` 設定服務名稱、Virginia 區域、`main` 分支與 `/api/v1/health` 健康檢查。Render 會從 GitHub 取得程式碼；推送到 `main` 會觸發重新部署。

網站網址：[https://coolhakka-p4rb.onrender.com](https://coolhakka-p4rb.onrender.com)。Render 服務已連結 GitHub `main`，推送後會自動重新部署。也可在 Render Dashboard 選擇 **New → Blueprint**，用根目錄的 `render.yaml` 建立相同設定。需要 Gemini 時，請在 Render 服務的 Environment 設定 `AI_PROVIDER=gemini` 和 `GEMINI_API_KEY`，然後重新部署。

## 功能

- 今日首頁：每日練習入口、客語詞句、連續學習與週進度視覺。
- 客語朗讀：首頁問候、今日詞卡與每堂微學習句子都可按喇叭播放四縣腔語音。
- 微學習：職場、日常與返鄉情境課程卡片。
- AI 對練：可選情境並傳送訊息；使用 Gemini 或本機示範回覆。
- 客家地圖：雙北友善店家、文化據點與語言小聚示意資料。
- 個人紀錄：學習統計與收藏詞卡介面。
- 手機與桌面響應式版面。

## API

- `GET /api/v1/health`：服務狀態。
- `GET /api/v1/lessons/daily`：每日微學習課程。
- `GET /api/v1/spots/nearby`：附近客家據點示意資料。
- `POST /api/v1/tts`：以 JSON `{ "text": "恁早！共下來講客話！", "dialect": "sixian" }` 取得客語 WAV 語音。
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
├── .dockerignore    # Docker 建置排除清單
├── .node-version    # Node.js 版本
├── Dockerfile       # Render Docker Web Service
├── render.yaml      # Render Web Service 部署設定
├── .env.example
└── package.json
```

## 下一階段

目前使用原生 HTML/CSS/JavaScript 與 Node.js 內建 HTTP 模組，讓原型在沒有 npm 套件的環境也能執行。客語朗讀使用 FormoSpeech 的臺灣客語 TTS 示範模型，支援四縣腔與海陸腔；模型採 CC BY-NC 4.0，只適用於非商業用途，且語音服務由 Hugging Face Space 提供，可能受服務狀態影響。若要商用，請改接已核准的客委會客語語音合成 API；官方 API 需先申請授權。藍圖中的 Expo/React Native App、OAuth、Prisma/PostgreSQL、Redis、持久化學習進度、STT、GPS 與真實地圖服務尚未接入；目前進度與地點為示範資料。
