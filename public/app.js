const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const state = { scenario: '職場閒聊', lessons: [], spots: [] };
let toastTimer;

function toast(message) {
  const el = $('#toast'); el.textContent = message; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

function navigate(view) {
  const known = ['home', 'learn', 'practice', 'map', 'profile'];
  if (!known.includes(view)) view = 'home';
  $$('.view').forEach(el => el.classList.toggle('active', el.id === `view-${view}`));
  $$('.nav-item[data-view]').forEach(el => el.classList.toggle('active', el.dataset.view === view));
  const titles = { home: '今日首頁', learn: '微學習', practice: 'AI 對練', map: '客家地圖', profile: '學習紀錄' };
  $('#crumb-title').textContent = titles[view];
  history.replaceState(null, '', `#${view}`);
}

const weekdays = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const today = new Date();
$('#today-label').textContent = `${weekdays[today.getDay()]}, ${today.getMonth() + 1}月 ${String(today.getDate()).padStart(2, '0')} 日`;

async function api(path, options) {
  const response = await fetch(path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || '連線發生問題，請稍後再試。');
  return data;
}

async function loadLessons() {
  try {
    const data = await api('/api/v1/lessons/daily'); state.lessons = data.lessons;
    $('#lesson-list').innerHTML = state.lessons.map((lesson, i) => `<article class="lesson-card"><div class="lesson-art">${['☕','✿','⌂'][i % 3]}</div><div><span class="lesson-category">${escapeHtml(lesson.category)} · ${escapeHtml(lesson.dialect)}</span><h3>${escapeHtml(lesson.title)}</h3><div class="lesson-meta"><span>◷ ${escapeHtml(lesson.duration)}</span><span>${escapeHtml(lesson.level)}</span></div><div class="lesson-phrase">${escapeHtml(lesson.phrase)} <button class="phrase-audio" data-action="speak" data-text="${escapeHtml(lesson.phrase)}" aria-label="播放${escapeHtml(lesson.title)}客語">♫</button></div></div><button class="lesson-start" data-lesson="${escapeHtml(lesson.id)}">開始練習　↗</button></article>`).join('');
  } catch (error) { toast(error.message); }
}

async function loadSpots() {
  try {
    const data = await api('/api/v1/spots/nearby'); state.spots = data.spots;
    $('#spot-list').innerHTML = state.spots.map((spot, i) => `<article class="spot-row"><div class="spot-icon">${['⌂','♨','◉'][i % 3]}</div><div><h4>${spot.name}</h4><p>${spot.description}</p><div class="spot-meta"><span class="spot-badge">${spot.badge}</span><span class="spot-distance">${spot.distance} m</span></div></div></article>`).join('');
    $('#map-pins').innerHTML = state.spots.map((spot, i) => `<button class="map-pin pin-${i+1}" style="left:${spot.x}%;top:${spot.y}%" title="${spot.name}" aria-label="${spot.name}"><span>${i+1}</span></button>`).join('');
  } catch (error) { toast(error.message); }
}

async function sendMessage(text) {
  const clean = text.trim(); if (!clean) return;
  const messages = $('#chat-messages');
  messages.insertAdjacentHTML('beforeend', `<div class="message-row user-message"><div><div class="bubble">${escapeHtml(clean)}</div><span class="message-time">你 · 剛剛</span></div></div>`);
  $('#chat-input').value = ''; messages.scrollTop = messages.scrollHeight;
  try {
    const result = await api('/api/v1/ai/converse', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: clean, scenario: state.scenario }) });
    messages.insertAdjacentHTML('beforeend', `<div class="message-row ai-message"><div class="chat-avatar small">禾</div><div><div class="bubble">${escapeHtml(result.reply)}<small>${escapeHtml(result.feedback || result.translation || '')}</small></div><span class="message-time">阿禾 · 發音參考 ${result.score}%</span></div></div>`);
  } catch (error) { messages.insertAdjacentHTML('beforeend', `<div class="message-row ai-message"><div class="chat-avatar small">禾</div><div><div class="bubble">${escapeHtml(error.message)}</div></div></div>`); }
  messages.scrollTop = messages.scrollHeight;
}

function escapeHtml(value) { return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]); }

async function playHakkaSpeech(text, button) {
  const clean = String(text || '').trim();
  if (!clean) return toast('這句還沒有客語語音。');
  const oldLabel = button?.getAttribute('aria-label');
  if (button) { button.disabled = true; button.classList.add('is-loading'); }
  toast('正在準備四縣腔語音…');
  try {
    const response = await fetch('/api/v1/tts', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: clean, dialect: 'sixian' })
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || '客語語音暫時無法播放。');
    }
    const audioUrl = URL.createObjectURL(await response.blob());
    const audio = new Audio(audioUrl);
    audio.addEventListener('ended', () => URL.revokeObjectURL(audioUrl), { once: true });
    audio.addEventListener('error', () => URL.revokeObjectURL(audioUrl), { once: true });
    await audio.play();
    toast('四縣腔語音播放中　♫');
  } catch (error) {
    toast(error.message || '客語語音服務忙碌，請稍後再試。');
  } finally {
    if (button) { button.disabled = false; button.classList.remove('is-loading'); if (oldLabel) button.setAttribute('aria-label', oldLabel); }
  }
}

document.addEventListener('click', async event => {
  const viewLink = event.target.closest('[data-view]');
  if (viewLink) { event.preventDefault(); navigate(viewLink.dataset.view); return; }
  const action = event.target.closest('[data-action]')?.dataset.action;
  if (action === 'start-lesson') { navigate('learn'); return; }
  if (action === 'speak') { await playHakkaSpeech(event.target.closest('[data-action="speak"]')?.dataset.text, event.target.closest('[data-action="speak"]')); return; }
  if (action === 'mic') { toast('語音輸入會在下一階段串接裝置麥克風。'); return; }
  if (action === 'meetup') { toast('本週客語小聚：週四 18:30 · 大安客語交換角'); return; }
  const lesson = event.target.closest('[data-lesson]');
  if (lesson) {
    const selected = state.lessons.find(item => item.id === lesson.dataset.lesson);
    if (!selected) return;
    lesson.textContent = '練習中…';
    toast(`${selected.phrase}　${selected.pinyin}`);
    try { await api('/api/v1/progress', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ lessonId: selected.id }) }); } catch {}
    setTimeout(() => { lesson.textContent = '再練一次　↗'; toast('太好了！完成一堂微學習，獲得 20 點微光。'); }, 900);
    return;
  }
  if (event.target.closest('.save-phrase')) { event.target.closest('.save-phrase').textContent = '♥'; toast('已收藏到詞卡'); return; }
  const scenario = event.target.closest('[data-scenario]');
  if (scenario) { state.scenario = scenario.dataset.scenario; $$('.scenario').forEach(el => el.classList.toggle('active', el === scenario)); }
  if (event.target.closest('.filter-pill')) { $$('.filter-pill').forEach(el => el.classList.toggle('active', el === event.target.closest('.filter-pill'))); }
});

$('#chat-form').addEventListener('submit', event => { event.preventDefault(); sendMessage($('#chat-input').value); });
window.addEventListener('popstate', () => navigate(location.hash.slice(1)));
navigate(location.hash.slice(1) || 'home');
loadLessons(); loadSpots();
