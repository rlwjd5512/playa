'use strict';
const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
const icons = {
  disc: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M7 6.5a7 7 0 0 0-2 4M17 17.5a7 7 0 0 0 2-4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  layers: '<path d="m12 3 10 5-10 5L2 8l10-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  play: '<path d="m8 5 11 7-11 7V5Z"/>',
  pause: '<path d="M7 5h3v14H7zM14 5h3v14h-3z"/>',
  shuffle: '<path d="M3 6h3c4 0 8 12 12 12h3M18 15l3 3-3 3M3 18h3c1.8 0 3.6-2.5 5.3-5M14 8.5C15.4 7 16.7 6 18 6h3M18 3l3 3-3 3"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  'list-music': '<path d="M3 5h18M3 10h11M3 15h7M18 10v8"/><ellipse cx="15.5" cy="18" rx="2.5" ry="2"/>',
  music: '<path d="M9 18V5l12-2v13M9 8l12-2"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="18" cy="16" rx="3" ry="2.5"/>',
  'skip-back': '<path d="M5 5v14M19 5 8 12l11 7V5Z"/>',
  'skip-forward': '<path d="M19 5v14M5 5l11 7-11 7V5Z"/>',
  repeat: '<path d="m17 2 4 4-4 4M3 11V8a2 2 0 0 1 2-2h16M7 22l-4-4 4-4m14-1v3a2 2 0 0 1-2 2H3"/>',
  'repeat-one': '<path d="m17 2 4 4-4 4M3 11V8a2 2 0 0 1 2-2h16M7 22l-4-4 4-4m14-1v3a2 2 0 0 1-2 2H3M11 10l2-1v6"/>',
  volume: '<path d="m11 4-6 5H2v6h3l6 5V4ZM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  muted: '<path d="m11 4-6 5H2v6h3l6 5V4ZM16 9l6 6m0-6-6 6"/>',
  x: '<path d="m6 6 12 12M6 18 18 6"/>'
};
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name] || icons.music}</svg>`;
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
$$('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); });

const state = { library: { tracks: [], playlists: [] }, view: 'all', query: '', sort: 'curated', currentId: null, queue: [], shuffle: false, repeat: 0 };
const audio = $('#audio');
let toastTimer;
function toast(message, error = false) {
  clearTimeout(toastTimer);
  const el = $('#toast'); el.textContent = message; el.classList.toggle('error', error); el.hidden = false;
  toastTimer = setTimeout(() => { el.hidden = true; }, error ? 6500 : 3500);
}
function formatTime(seconds) { if (!Number.isFinite(seconds) || seconds < 0) return '0:00'; return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`; }
function currentTrack() { return state.library.tracks.find(t => t.id === state.currentId); }
function currentPlaylist() { return state.library.playlists.find(p => p.id === state.view); }
function coverImage(track) { return track?.artwork ? `<img src="${escapeHtml(track.artwork)}" alt="" loading="lazy">` : ''; }
function cover(track) { return `<span class="cover theme-${Number(track.theme) || 0}${track.artwork ? ' has-artwork' : ''}" aria-hidden="true">${coverImage(track)}</span>`; }
function visibleTracks() {
  let tracks = [...state.library.tracks];
  if (!['all', 'recent', 'playlists'].includes(state.view)) tracks = tracks.filter(t => t.playlistIds.includes(state.view));
  if (state.query) {
    const q = state.query.toLocaleLowerCase();
    tracks = tracks.filter(t => `${t.title} ${t.artist} ${t.album}`.toLocaleLowerCase().includes(q));
  }
  if (state.sort === 'newest' || (state.view === 'recent' && state.sort === 'curated')) tracks.sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  if (state.sort === 'title' || state.sort === 'artist') tracks.sort((a, b) => a[state.sort].localeCompare(b[state.sort], 'ko'));
  return tracks;
}
function render() {
  $('#room-title').textContent = state.library.title;
  $('#room-description').textContent = state.library.description;
  document.title = '승최 Play';
  $$('.nav-item').forEach(el => { el.classList.toggle('active', el.dataset.view === state.view); el.setAttribute('aria-current', el.dataset.view === state.view ? 'page' : 'false'); });
  const labels = { all: '전체 트랙', recent: '새로 들어온 놈들', playlists: '플레이리스트' };
  $('#breadcrumb-current').textContent = labels[state.view] || currentPlaylist()?.title || '전체 트랙';
  $('#sidebar-playlists').innerHTML = state.library.playlists.length ? state.library.playlists.map(p => `<button class="playlist-nav ${p.id === state.view ? 'active' : ''}" data-playlist="${escapeHtml(p.id)}" ${p.id === state.view ? 'aria-current="page"' : ''}><span class="playlist-dot"></span><span>${escapeHtml(p.title)}</span></button>`).join('') : '<p class="sidebar-hint">목록은 아직 없다.<br>전체 트랙부터 확인해.</p>';
  renderCollections(); renderTracks(); updatePlayer(); renderQueue();
}
function renderCollections() {
  $('#collection-section').hidden = !(state.view === 'playlists' || (state.view === 'all' && state.library.playlists.length && !state.query));
  $('#playlist-count').textContent = state.library.playlists.length;
  $('#playlist-grid').innerHTML = state.library.playlists.length ? state.library.playlists.map(p => {
    const count = state.library.tracks.filter(t => t.playlistIds.includes(p.id)).length;
    return `<button class="playlist-card" data-playlist="${escapeHtml(p.id)}">${cover(p)}<div><strong>${escapeHtml(p.title)}</strong><small>${count} TRACKS · PLAYLIST ↗</small></div></button>`;
  }).join('') : '<div class="empty-state"><h3>플레이리스트는 아직 없다.</h3><p>전체 트랙에서 골라. 선택지는 거기 있다.</p></div>';
}
function renderTracks() {
  const tracks = visibleTracks(), playlist = currentPlaylist();
  $('#section-title').textContent = state.query ? '검색 결과' : playlist?.title || (state.view === 'recent' ? '새로 들어온 놈들' : '전체 트랙');
  $('#section-eyebrow').textContent = state.query ? 'SEARCH THE TRACKS' : playlist ? 'THE PLAYLIST' : state.view === 'recent' ? 'NEW ARRIVALS' : 'THE TRACKS';
  $('#track-count').textContent = tracks.length;
  $('#playlist-description').textContent = playlist?.description || '';
  $('#playlist-description').hidden = !playlist?.description;
  $('#hero').hidden = state.view !== 'all' || Boolean(state.query);
  const seconds = tracks.reduce((total, track) => total + (track.duration || 0), 0);
  $('#library-summary').textContent = `${tracks.length} TRACKS${seconds ? ` · ${Math.round(seconds / 60)} MIN` : ' · STAND BY'}`;
  $('#track-list').innerHTML = tracks.length ? tracks.map((track, index) => {
    const current = track.id === state.currentId;
    return `<div class="track-row ${current ? 'current' : ''}">
      <button class="track-number" data-play="${escapeHtml(track.id)}" aria-label="${escapeHtml(track.title)} ${current && !audio.paused ? '일시정지' : '재생'}"><span class="row-index">${current ? `<span class="playing-bars ${audio.paused ? 'paused' : ''}"><i></i><i></i><i></i></span>` : String(index + 1).padStart(2, '0')}</span><span class="row-play">${icon(current && !audio.paused ? 'pause' : 'play')}</span></button>
      <button class="track-main" data-play="${escapeHtml(track.id)}" aria-label="${escapeHtml(track.title)} — ${escapeHtml(track.artist)} ${current && !audio.paused ? '일시정지' : '재생'}">${cover(track)}<span class="track-text"><span class="track-title">${escapeHtml(track.title)}</span><span class="track-artist">${escapeHtml(track.artist)}</span></span></button>
      <span class="track-album album-column">${escapeHtml(track.album || '—')}</span><span class="track-time">${track.duration ? formatTime(track.duration) : '—:—'}</span><span></span></div>`;
  }).join('') : `<div class="empty-state"><span class="empty-disc">${icon(state.query ? 'search' : 'disc')}</span><h3>${state.query ? '그런 곡은 없다. 다시 쳐.' : playlist ? '목록만 있고 곡이 없군.' : '아직 올라온 곡이 없다.'}</h3><p>${state.query ? '곡 제목, 아티스트, 앨범. 셋 중 하나로 찾아.' : '승최가 파일을 올리면 여기에 뜬다.\n그때 재생 눌러.'}</p>${state.query ? '<button class="text-button" data-action="clear-search">검색 지우기</button>' : ''}</div>`;
  $('#hero-play').disabled = !tracks.length;
  $('#hero-shuffle').disabled = !tracks.length;
}
function setView(view) { state.view = view; state.query = ''; $('#search').value = ''; render(); }
function updateTime() {
  const duration = state.currentId ? (Number.isFinite(audio.duration) ? audio.duration : currentTrack()?.duration || 0) : 0;
  $('#elapsed').textContent = formatTime(audio.currentTime);
  $('#duration').textContent = formatTime(duration);
  $('#seek').value = duration ? audio.currentTime / duration * 100 : 0;
  $('#listening-elapsed').textContent = formatTime(audio.currentTime);
  $('#listening-duration').textContent = formatTime(duration);
  $('#listening-seek').value = $('#seek').value;
}
function updatePlayer() {
  const track = currentTrack();
  $('#now-title').textContent = track?.title || '멍 때리지 말고 곡 골라.';
  $('#now-artist').textContent = track?.artist || '재생 버튼은 장식이 아니다.';
  $('#player-cover').className = `cover player-cover theme-${track?.theme || 0}${track?.artwork ? ' has-artwork' : ''}`;
  $('#player-cover').innerHTML = track ? coverImage(track) : icon('music');
  $('#player-cover').disabled = !track;
  $('#play-toggle').innerHTML = icon(audio.paused ? 'play' : 'pause');
  $('#play-toggle').setAttribute('aria-label', audio.paused ? '재생' : '일시정지');
  $('#shuffle').classList.toggle('on', state.shuffle); $('#shuffle').setAttribute('aria-pressed', String(state.shuffle));
  $('#shuffle').setAttribute('aria-label', `셔플 ${state.shuffle ? '끄기' : '켜기'}`);
  $('#repeat').classList.toggle('on', state.repeat > 0); $('#repeat').setAttribute('aria-pressed', String(state.repeat > 0));
  $('#repeat').setAttribute('aria-label', ['반복 안 함', '전체 반복', '한 곡 반복'][state.repeat]);
  $('#repeat').innerHTML = icon(state.repeat === 2 ? 'repeat-one' : 'repeat');
  $('#mute').innerHTML = icon(audio.muted || !audio.volume ? 'muted' : 'volume');
  $('#mute').setAttribute('aria-label', audio.muted ? '음소거 해제' : '음소거');
  ['#play-toggle', '#previous', '#next'].forEach(id => { $(id).disabled = !state.library.tracks.length; });
  $('#seek').disabled = !track || !Number.isFinite(audio.duration);
  updateTime();
  updateListeningPanel();
}
function shuffled(ids) {
  const result = [...ids];
  for (let i = result.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [result[i], result[j]] = [result[j], result[i]]; }
  return result;
}
function createQueue(ids, firstId) { state.queue = state.shuffle ? [firstId, ...shuffled(ids.filter(id => id !== firstId))] : [...ids]; }
function mediaURL(track) {
  if (track.src) {
    const url = new URL(track.src);
    if (url.protocol !== 'https:') throw new Error('HTTPS 주소만 재생한다. 음원 주소 확인해.');
    return url.href;
  }
  if (!track.file || !track.file.startsWith('music/') || track.file.includes('\\') || track.file.split('/').includes('..')) throw new Error('음원 경로가 잘못됐다. 파일 목록 확인해.');
  return new URL(track.file.split('/').map(encodeURIComponent).join('/'), document.baseURI).href;
}
async function playTrack(id, resetQueue = false) {
  const track = state.library.tracks.find(t => t.id === id); if (!track) return;
  if (resetQueue) createQueue(visibleTracks().map(t => t.id), id);
  if (!state.queue.includes(id)) state.queue.push(id);
  try {
    if (state.currentId !== id) {
      const src = mediaURL(track);
      state.currentId = id; audio.src = src;
      updatePlayer(); renderTracks(); renderQueue();
      if ('mediaSession' in navigator && 'MediaMetadata' in window) navigator.mediaSession.metadata = new MediaMetadata({ title: track.title, artist: track.artist, album: track.album || '승최 Play', artwork: track.artwork ? [{ src: new URL(track.artwork, document.baseURI).href }] : [] });
    }
    await audio.play();
  } catch (error) { if (error.name !== 'AbortError') toast('재생 실패. 파일 주소나 브라우저 코덱 지원부터 확인해.', true); }
}
async function togglePlayback() {
  if (!state.currentId) {
    const tracks = visibleTracks(); if (!tracks.length) return toast('재생할 곡이 없다. 목록부터 확인해.');
    return playTrack((state.shuffle ? tracks[Math.floor(Math.random() * tracks.length)] : tracks[0]).id, true);
  }
  if (audio.paused) await playTrack(state.currentId); else audio.pause();
}
function advance(direction = 1, automatic = false) {
  if (!state.currentId) return togglePlayback();
  if (direction < 0 && audio.currentTime > 3) { audio.currentTime = 0; return; }
  if (automatic && state.repeat === 2) { audio.currentTime = 0; return playTrack(state.currentId); }
  const next = state.queue.indexOf(state.currentId) + direction;
  if (next >= 0 && next < state.queue.length) return playTrack(state.queue[next]);
  if (state.repeat === 1 && state.queue.length) { audio.currentTime = 0; return playTrack(state.queue[direction > 0 ? 0 : state.queue.length - 1]); }
  if (!automatic) toast(direction > 0 ? '마지막 곡이다. 더 듣겠다면 반복 켜.' : '첫 곡이다. 뒤에는 아무것도 없어.');
}
function renderQueue() {
  const ids = state.queue.slice(Math.max(0, state.queue.indexOf(state.currentId)));
  $('#queue-list').innerHTML = ids.length ? ids.map(id => {
    const track = state.library.tracks.find(t => t.id === id); if (!track) return '';
    return `<button class="queue-item ${id === state.currentId ? 'current' : ''}" data-queue-play="${escapeHtml(id)}">${cover(track)}<div><strong>${escapeHtml(track.title)}</strong><small>${escapeHtml(track.artist)}${id === state.currentId ? ' · 현재 트랙' : ''}</small></div></button>`;
  }).join('') : '<p class="queue-empty">대기열 비었다.<br>일단 곡 하나 틀어.</p>';
}
function closeQueue() { $('#queue-panel').hidden = true; $('#queue-toggle').setAttribute('aria-expanded', 'false'); }
document.addEventListener('click', event => {
  const play = event.target.closest('[data-play]');
  if (play) { if (state.currentId === play.dataset.play) togglePlayback(); else playTrack(play.dataset.play, true); return; }
  const queued = event.target.closest('[data-queue-play]'); if (queued) { playTrack(queued.dataset.queuePlay); return; }
  const playlist = event.target.closest('[data-playlist]'); if (playlist) { setView(playlist.dataset.playlist); return; }
  if (event.target.closest('[data-action="clear-search"]')) { state.query = ''; $('#search').value = ''; renderCollections(); renderTracks(); }
});
$$('[data-view]').forEach(button => { button.onclick = () => setView(button.dataset.view); });
$('#search').oninput = event => { state.query = event.target.value.trim(); renderCollections(); renderTracks(); };
$('#sort').onchange = event => { state.sort = event.target.value; renderTracks(); };
$('#hero-play').onclick = () => { const first = visibleTracks()[0]; if (first) playTrack(first.id, true); };
$('#hero-shuffle').onclick = () => { state.shuffle = true; const tracks = visibleTracks(); if (tracks.length) playTrack(tracks[Math.floor(Math.random() * tracks.length)].id, true); updatePlayer(); };
$('#play-toggle').onclick = togglePlayback;
$('#previous').onclick = () => advance(-1); $('#next').onclick = () => advance(1);
$('#shuffle').onclick = () => {
  state.shuffle = !state.shuffle;
  if (state.currentId) createQueue(state.shuffle ? state.queue : state.library.tracks.filter(t => state.queue.includes(t.id)).map(t => t.id), state.currentId);
  updatePlayer(); renderQueue();
};
$('#repeat').onclick = () => { state.repeat = (state.repeat + 1) % 3; updatePlayer(); toast(['반복 껐다.', '끝나면 처음부터 다시 간다.', '이 곡 하나만 계속 튼다.'][state.repeat]); };
$('#seek').oninput = event => { if (Number.isFinite(audio.duration)) audio.currentTime = Number(event.target.value) / 100 * audio.duration; };
try { const saved = localStorage.getItem('seungchoi-volume'); audio.volume = saved !== null && Number.isFinite(Number(saved)) ? Math.min(1, Math.max(0, Number(saved))) : .8; } catch { audio.volume = .8; }
$('#volume').value = audio.volume;
$('#volume').oninput = event => { audio.volume = Number(event.target.value); audio.muted = false; updatePlayer(); try { localStorage.setItem('seungchoi-volume', audio.volume); } catch {} };
$('#mute').onclick = () => { audio.muted = !audio.muted; updatePlayer(); };
$('#queue-toggle').onclick = () => { const panel = $('#queue-panel'); panel.hidden = !panel.hidden; $('#queue-toggle').setAttribute('aria-expanded', String(!panel.hidden)); renderQueue(); };
$('#queue-close').onclick = () => { closeQueue(); $('#queue-toggle').focus(); };

const artworkDialog = $('#artwork-dialog');
let panelCloseTimer;
function updateListeningPanel() {
  const track = currentTrack();
  $('#listening-title').textContent = track?.title || '곡을 골라.';
  $('#listening-artist').textContent = track?.artist || '';
  $('#listening-album').textContent = track?.album || '';
  const cover = $('#listening-cover');
  if (cover.dataset.track !== (track?.id || '')) {
    cover.dataset.track = track?.id || '';
    cover.className = 'listening-cover cover theme-' + (track?.theme || 0) + (track?.artwork ? ' has-artwork' : '');
    cover.innerHTML = coverImage(track) || icon('music');
    $('#listening-backdrop').style.backgroundImage = track?.artwork ? 'url(' + JSON.stringify(new URL(track.artwork, document.baseURI).href) + ')' : '';
  }
  for (const name of ['shuffle', 'previous', 'next', 'repeat', 'mute']) {
    const source = $('#' + name), target = $('#listening-' + name);
    target.innerHTML = source.innerHTML;
    target.setAttribute('aria-label', source.getAttribute('aria-label'));
    target.classList.toggle('on', source.classList.contains('on'));
    if (source.hasAttribute('aria-pressed')) target.setAttribute('aria-pressed', source.getAttribute('aria-pressed'));
    target.disabled = source.disabled;
  }
  $('#listening-play').innerHTML = icon(audio.paused ? 'play' : 'pause');
  $('#listening-play').setAttribute('aria-label', audio.paused ? '재생' : '일시정지');
  $('#listening-seek').disabled = $('#seek').disabled;
  $('#listening-volume').value = audio.volume;
}
function closeListeningPanel() {
  if (!artworkDialog.open || artworkDialog.classList.contains('closing')) return;
  artworkDialog.classList.add('closing');
  clearTimeout(panelCloseTimer);
  panelCloseTimer = setTimeout(() => artworkDialog.close(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 360);
}
$('#player-cover').onclick = () => {
  if (!currentTrack()) return;
  clearTimeout(panelCloseTimer);
  artworkDialog.classList.remove('closing');
  updateListeningPanel();
  closeQueue();
  document.body.style.overflow = 'hidden';
  artworkDialog.showModal();
};
$('#artwork-close').onclick = closeListeningPanel;
artworkDialog.addEventListener('cancel', event => { event.preventDefault(); closeListeningPanel(); });
artworkDialog.addEventListener('close', () => { document.body.style.overflow = ''; artworkDialog.classList.remove('closing'); $('#player-cover').focus(); });
for (const name of ['shuffle', 'previous', 'next', 'repeat', 'mute']) $('#listening-' + name).onclick = () => $('#' + name).click();
$('#listening-play').onclick = togglePlayback;
$('#listening-seek').oninput = event => { if (Number.isFinite(audio.duration)) { audio.currentTime = Number(event.target.value) / 100 * audio.duration; updateTime(); } };
$('#listening-volume').oninput = event => { $('#volume').value = event.target.value; $('#volume').dispatchEvent(new Event('input')); };
audio.addEventListener('volumechange', updatePlayer);

audio.addEventListener('timeupdate', updateTime);
audio.addEventListener('loadedmetadata', () => { const track = currentTrack(); if (track && Number.isFinite(audio.duration)) track.duration = audio.duration; updatePlayer(); renderTracks(); });
['play', 'pause'].forEach(name => audio.addEventListener(name, () => { updatePlayer(); renderTracks(); if ('mediaSession' in navigator) navigator.mediaSession.playbackState = audio.paused ? 'paused' : 'playing'; }));
audio.addEventListener('ended', () => advance(1, true));
audio.addEventListener('error', () => { if (state.currentId) toast('음원이 안 열린다. 파일이 빠졌거나 이 브라우저가 못 읽는 형식이다.', true); });
document.addEventListener('keydown', event => {
  if (artworkDialog.open) return;
  if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(document.activeElement.tagName)) return;
  if (event.key === '/') { event.preventDefault(); $('#search').focus(); }
  if (event.code === 'Space') { event.preventDefault(); togglePlayback(); }
  if (event.code === 'ArrowRight' && Number.isFinite(audio.duration)) { event.preventDefault(); audio.currentTime = Math.min(audio.duration, audio.currentTime + 5); }
  if (event.code === 'ArrowLeft' && state.currentId) { event.preventDefault(); audio.currentTime = Math.max(0, audio.currentTime - 5); }
  if (event.key === 'Escape') closeQueue();
});
if ('mediaSession' in navigator) {
  for (const [action, handler] of Object.entries({ play: () => state.currentId ? playTrack(state.currentId) : togglePlayback(), pause: () => audio.pause(), previoustrack: () => advance(-1), nexttrack: () => advance(1), seekto: details => { if (Number.isFinite(details.seekTime) && Number.isFinite(audio.duration)) audio.currentTime = Math.max(0, Math.min(details.seekTime, audio.duration)); } })) {
    try { navigator.mediaSession.setActionHandler(action, handler); } catch {}
  }
}
try {
  if (!window.PLAYLIST_LIBRARY || !Array.isArray(window.PLAYLIST_LIBRARY.tracks) || !Array.isArray(window.PLAYLIST_LIBRARY.playlists)) throw new Error('목록 파일이 없거나 깨졌다. 관리자에게 갱신하라고 해.');
  state.library = window.PLAYLIST_LIBRARY; render();
} catch (error) {
  $('#track-list').innerHTML = `<div class="empty-state"><h3>목록 로드 실패.</h3><p>${escapeHtml(error.message)}</p><button class="button outlined" id="retry">다시 불러오기</button></div>`;
  $('#retry').onclick = () => location.reload(); toast(error.message, true);
}

async function loadMissingDurations() {
  const pending = state.library.tracks.filter(track => !track.duration);
  async function worker() {
    while (pending.length) {
      const track = pending.shift();
      await new Promise(resolve => {
        const probe = new Audio();
        let timer;
        const done = () => { clearTimeout(timer); probe.onloadedmetadata = probe.onerror = null; probe.removeAttribute('src'); probe.load(); resolve(); };
        probe.preload = 'metadata';
        probe.onloadedmetadata = () => { if (Number.isFinite(probe.duration) && probe.duration > 0) { track.duration = probe.duration; renderTracks(); } done(); };
        probe.onerror = done;
        timer = setTimeout(done, 15000);
        try { probe.src = mediaURL(track); } catch { done(); }
      });
    }
  }
  await Promise.all([worker(), worker()]);
}
loadMissingDurations();
