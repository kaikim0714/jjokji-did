/*!
 * 족찌 다산본점 · 무료 클라우드 DID 공용 플레이어
 * ---------------------------------------------------------------
 * - 화면 구분: 주소의 ?screen=center|left|right 또는 페이지의 window.DID_SCREEN
 * - 동영상: 4:3 비율 유지(object-fit: contain), 배경 검정, 무음·자동·반복 재생
 * - 60초마다 config.json 폴링 → 버전/소스/배너 변경 시 페이드 전환
 * - 네트워크 오류 시 직전 화면·포스터 유지, 다시 연결되면 자동 복구
 * - 커서 2초 후 자동 숨김, 화면 더블클릭 = 전체화면 토글
 */
(function () {
  'use strict';

  var params = new URLSearchParams(window.location.search);
  var SCREEN = String(params.get('screen') || window.DID_SCREEN || 'center').toLowerCase();
  if (['center', 'left', 'right'].indexOf(SCREEN) === -1) SCREEN = 'center';

  var DEFAULT_POLL_MS = 60000;
  var MIN_POLL_MS = 15000;
  var FADE_MS = 600;
  var READY_FALLBACK_MS = 1800;
  var CURSOR_HIDE_MS = 2000;

  var state = {
    pollMs: DEFAULT_POLL_MS,
    pollTimer: null,
    appliedKey: '',
    front: null,
    layers: [],
    bannerKey: '',
    cursorTimer: null,
    config: null
  };

  /* ---------- 스타일 주입 (페이지에는 마크업만 있으면 됨) ---------- */
  var PLAYER_CSS = [
    'html,body{margin:0;padding:0;width:100%;height:100%;background:#000;overflow:hidden}',
    '#did-stage{position:fixed;inset:0;background:#000;overflow:hidden}',
    '.did-layer{position:absolute;inset:0;background:#000;opacity:0;transition:opacity ' + FADE_MS + 'ms ease;display:flex;align-items:center;justify-content:center}',
    '.did-layer.is-active{opacity:1}',
    '.did-poster{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000;display:block}',
    '.did-video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:transparent;display:block}',
    '.did-video::-webkit-media-controls{display:none!important}',
    '.did-video::-webkit-media-controls-enclosure{display:none!important}',
    'body.did-hide-cursor,body.did-hide-cursor *{cursor:none!important}',
    '.did-banner{position:fixed;left:0;right:0;bottom:0;z-index:50;display:none;align-items:center;overflow:hidden;height:56px;',
    '  font-family:"Pretendard","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif;font-weight:700;',
    '  font-size:clamp(18px,2.2vw,30px);letter-spacing:.01em;line-height:1;pointer-events:none}',
    '.did-banner.is-visible{display:flex}',
    '.did-banner.style-dark{background:rgba(8,8,8,.78);color:#fff}',
    '.did-banner.style-light{background:rgba(250,246,238,.9);color:#1b140d}',
    '.did-banner.style-accent{background:rgba(214,48,30,.9);color:#fff}',
    '.did-banner-track{display:flex;white-space:nowrap;padding:0 28px;align-items:center;min-height:56px}',
    '.did-banner:not(.is-scroll) .did-banner-track{width:100%;justify-content:center}',
    '.did-banner:not(.is-scroll) .did-banner-text + .did-banner-text{display:none}',
    '.did-banner:not(.is-scroll) .did-banner-text{padding-right:0}',
    '.did-banner.is-scroll .did-banner-track{width:max-content;animation:did-marquee 24s linear infinite}',
    '.did-banner-text{padding-right:96px}',
    '@keyframes did-marquee{from{transform:translateX(0)}to{transform:translateX(-50%)}}'
  ].join('\n');

  function injectStyle() {
    if (document.getElementById('did-player-style')) return;
    var style = document.createElement('style');
    style.id = 'did-player-style';
    style.textContent = PLAYER_CSS;
    document.head.appendChild(style);
  }

  /* ---------- DOM 준비 ---------- */
  var stage, bannerEl, bannerTrack, bannerSpans = [];

  function ensureDom() {
    stage = document.getElementById('did-stage');
    if (!stage) {
      stage = document.createElement('div');
      stage.id = 'did-stage';
      document.body.appendChild(stage);
    }
    bannerEl = document.getElementById('did-banner');
    if (!bannerEl) {
      bannerEl = document.createElement('div');
      bannerEl.id = 'did-banner';
      bannerEl.className = 'did-banner';
      bannerEl.setAttribute('aria-hidden', 'true');
      bannerTrack = document.createElement('div');
      bannerTrack.className = 'did-banner-track';
      for (var i = 0; i < 2; i++) {
        var s = document.createElement('span');
        s.className = 'did-banner-text';
        if (i === 1) s.setAttribute('aria-hidden', 'true');
        bannerTrack.appendChild(s);
        bannerSpans.push(s);
      }
      bannerEl.appendChild(bannerTrack);
      document.body.appendChild(bannerEl);
    } else {
      bannerTrack = bannerEl.querySelector('.did-banner-track');
      bannerSpans = Array.prototype.slice.call(bannerEl.querySelectorAll('.did-banner-text'));
    }
  }

  /* ---------- 미디어 레이어 ---------- */
  function withVersion(url, version) {
    if (!url) return url;
    if (version === undefined || version === null || version === '') return url;
    return url + (url.indexOf('?') === -1 ? '?' : '&') + 'v=' + encodeURIComponent(String(version));
  }

  function buildLayer(cfg, version) {
    var el = document.createElement('div');
    el.className = 'did-layer';

    var img = document.createElement('img');
    img.className = 'did-poster';
    img.alt = '';
    img.decoding = 'async';
    if (cfg.poster) img.src = withVersion(cfg.poster, version);
    el.appendChild(img);

    var layer = {
      el: el, img: img, video: null, cfg: cfg, version: version,
      attempt: 0, retryTimer: null, promoteTimer: null, promoted: false, dead: false, playTimer: null
    };

    if ((cfg.type || 'video') === 'video' && cfg.src) {
      var v = document.createElement('video');
      v.className = 'did-video';
      v.muted = true;
      v.defaultMuted = true;
      v.setAttribute('muted', '');
      v.loop = true;
      v.playsInline = true;
      v.setAttribute('playsinline', '');
      v.setAttribute('webkit-playsinline', '');
      v.autoplay = true;
      v.preload = 'auto';
      v.disablePictureInPicture = true;
      v.setAttribute('disablepictureinpicture', '');
      v.controls = false;
      if (cfg.poster) v.poster = withVersion(cfg.poster, version);
      v.style.objectFit = cfg.fit || 'contain';
      layer.video = v;

      v.addEventListener('loadeddata', function () { promote(layer); });
      v.addEventListener('canplay', function () { promote(layer); });
      v.addEventListener('playing', function () { promote(layer); });
      v.addEventListener('error', function () { onVideoError(layer); });

      v.src = withVersion(cfg.src, version);
      el.appendChild(v);
    } else if (cfg.type === 'image' && cfg.src) {
      img.src = withVersion(cfg.src, version);
    }
    return layer;
  }

  function startVideo(layer) {
    var v = layer.video;
    if (!v || layer.dead) return;
    try {
      var p = v.play();
      if (p && typeof p.catch === 'function') {
        p.catch(function () {
          // 자동재생이 막힌 경우: 화면을 한 번 터치/클릭하면 다시 재생 시도
          clearTimeout(layer.playTimer);
          layer.playTimer = setTimeout(function () {
            if (layer.dead || !layer.video) return;
            var again = layer.video.play();
            if (again && again.catch) again.catch(function () {});
          }, 1500);
        });
      }
    } catch (e) { /* ignore */ }
  }

  function reloadVideo(layer) {
    var v = layer.video;
    if (!v || layer.dead) return;
    layer.attempt++;
    var url = withVersion(layer.cfg.src, layer.version);
    url += (url.indexOf('?') === -1 ? '?' : '&') + 'r=' + layer.attempt + '&t=' + Date.now();
    v.src = url;
    try { v.load(); } catch (e) {}
    startVideo(layer);
  }

  function onVideoError(layer) {
    if (layer.dead) return;
    layer.attempt++;
    var delay = Math.min(15000, 3000 * layer.attempt);
    clearTimeout(layer.retryTimer);
    layer.retryTimer = setTimeout(function () {
      if (layer.dead) return;
      reloadVideo(layer);
    }, delay);
    // 첫 화면부터 실패한 경우에도 검게 두지 않고 포스터를 보여 준다
    if (!state.front) promote(layer);
  }

  function promote(layer) {
    if (layer.dead || layer.promoted) return;
    // 그 사이 더 새로운 설정이 들어왔으면 이 레이어는 폐기
    if (state.pending && layer !== state.pending) { destroyLayer(layer); return; }
    layer.promoted = true;
    clearTimeout(layer.promoteTimer);
    if (state.front === layer) { startVideo(layer); return; }

    var old = state.front;
    state.front = layer;
    if (state.pending === layer) state.pending = null;
    layer.el.classList.add('is-active');
    if (old) {
      old.el.classList.remove('is-active');
      setTimeout(function () { destroyLayer(old); }, FADE_MS + 120);
    }
    if (layer.video) startVideo(layer);
  }

  function destroyLayer(layer) {
    if (!layer || layer.dead) return;
    layer.dead = true;
    clearTimeout(layer.retryTimer);
    clearTimeout(layer.promoteTimer);
    clearTimeout(layer.playTimer);
    if (layer.video) {
      try { layer.video.pause(); } catch (e) {}
      try {
        layer.video.removeAttribute('src');
        layer.video.load();
      } catch (e) {}
    }
    if (layer.el && layer.el.parentNode) layer.el.parentNode.removeChild(layer.el);
    var idx = state.layers.indexOf(layer);
    if (idx !== -1) state.layers.splice(idx, 1);
  }

  function applyScreen(sc, version) {
    if (!sc || !sc.src) return;
    var fit = sc.fit || 'contain';
    var key = [version, sc.type || 'video', sc.src, sc.poster || '', fit].join('|');
    if (key === state.appliedKey) return;
    state.appliedKey = key;

    var cfg = { type: sc.type || 'video', src: sc.src, poster: sc.poster || '', fit: fit };
    var layer = buildLayer(cfg, version);
    state.pending = layer;
    // 아직 화면에 올라오지 못한 이전 대기 레이어는 정리
    state.layers.slice().forEach(function (l) {
      if (l !== state.front) destroyLayer(l);
    });
    state.layers.push(layer);
    stage.appendChild(layer.el);

    // 네트워크가 느려도 1.8초 뒤에는 포스터와 함께 화면을 올린다
    layer.promoteTimer = setTimeout(function () {
      if (!layer.dead && !layer.promoted) promote(layer);
    }, READY_FALLBACK_MS);

    if (layer.video) startVideo(layer);
    else if ((cfg.type || 'video') === 'image') promote(layer);
  }

  /* ---------- 하단 공지 배너 ---------- */
  function applyBanner(banner) {
    banner = banner || {};
    var text = (typeof banner.text === 'string') ? banner.text.trim() : '';
    var enabled = banner.enabled === true && text !== '';
    var style = ['dark', 'light', 'accent'].indexOf(banner.style) >= 0 ? banner.style : 'dark';
    var key = enabled ? (style + '|' + text) : 'off';
    if (key === state.bannerKey) return;
    state.bannerKey = key;

    if (!enabled) {
      bannerEl.className = 'did-banner';
      bannerEl.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('did-has-banner');
      return;
    }

    bannerEl.className = 'did-banner style-' + style + ' is-visible';
    bannerEl.setAttribute('aria-hidden', 'false');
    if (bannerSpans[0]) bannerSpans[0].textContent = text;
    if (bannerSpans[1]) bannerSpans[1].textContent = text;

    // 글자가 한 화면보다 길면 흐르는 티커로
    var wide = bannerSpans[0] ? bannerSpans[0].scrollWidth > (bannerEl.clientWidth - 48) : false;
    bannerEl.classList.toggle('is-scroll', wide);
  }

  /* ---------- 설정 적용 ---------- */
  function pickScreen(cfg, slot) {
    var screens = cfg && cfg.screens;
    if (screens && screens[slot] && screens[slot].src) return screens[slot];
    // screens 항목이 없으면 같은 슬롯의 프리셋으로 폴백
    var presets = cfg && cfg.presets;
    if (presets) {
      var keys = Object.keys(presets);
      for (var i = 0; i < keys.length; i++) {
        var p = presets[keys[i]];
        if (!p) continue;
        if ((slot === 'center' && p.slot === 'center') || (slot !== 'center' && p.slot === 'side')) {
          return { preset: keys[i], type: 'video', src: p.src, poster: p.poster, fit: 'contain' };
        }
      }
    }
    return null;
  }

  function applyConfig(cfg) {
    if (!cfg || typeof cfg !== 'object') return;
    state.config = cfg;

    var secs = Number(cfg.pollSeconds);
    if (isFinite(secs) && secs * 1000 >= MIN_POLL_MS) state.pollMs = Math.round(secs * 1000);

    var sc = pickScreen(cfg, SCREEN);
    if (sc) applyScreen(sc, cfg.version !== undefined ? cfg.version : '');
    applyBanner(cfg.banner);
  }

  /* ---------- 60초 폴링 ---------- */
  function schedulePoll() {
    clearTimeout(state.pollTimer);
    state.pollTimer = setTimeout(poll, state.pollMs);
  }

  function poll() {
    clearTimeout(state.pollTimer);
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var guard = setTimeout(function () { if (ctrl) ctrl.abort(); }, 10000);
    var opts = { cache: 'no-store' };
    if (ctrl) opts.signal = ctrl.signal;
    if (typeof fetch !== 'function') { schedulePoll(); return; }

    fetch('config.json?t=' + Date.now(), opts)
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (cfg) {
        clearTimeout(guard);
        applyConfig(cfg);
      })
      .catch(function (err) {
        clearTimeout(guard);
        // 실패해도 지금 화면 그대로 유지한다
        if (window.console && console.warn) console.warn('[DID] config.json 확인 실패 — 기존 화면 유지', err && err.message ? err.message : err);
      })
      .then(function () { schedulePoll(); });
  }

  /* ---------- 커서 자동 숨김 · 전체화면 ---------- */
  function wakeCursor() {
    document.body.classList.remove('did-hide-cursor');
    clearTimeout(state.cursorTimer);
    state.cursorTimer = setTimeout(function () {
      document.body.classList.add('did-hide-cursor');
    }, CURSOR_HIDE_MS);
  }

  function toggleFullscreen() {
    var doc = document;
    var el = doc.documentElement;
    if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
      var req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
      if (req) {
        try {
          var r = req.call(el);
          if (r && r.catch) r.catch(function () {});
        } catch (e) {}
      }
    } else {
      var exit = doc.exitFullscreen || doc.webkitExitFullscreen || doc.msExitFullscreen;
      if (exit) {
        try {
          var x = exit.call(doc);
          if (x && x.catch) x.catch(function () {});
        } catch (e) {}
      }
    }
  }

  function bindUi() {
    document.addEventListener('mousemove', wakeCursor, { passive: true });
    document.addEventListener('mousedown', wakeCursor, { passive: true });
    document.addEventListener('touchstart', function () {
      wakeCursor();
      retryFrontPlay();
    }, { passive: true });
    document.addEventListener('click', retryFrontPlay);
    document.addEventListener('dblclick', toggleFullscreen);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) {
        retryFrontPlay();
        poll();
      }
    });
    window.addEventListener('online', poll);
  }

  function retryFrontPlay() {
    if (state.front && state.front.video && !state.front.dead) startVideo(state.front);
  }

  /* ---------- 시작 ---------- */
  function init() {
    injectStyle();
    ensureDom();
    bindUi();
    wakeCursor();
    poll();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // 디버그·확인용 (앱에서는 쓰지 않음)
  window.__DID__ = {
    screen: SCREEN,
    get state() { return state; },
    poll: poll
  };
})();
