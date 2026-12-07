import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const publicDir = resolve(root, 'public');
const port = Number(process.env.PORT || 3000);
const dialect = '四縣腔';
const ttsSpace = (process.env.HAKKA_TTS_SPACE || 'united-link/taiwanese-hakka-tts').replace('/', '-');

const lessons = [
  { id: 'l1', title: '會議前的暖身問候', category: '職場', duration: '2 分鐘', level: '初級', dialect, phrase: '你食飽吂？', pinyin: 'ngiˇ shidˋ bauˋ mangˇ?', meaning: '你吃飽了嗎？', audioHint: 'ngìˇ shìd bauˋ màngˇ?' },
  { id: 'l2', title: '午休揪同事共下食', category: '日常', duration: '3 分鐘', level: '初級', dialect, phrase: '𠊎兜來去食飯。', pinyin: 'ngaiˇ deu loi hi shid fan.', meaning: '我們一起去吃飯。', audioHint: 'ngàiˇ dèu loiˇ hiˇ shìd fàn.' },
  { id: 'l3', title: '下班打電話轉屋下', category: '返鄉', duration: '2 分鐘', level: '入門', dialect, phrase: '阿姆，𠊎等下轉去。', pinyin: 'aˊ me, ngaiˇ denˋ haˊ zhonˊ hi.', meaning: '媽媽，我等一下回去。', audioHint: 'aˊ mè, ngàiˇ dèn haˊ zhòn hiˇ.' }
];

const spots = [
  { id: 's1', name: '臺北客家文化主題公園', category: '文化據點', address: '臺北市中正區汀州路三段 2 號', distance: 850, description: '展覽、講座與週末客語活動', badge: '本週有活動', x: 24, y: 26 },
  { id: 's2', name: '轉角客家小館', category: '友善店家', address: '臺北市大安區和平東路二段', distance: 1200, description: '點餐時來一句客語，老闆會陪你練', badge: '客語友善', x: 63, y: 42 },
  { id: 's3', name: '大安客語交換小聚', category: '語言角', address: '臺北市大安區新生南路一段', distance: 1600, description: '週四下班後，初學者也歡迎', badge: '還有 4 個名額', x: 46, y: 70 }
];

function sendJson(res, status, data) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
  res.end(JSON.stringify(data));
}

async function readBody(req, limit = 1_000_000) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > limit) throw new Error('REQUEST_TOO_LARGE');
  }
  return body ? JSON.parse(body) : {};
}

async function synthesizeHakka(text, accent = 'sixian') {
  const baseUrl = `https://${ttsSpace}.hf.space`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90_000);
  try {
    const start = await fetch(`${baseUrl}/gradio_api/call/text_to_speech`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ data: ['yourtts-htia-240704', '預設語者', null, '戴君儒', accent, 1, text] }),
      signal: controller.signal
    });
    if (!start.ok) throw new Error(`客語語音服務回應 ${start.status}`);
    const ticket = await start.json();
    if (!ticket.event_id) throw new Error('客語語音服務未建立合成工作');

    const resultResponse = await fetch(`${baseUrl}/gradio_api/call/text_to_speech/${encodeURIComponent(ticket.event_id)}`, { signal: controller.signal });
    if (!resultResponse.ok) throw new Error(`客語語音服務回應 ${resultResponse.status}`);
    const events = (await resultResponse.text()).split(/\r?\n\r?\n/);
    let result;
    for (const event of events) {
      const eventName = event.match(/^event:\s*(.+)$/m)?.[1]?.trim();
      const dataText = event.split(/\r?\n/).filter(line => line.startsWith('data:')).map(line => line.slice(5).trim()).join('\n');
      if (!dataText) continue;
      let payload;
      try { payload = JSON.parse(dataText); } catch { continue; }
      if (eventName === 'error' || payload.msg === 'error') throw new Error('客語語音合成失敗，請稍後再試。');
      if (eventName === 'complete' || payload.msg === 'process_completed') result = payload;
    }
    // Gradio may serialize outputs as a raw array or wrap it in a data object.
    const outputs = Array.isArray(result) ? result : (result?.data || result?.output?.data || []);
    const audio = outputs[2];
    if (!audio) throw new Error('客語語音服務沒有回傳音檔');
    const audioPath = audio.url || audio.path || audio.name;
    const audioUrl = /^https?:\/\//i.test(audioPath)
      ? audioPath
      : audioPath.startsWith('/gradio_api/')
        ? `${baseUrl}${audioPath}`
        : `${baseUrl}/gradio_api/file=${audioPath.startsWith('/') ? audioPath : `/${audioPath}`}`;
    const audioResponse = await fetch(audioUrl, { signal: controller.signal });
    if (!audioResponse.ok) throw new Error(`客語音檔讀取失敗 (${audioResponse.status})`);
    return { bytes: Buffer.from(await audioResponse.arrayBuffer()), pinyin: outputs[1]?.data || outputs[1] || '' };
  } finally {
    clearTimeout(timeout);
  }
}

async function geminiReply(message, scenario) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('尚未設定 GEMINI_API_KEY');
  const prompt = `你是親切、鼓勵初學者的客語陪練夥伴。使用繁體中文說明，並適度示範四縣腔客語。情境：${scenario}。使用者說：「${message}」。請用一句自然的客語回應，再用一句繁體中文提供簡短鼓勵或發音提醒。`;
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }), signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw new Error(`Gemini API 回應 ${response.status}`);
  const data = await response.json();
  return data.candidates?.[0]?.content?.parts?.map(part => part.text).join('') || '𠊎聽著咧！𠊎兜繼續練習。';
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  try {
    if (req.method === 'OPTIONS') { res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': 'content-type' }); return res.end(); }
    if (req.method === 'GET' && url.pathname === '/api/v1/health') return sendJson(res, 200, { ok: true, service: 'hakka-pulse', aiProvider: process.env.AI_PROVIDER || 'mock' });
    if (req.method === 'GET' && url.pathname === '/api/v1/lessons/daily') return sendJson(res, 200, { dialect, lessons });
    if (req.method === 'GET' && url.pathname === '/api/v1/spots/nearby') return sendJson(res, 200, { spots, center: { lat: 25.026, lng: 121.522 } });
    if (req.method === 'POST' && url.pathname === '/api/v1/tts') {
      const body = await readBody(req, 10_000);
      const text = String(body.text || '').trim();
      const accent = body.dialect === 'hailu' ? 'hailu' : 'sixian';
      if (!text || text.length > 100) return sendJson(res, 400, { error: '請輸入 1 到 100 字的客語句子。' });
      try {
        const audio = await synthesizeHakka(text, accent);
        res.writeHead(200, { 'content-type': 'audio/wav', 'cache-control': 'no-store', 'x-hakka-pinyin': encodeURIComponent(audio.pinyin) });
        return res.end(audio.bytes);
      } catch (error) {
        console.error('[hakka-tts]', error.message);
        return sendJson(res, 502, { error: '客語語音服務暫時忙碌，請稍後再試。' });
      }
    }
    if (req.method === 'POST' && url.pathname === '/api/v1/ai/converse') {
      const body = await readBody(req);
      const message = String(body.message || '').trim().slice(0, 500);
      const scenario = String(body.scenario || '職場閒聊').slice(0, 80);
      if (!message) return sendJson(res, 400, { error: '請輸入一句客語或中文，再開始練習。' });
      if (process.env.AI_PROVIDER === 'gemini') {
        const reply = await geminiReply(message, scenario);
        return sendJson(res, 200, { reply, score: 82, feedback: '語氣自然，試著把句尾放輕一點。', provider: 'gemini' });
      }
      return sendJson(res, 200, { reply: '做得䟘！𠊎聽著咧。你今晡日食麼个？', translation: '做得好！我有在聽。你今天吃了什麼？', score: 86, feedback: '很有勇氣開口！「食」字尾音再收短一些會更自然。', provider: 'mock' });
    }
    if (req.method === 'POST' && url.pathname === '/api/v1/progress') {
      const body = await readBody(req);
      return sendJson(res, 200, { ok: true, lessonId: body.lessonId || null, points: 20, message: '學習進度已記錄（示範模式）。' });
    }
    if (req.method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' });

    const requested = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
    const file = resolve(publicDir, `.${requested}`);
    if (!file.startsWith(publicDir + sep)) return sendJson(res, 403, { error: 'Forbidden' });
    const data = await readFile(file);
    const type = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' }[extname(file)] || 'application/octet-stream';
    res.writeHead(200, { 'content-type': type, 'x-content-type-options': 'nosniff' });
    res.end(data);
  } catch (error) {
    if (error.message === 'REQUEST_TOO_LARGE') return sendJson(res, 413, { error: '請求內容過大。' });
    if (error instanceof SyntaxError) return sendJson(res, 400, { error: '請求格式必須是有效的 JSON。' });
    console.error('[server]', error.message);
    return sendJson(res, 500, { error: error.message || '伺服器發生錯誤。' });
  }
});

server.listen(port, '0.0.0.0', () => console.log(`客語微光已啟動：http://localhost:${port}`));
