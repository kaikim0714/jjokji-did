/*!
 * 족찌 다산본점 · 무료 클라우드 DID 공용 플레이어
 * ---------------------------------------------------------------
 * - 구형 삼성 Tizen / WebKit 브라우저 호환: ES5 문법만 사용, URLSearchParams·fetch·Promise 없음
 * - CSS inset 대신 top/right/bottom/left 명시(구형 브라우저에서 레이아웃 0×0 방지)
 * - 화면 구분: 주소의 ?screen=center|left|right 또는 페이지의 window.DID_SCREEN
 * - 동영상: 원본 비율 유지(object-fit: contain — A·B·C 16:9 화면은 풀와이드, 4:3 이전 화면은 좌우 여백), 배경 검정, 무음·자동·반복 재생
 * - 포스터 JPG를 항상 먼저 띄우고, video가 실제로 재생(playing)되기 전까지 절대 가리지 않는다
 * - 60초마다 config.json 폴링(XHR) → 버전/소스/배너 변경 시 페이드 전환
 * - config.json·MP4 실패 시에도 기본 포스터 유지, 좌상단에 작은 오류 텍스트(디버깅용)
 * - 커서 2초 후 자동 숨김, 화면 더블클릭 = 전체화면 토글
 * - 하단 공지(v17): 뷰포트 높이(vh) 기준 — 배너 높이 14vh·글자 10.2vh(900)·line-height 14vh, 화면 높이로
 *   픽셀을 다시 계산해 3대 TV 해상도가 달라도 같은 비율. 상단 골드 구분선·진한 배경.
 *   CSS @keyframes/transform 을 쓰지 않고 setInterval(33ms) 로 left 픽셀을 직접 이동(무한 티커, innerWidth/12 px/s).
 *   글자색은 banner.color — white·gold·yellow·red·green 또는 #RRGGBB
 * - v19(캐시 버스팅·강제 적용): HTML 의 player.js 에 ?v=20270102-19 를 붙여 구형 TV 캐시 무효화.
 *   config.json 의 playerVersion 이 이 스크립트 PLAYER_VERSION 보다 크면 주소에 ?v=<playerVersion> 을 붙여
 *   자동 강제 새로고침(이미 그 v 가 URL 에 있으면 무한 루프 방지를 위해 다시 로드하지 않음).
 *   배너 색상·높이·글자 크기·굵기·줄높이는 bannerEl·trackEl·모든 항목에 인라인 스타일로 직접 주입(CSS 상속 의존 제거),
 *   뷰포트는 window.innerWidth/Height 와 documentElement.clientWidth/Height 중 큰 값으로 계산(구형 Tizen innerHeight 오작동 방지).
 *   v19: banner.size — normal(97px/69px) · large(151px/110px, 기본·생략) · xlarge(194px/143px) (1080p 기준).
 *   v19: banner.position — bottom(기본·생략, 하단) · middle(화면 정중앙 오버레이).
 * - v22: banner.screens — 공지를 띄울 화면 선택(예: ["left","center","right"]).
 *   배열이면 이 화면(window.DID_SCREEN, 주소 ?screen= 우선)이 그 안에 들어 있을 때만 배너를 표시하고,
 *   없으면 배너를 숨기고 티커를 정지한다. 값이 없거나 배열이 아니면 기존처럼 3대 모두 표시(하위 호환).
 */
(function () {
  'use strict';

  var PLAYER_VERSION = 20;

  /* ---------- 기본값( config.json 을 읽기 전·실패해도 포스터를 즉시 띄우기 위함) ---------- */
  var DEFAULT_SCREENS = {
    center: { type: 'video', src: 'media/b_v9_dark_16x9.mp4', poster: 'media/b_v9_dark_16x9.jpg', fit: 'contain' },
    left: { type: 'video', src: 'media/a_dark_10slides_16x9.mp4', poster: 'media/a_dark_10slides_16x9.jpg', fit: 'contain' },
    right: { type: 'video', src: 'media/c_luxury_black_gold_16x9.mp4', poster: 'media/c_luxury_black_gold_16x9.jpg', fit: 'contain' }
  };

  /* ---------- ES5 안전 유틸 ---------- */
  function parseQuery(search) {
    var out = {};
    var s = String(search || '');
    if (s.charAt(0) === '?') s = s.substring(1);
    if (!s) return out;
    var parts = s.split('&');
    for (var i = 0; i < parts.length; i++) {
      if (!parts[i]) continue;
      var eq = parts[i].indexOf('=');
      var k = eq === -1 ? parts[i] : parts[i].substring(0, eq);
      var v = eq === -1 ? '' : parts[i].substring(eq + 1);
      try { k = decodeURIComponent(k.replace(/\+/g, ' ')); } catch (e) {}
      try { v = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e2) {}
      out[k] = v;
    }
    return out;
  }

  function hasClass(el, c) {
    if (!el) return false;
    return (' ' + el.className + ' ').indexOf(' ' + c + ' ') !== -1;
  }
  function addClass(el, c) {
    if (el && !hasClass(el, c)) el.className = (el.className ? el.className + ' ' : '') + c;
  }
  function removeClass(el, c) {
    if (!el) return;
    el.className = (' ' + el.className + ' ').replace(' ' + c + ' ', ' ').replace(/^\s+|\s+$/g, '');
  }

  var passiveSupported = false;
  try {
    var testOpts = Object.defineProperty({}, 'passive', { get: function () { passiveSupported = true; } });
    window.addEventListener('did-passive-test', null, testOpts);
    window.removeEventListener('did-passive-test', null, testOpts);
  } catch (ePassive) {}

  function addEvt(target, type, fn, passive) {
    if (!target || !target.addEventListener) return;
    if (passive && passiveSupported) target.addEventListener(type, fn, { passive: true });
    else target.addEventListener(type, fn, false);
  }

  var objectFitSupported = (function () {
    try {
      var s = document.documentElement.style;
      return ('objectFit' in s) || ('object-fit' in s);
    } catch (e) { return false; }
  })();

  function requestJson(url, timeoutMs, done) {
    var xhr = null;
    try {
      if (window.XMLHttpRequest) xhr = new XMLHttpRequest();
      else if (window.ActiveXObject) xhr = new ActiveXObject('Microsoft.XMLHTTP');
    } catch (e) { xhr = null; }
    if (!xhr) { done(new Error('XMLHttpRequest unavailable')); return; }

    var finished = false;
    var guard = null;
    function finish(err, data) {
      if (finished) return;
      finished = true;
      clearTimeout(guard);
      try {
        xhr.onreadystatechange = null;
        xhr.onload = null;
        xhr.onerror = null;
        xhr.ontimeout = null;
      } catch (e) {}
      done(err, data);
    }
    try {
      xhr.open('GET', url, true);
      xhr.onreadystatechange = function () {
        if (xhr.readyState !== 4) return;
        var status = 0;
        try { status = xhr.status; } catch (e) {}
        if ((status >= 200 && status < 300) || (status === 0 && xhr.responseText)) {
          var data;
          try { data = JSON.parse(xhr.responseText); }
          catch (e2) { finish(new Error('JSON parse error')); return; }
          finish(null, data);
        } else {
          finish(new Error('HTTP ' + status));
        }
      };
      xhr.onerror = function () { finish(new Error('network error')); };
      xhr.ontimeout = function () { finish(new Error('timeout')); };
      try { xhr.timeout = timeoutMs || 10000; } catch (e3) {}
      // 구형 브라우저용 타임아웃 안전장치
      guard = setTimeout(function () {
        if (finished) return;
        try { xhr.abort(); } catch (e4) {}
        finish(new Error('timeout'));
      }, (timeoutMs || 10000) + 500);
      xhr.send(null);
    } catch (e5) {
      finish(e5);
    }
  }

  /* ---------- 화면 이름 ---------- */
  var params = parseQuery(window.location.search);
  var SCREEN = String(params.screen || window.DID_SCREEN || 'center').toLowerCase();
  if (SCREEN !== 'center' && SCREEN !== 'left' && SCREEN !== 'right') SCREEN = 'center';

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
    pending: null,
    layers: [],
    bannerKey: '',
    bannerAllowed: false,
    bannerScreen: '',
    bannerColor: '',
    bannerSize: 'large',
    bannerPosition: 'bottom',
    reloading: false,
    bannerCopies: 0,
    bannerUnit: 0,
    bannerTimer: null,
    bannerActive: false,
    bannerOffset: 0,
    bannerLeft: 0,
    bannerSpeed: 0,
    bannerLast: 0,
    bannerHeight: 0,
    bannerFont: 0,
    bannerGap: 0,
    cursorTimer: null,
    config: null
  };

  /* ---------- 스타일 주입 (페이지에는 마크업만 있으면 됨) ---------- */
  var PLAYER_CSS = [
    'html,body{margin:0;padding:0;width:100%;height:100%;background:#000;overflow:hidden}',
    '#did-stage{position:fixed;top:0;right:0;bottom:0;left:0;background:#000;overflow:hidden}',
    '.did-layer{position:absolute;top:0;right:0;bottom:0;left:0;background:#000;opacity:0;',
    '  -webkit-transition:opacity ' + FADE_MS + 'ms ease;transition:opacity ' + FADE_MS + 'ms ease}',
    '.did-layer.is-active{opacity:1}',
    '.did-poster{position:absolute;top:0;right:0;bottom:0;left:0;width:100%;height:100%;',
    '  -o-object-fit:contain;object-fit:contain;background:#000;display:block;z-index:1}',
    '.did-video{position:absolute;top:0;right:0;bottom:0;left:0;width:100%;height:100%;',
    '  -o-object-fit:contain;object-fit:contain;background:transparent;display:block;z-index:2;',
    '  opacity:0;-webkit-transition:opacity 250ms ease;transition:opacity 250ms ease}',
    '.did-video.is-playing{opacity:1}',
    '.did-video::-webkit-media-controls{display:none!important}',
    '.did-video::-webkit-media-controls-enclosure{display:none!important}',
    'body.did-hide-cursor,body.did-hide-cursor *{cursor:none!important}',
    '.did-banner{position:fixed;left:0;right:0;bottom:0;z-index:50;display:none;overflow:hidden;',
    '  height:14vh;line-height:14vh;white-space:nowrap;box-sizing:border-box;',
    '  border-top:2px solid rgba(240,198,116,0.55);',
    '  font-family:"Pretendard","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif;font-weight:900;',
    '  font-size:10.2vh;letter-spacing:.01em;pointer-events:none}',
    '.did-banner.is-visible{display:block}',
    '.did-banner.style-dark{background:rgba(0,0,0,.92);color:#FFFFFF}',
    '.did-banner.style-light{background:rgba(250,246,238,.94);color:#1b140d}',
    '.did-banner.style-accent{background:rgba(214,48,30,.92);color:#FFFFFF}',
    '.did-banner-track{position:absolute;top:0;left:0;display:block;white-space:nowrap;height:100%;',
    '  -webkit-transform:none;transform:none}',
    '.did-banner-text{display:inline-block;vertical-align:top;height:100%;padding-right:13vh;white-space:nowrap}',
    '#did-debug{position:fixed;top:4px;left:4px;z-index:99;display:none;max-width:60%;padding:3px 6px;',
    '  background:rgba(0,0,0,.55);color:#ffd24a;font:11px/1.35 monospace;white-space:pre-wrap;',
    '  pointer-events:none;border-radius:3px;text-align:left}'
  ].join('\n');

  function injectStyle() {
    if (document.getElementById('did-player-style')) return;
    var style = document.createElement('style');
    style.id = 'did-player-style';
    if (style.styleSheet) style.styleSheet.cssText = PLAYER_CSS; // 아주 구형 IE 대비
    else style.appendChild(document.createTextNode(PLAYER_CSS));
    (document.head || document.getElementsByTagName('head')[0] || document.body).appendChild(style);
  }

  /* ---------- 디버깅용 작은 오류 텍스트 ---------- */
  var debugEl = null;
  var debugItems = {};
  var debugOrder = [];

  function renderDebug() {
    if (!debugEl) return;
    var lines = [];
    for (var i = 0; i < debugOrder.length; i++) {
      var k = debugOrder[i];
      if (debugItems[k]) lines.push(debugItems[k]);
    }
    if (!lines.length) {
      debugEl.style.display = 'none';
      debugEl.textContent = '';
    } else {
      debugEl.textContent = lines.join('\n');
      debugEl.style.display = 'block';
    }
  }

  function showDebug(key, msg) {
    try {
      if (!debugItems[key]) debugOrder.push(key);
      debugItems[key] = String(msg || '');
      renderDebug();
    } catch (e) {}
  }

  function clearDebug(key) {
    try {
      if (!debugItems[key]) return;
      delete debugItems[key];
      renderDebug();
    } catch (e) {}
  }

  /* ---------- DOM 준비 ---------- */
  var stage, bannerEl, bannerTrack;

  function ensureDom() {
    stage = document.getElementById('did-stage');
    if (!stage) {
      stage = document.createElement('div');
      stage.id = 'did-stage';
      document.body.appendChild(stage);
    }

    debugEl = document.getElementById('did-debug');
    if (!debugEl) {
      debugEl = document.createElement('div');
      debugEl.id = 'did-debug';
      document.body.appendChild(debugEl);
    }

    bannerEl = document.getElementById('did-banner');
    if (!bannerEl) {
      bannerEl = document.createElement('div');
      bannerEl.id = 'did-banner';
      bannerEl.className = 'did-banner';
      bannerEl.setAttribute('aria-hidden', 'true');
      bannerTrack = document.createElement('div');
      bannerTrack.className = 'did-banner-track';
      bannerEl.appendChild(bannerTrack);
      document.body.appendChild(bannerEl);
    } else {
      bannerTrack = bannerEl.querySelector('.did-banner-track');
      if (!bannerTrack) {
        bannerTrack = document.createElement('div');
        bannerTrack.className = 'did-banner-track';
        bannerEl.appendChild(bannerTrack);
      }
    }
  }

  /* ---------- 미디어 레이어 ---------- */
  function withVersion(url, version) {
    if (!url) return url;
    if (version === undefined || version === null || version === '') return url;
    return url + (url.indexOf('?') === -1 ? '?' : '&') + 'v=' + encodeURIComponent(String(version));
  }

  // object-fit 미지원 구형 브라우저용 contain/cover 계산
  function applyContain(el, nw, nh, sw, sh, fit) {
    if (!el || !el.style) return;
    if (!nw || !nh || fit === 'fill') {
      el.style.left = '0px';
      el.style.top = '0px';
      el.style.right = 'auto';
      el.style.bottom = 'auto';
      el.style.width = '100%';
      el.style.height = '100%';
      return;
    }
    var scale = (fit === 'cover') ? Math.max(sw / nw, sh / nh) : Math.min(sw / nw, sh / nh);
    var w = Math.round(nw * scale);
    var h = Math.round(nh * scale);
    el.style.left = Math.round((sw - w) / 2) + 'px';
    el.style.top = Math.round((sh - h) / 2) + 'px';
    el.style.right = 'auto';
    el.style.bottom = 'auto';
    el.style.width = w + 'px';
    el.style.height = h + 'px';
  }

  function layoutLayer(layer) {
    if (objectFitSupported || !stage) return;
    if (!layer || layer.dead) return;
    var sw = stage.clientWidth || window.innerWidth || document.documentElement.clientWidth || 0;
    var sh = stage.clientHeight || window.innerHeight || document.documentElement.clientHeight || 0;
    if (!sw || !sh) return;
    var fit = layer.cfg.fit || 'contain';
    if (layer.img) {
      var iw = layer.img.naturalWidth || layer.img.width || 0;
      var ih = layer.img.naturalHeight || layer.img.height || 0;
      if (iw && ih) applyContain(layer.img, iw, ih, sw, sh, fit);
    }
    if (layer.video) {
      var vw = layer.video.videoWidth || 0;
      var vh = layer.video.videoHeight || 0;
      if (vw && vh) applyContain(layer.video, vw, vh, sw, sh, fit);
    }
  }

  function buildLayer(cfg, version) {
    var el = document.createElement('div');
    el.className = 'did-layer';

    var img = document.createElement('img');
    img.className = 'did-poster';
    img.alt = '';
    try { img.decoding = 'async'; } catch (eDec) {}

    var layer = {
      el: el, img: img, video: null, cfg: cfg, version: version,
      attempt: 0, retryTimer: null, promoteTimer: null, promoted: false, dead: false,
      playTimer: null, revealed: false
    };

    img.onload = function () {
      if (layer.dead) return;
      clearDebug('poster');
      layoutLayer(layer);
    };
    img.onerror = function () {
      if (layer.dead) return;
      // 포스터조차 없으면 video의 poster 속성/기본 배경이라도 유지
      showDebug('poster', 'poster load fail: ' + (cfg.poster || '(none)'));
    };
    if (cfg.poster) {
      img.src = withVersion(cfg.poster, version);
    }
    el.appendChild(img);

    if ((cfg.type || 'video') === 'video' && cfg.src) {
      var v = document.createElement('video');
      v.className = 'did-video';
      v.muted = true;
      v.defaultMuted = true;
      v.setAttribute('muted', '');
      v.loop = true;
      v.setAttribute('loop', '');
      v.playsInline = true;
      v.setAttribute('playsinline', '');
      v.setAttribute('webkit-playsinline', '');
      v.autoplay = true;
      v.setAttribute('autoplay', '');
      v.preload = 'auto';
      try { v.disablePictureInPicture = true; } catch (ePip) {}
      v.setAttribute('disablepictureinpicture', '');
      v.controls = false;
      if (cfg.poster) v.setAttribute('poster', withVersion(cfg.poster, version));
      try { v.style.objectFit = cfg.fit || 'contain'; } catch (eFit) {}
      layer.video = v;

      v.addEventListener('loadedmetadata', function () { layoutLayer(layer); });
      v.addEventListener('loadeddata', function () { layoutLayer(layer); promote(layer); });
      v.addEventListener('canplay', function () { promote(layer); });
      v.addEventListener('playing', function () { revealVideo(layer); });
      v.addEventListener('timeupdate', function () {
        if (layer.dead || layer.revealed) return;
        try {
          if (!v.paused && v.currentTime > 0) revealVideo(layer);
        } catch (eT) {}
      });
      v.addEventListener('error', function () { onVideoError(layer); });

      v.src = withVersion(cfg.src, version);
      el.appendChild(v);
    } else if (cfg.type === 'image' && cfg.src) {
      img.onload = function () {
        if (layer.dead) return;
        clearDebug('poster');
        layoutLayer(layer);
        promote(layer);
      };
      img.onerror = function () {
        showDebug('poster', 'image load fail: ' + cfg.src);
      };
      img.src = withVersion(cfg.src, version);
    }
    return layer;
  }

  // video가 실제로 프레임을 그리기 시작했을 때만 포스터 위로 드러낸다
  function revealVideo(layer) {
    if (layer.dead || !layer.video) return;
    layer.revealed = true;
    addClass(layer.video, 'is-playing');
    clearDebug('video');
    layoutLayer(layer);
  }

  function startVideo(layer) {
    var v = layer.video;
    if (!v || layer.dead) return;
    try {
      var p = v.play();
      if (p && typeof p.catch === 'function') {
        p.catch(function () {
          // 자동재생이 막힌 경우: 잠시 뒤 다시 재생 시도(화면 터치/클릭 시에도 재시도)
          clearTimeout(layer.playTimer);
          layer.playTimer = setTimeout(function () {
            if (layer.dead || !layer.video) return;
            try {
              var again = layer.video.play();
              if (again && again.catch) again.catch(function () {});
            } catch (e) {}
          }, 1500);
        });
      } else {
        // 구형 브라우저는 play() 실패를 알려주지 않으므로 잠시 뒤 상태를 확인해 재시도
        clearTimeout(layer.playTimer);
        layer.playTimer = setTimeout(function () {
          if (layer.dead || !layer.video) return;
          var el = layer.video;
          var paused = true;
          try { paused = el.paused; } catch (e2) {}
          if (paused) {
            try { el.play(); } catch (e3) {}
            if (paused && el.readyState === 0) onVideoError(layer);
          }
        }, 2500);
      }
    } catch (e) {
      onVideoError(layer);
    }
  }

  function reloadVideo(layer) {
    var v = layer.video;
    if (!v || layer.dead) return;
    layer.attempt++;
    var url = withVersion(layer.cfg.src, layer.version);
    url += (url.indexOf('?') === -1 ? '?' : '&') + 'r=' + layer.attempt + '&t=' + (new Date().getTime());
    try { v.src = url; } catch (e) {}
    try { v.load(); } catch (e2) {}
    startVideo(layer);
  }

  function onVideoError(layer) {
    if (layer.dead) return;
    // 실패하면 영상 레이어를 숨겨 아래의 포스터가 다시 선명하게 보이게 한다
    if (layer.video) {
      layer.revealed = false;
      removeClass(layer.video, 'is-playing');
    }
    layer.attempt++;
    var delay = Math.min(15000, 3000 * layer.attempt);
    clearTimeout(layer.retryTimer);
    layer.retryTimer = setTimeout(function () {
      if (layer.dead) return;
      reloadVideo(layer);
    }, delay);
    showDebug('video', 'video retry #' + layer.attempt + ': ' + layer.cfg.src);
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
    addClass(layer.el, 'is-active');
    if (old) {
      removeClass(old.el, 'is-active');
      setTimeout(function () { destroyLayer(old); }, FADE_MS + 120);
    }
    if (layer.video) startVideo(layer);
    layoutLayer(layer);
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
      } catch (e2) {}
    }
    if (layer.el && layer.el.parentNode) layer.el.parentNode.removeChild(layer.el);
    var idx = state.layers.indexOf(layer);
    if (idx !== -1) state.layers.splice(idx, 1);
    if (state.front === layer) state.front = null;
    if (state.pending === layer) state.pending = null;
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
  // 배너 글자색 옵션 (banner.color) — 이름 또는 #RRGGBB 직접 지정
  var BANNER_COLORS = {
    white: '#FFFFFF',
    gold: '#F0C674',
    yellow: '#FFE14D',
    red: '#FF5A5A',
    green: '#7CFF8B'
  };
  // v17: 뷰포트 높이(vh) 기준 비율 — TV 3대의 해상도·뷰포트가 달라도 같은 비율로 보이게 함
  // v19: banner.size — normal / large(기본·생략) / xlarge
  var BANNER_SIZES = {
    normal: { h: 0.09, f: 0.064 },   // 1080p 97px 바 / 69px 글자
    large: { h: 0.14, f: 0.102 },    // 1080p 151px 바 / 110px 글자
    xlarge: { h: 0.18, f: 0.132 }    // 1080p 194px 바 / 143px 글자
  };
  var BANNER_DEFAULT_SIZE = 'large';
  var BANNER_GAP_RATIO = 0.13;   // 문구 사이 간격 = 화면 높이의 13% (1080p 약 140px)
  var BANNER_TRAVEL_S = 12;      // 화면 폭을 가로질러 지나가는 시간(초) → 속도 = innerWidth / 12 px/s
  var BANNER_TICK_MS = 33;       // 약 30fps
  var BANNER_MAX_COPIES = 20;    // 트랙에 붙이는 문구 최대 개수

  function resolveBannerColor(c) {
    if (typeof c !== 'string') return '';
    var v = c.replace(/^\s+|\s+$/g, '');
    if (!v) return '';
    var named = BANNER_COLORS[v.toLowerCase()];
    if (named) return named;
    if (/^#[0-9a-fA-F]{6}$/.test(v)) return v.toUpperCase();
    if (/^#[0-9a-fA-F]{3}$/.test(v)) {
      var a = v.charAt(1), b = v.charAt(2), d = v.charAt(3);
      return ('#' + a + a + b + b + d + d).toUpperCase();
    }
    return '';
  }

  // v19: 구형 Tizen 에서 innerHeight 가 0 이거나 작게 보고되는 경우를 대비해 documentElement 와 비교해 큰 값을 쓴다
  function viewportWidth() {
    var w = Math.max(window.innerWidth || 0, document.documentElement.clientWidth || 0);
    return w || 1920;
  }
  function viewportHeight() {
    var h = Math.max(window.innerHeight || 0, document.documentElement.clientHeight || 0);
    return h || 1080;
  }

  function resolveBannerSize(s) {
    if (typeof s !== 'string') return BANNER_DEFAULT_SIZE;
    var v = s.replace(/^\s+|\s+$/g, '').toLowerCase();
    if (v && BANNER_SIZES[v]) return v;
    return BANNER_DEFAULT_SIZE;
  }

  function resolveBannerPosition(p) {
    if (typeof p !== 'string') return 'bottom';
    var v = p.replace(/^\s+|\s+$/g, '').toLowerCase();
    if (v === 'middle') return 'middle';
    return 'bottom';
  }

  function defaultBannerColor(style) {
    return style === 'light' ? '#1B140D' : '#FFFFFF';
  }

  function makeBannerSpan(text, dup, gapPx, colorHex) {
    var s = document.createElement('span');
    s.className = 'did-banner-text did-banner-item';
    s.textContent = text;
    s.style.paddingRight = gapPx + 'px';
    s.style.color = colorHex || '#FFFFFF';
    s.style.fontWeight = '900';
    if (dup) s.setAttribute('aria-hidden', 'true');
    return s;
  }

  // v19: 모든 배너 항목에 글자 크기·줄높이·굵기·색상을 인라인으로 직접 주입 (CSS 상속 의존 제거)
  function paintBannerItems() {
    if (!bannerEl) return;
    var h = state.bannerHeight;
    var f = state.bannerFont;
    var c = state.bannerColor || '#FFFFFF';
    var els = bannerEl.querySelectorAll('.did-banner-item, .did-banner-text');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (h > 0) {
        el.style.height = h + 'px';
        el.style.lineHeight = h + 'px';
      }
      if (f > 0) el.style.fontSize = f + 'px';
      el.style.fontWeight = '900';
      el.style.color = c;
    }
  }

  // 화면 높이에서 배너 높이·글자 크기·간격을 픽셀로 계산해 직접 지정
  // (vh 를 무시하는 구형 삼성 TV 브라우저에서도 JS 가 px 로 다시 세팅 → 3대 모두 같은 비율)
  function sizeBanner() {
    var vh = viewportHeight();
    var sz = BANNER_SIZES[state.bannerSize] || BANNER_SIZES[BANNER_DEFAULT_SIZE];
    var h = Math.round(vh * sz.h);
    var f = Math.round(vh * sz.f);
    var gap = Math.round(vh * BANNER_GAP_RATIO);
    bannerEl.style.height = h + 'px';
    bannerEl.style.lineHeight = h + 'px';
    bannerEl.style.fontSize = f + 'px';
    bannerTrack.style.height = h + 'px';
    bannerTrack.style.lineHeight = h + 'px';
    bannerTrack.style.fontSize = f + 'px';
    state.bannerHeight = h;
    state.bannerFont = f;
    state.bannerGap = gap;
    layoutBannerPosition();
    paintBannerItems();
    return h;
  }

  // v19: banner.position — bottom(하단) 또는 middle(화면 정중앙) 로 배너 위치·구분선을 직접 지정
  function layoutBannerPosition() {
    if (!bannerEl) return;
    var vh = viewportHeight();
    var h = state.bannerHeight || 0;
    if (state.bannerPosition === 'middle') {
      bannerEl.style.bottom = 'auto';
      bannerEl.style.top = Math.round((vh - h) / 2) + 'px';
      bannerEl.style.borderTop = '2px solid rgba(240,198,116,0.65)';
      bannerEl.style.borderBottom = '2px solid rgba(240,198,116,0.65)';
    } else {
      bannerEl.style.top = 'auto';
      bannerEl.style.bottom = '0px';
      bannerEl.style.borderTop = '2px solid rgba(240,198,116,0.55)';
      bannerEl.style.borderBottom = 'none';
    }
  }

  function stopBannerTicker() {
    state.bannerActive = false;
    if (state.bannerTimer) {
      try { clearInterval(state.bannerTimer); } catch (e) {}
      state.bannerTimer = null;
    }
  }

  // 33ms 마다 left 픽셀을 직접 줄여 이동 — CSS 애니메이션·transform 없이 모든 스마트TV에서 움직임
  function bannerTick() {
    if (!state.bannerActive) return;
    var now = new Date().getTime();
    var dt = now - state.bannerLast;
    state.bannerLast = now;
    if (!(dt > 0)) dt = BANNER_TICK_MS;
    if (dt > 250) dt = BANNER_TICK_MS; // 백그라운드였다가 돌아온 경우 폭주 방지
    var unit = state.bannerUnit;
    if (!(unit > 0)) return;
    state.bannerOffset -= state.bannerSpeed * dt / 1000;
    while (state.bannerOffset <= -unit) state.bannerOffset += unit;
    var px = Math.round(state.bannerOffset);
    state.bannerLeft = px;
    bannerTrack.style.left = px + 'px';
  }

  function startBannerTicker() {
    stopBannerTicker();
    state.bannerActive = true;
    state.bannerLast = new Date().getTime();
    state.bannerTimer = setInterval(bannerTick, BANNER_TICK_MS);
    bannerTick();
  }

  // 문구를 화면 폭보다 넉넉히 이어 붙이고, left 가 문구 한 개 너비(unit)에 닿으면 0으로 되돌리는 무한 티커
  function buildBannerTrack(text) {
    stopBannerTicker();
    while (bannerTrack.firstChild) bannerTrack.removeChild(bannerTrack.firstChild);
    bannerTrack.style.left = '0px';

    sizeBanner();
    var gap = state.bannerGap;

    var colorHex = state.bannerColor || '#FFFFFF';
    var first = makeBannerSpan(text, false, gap, colorHex);
    bannerTrack.appendChild(first);
    var unit = first.offsetWidth || first.scrollWidth || 0;
    if (!unit || unit < 1) unit = (gap + 100);

    var view = viewportWidth();
    var copies = 1 + Math.ceil(view / unit); // 전체 트랙 너비가 unit + 화면 폭 이상 되도록
    if (copies < 2) copies = 2;
    if (copies > BANNER_MAX_COPIES) copies = BANNER_MAX_COPIES;

    for (var i = 1; i < copies; i++) bannerTrack.appendChild(makeBannerSpan(text, true, gap, colorHex));
    paintBannerItems();

    state.bannerUnit = unit;
    state.bannerCopies = copies;
    state.bannerOffset = 0;
    state.bannerLeft = 0;
    state.bannerSpeed = view / BANNER_TRAVEL_S; // px/초 — 1920이면 160px/s

    startBannerTicker();
  }

  // v22: banner.screens — 이 화면에 공지를 띄울지 결정
  //  · 배열이면 현재 화면이 들어 있을 때만 허용, 비어 있으면 어디에도 표시하지 않음
  //  · 없거나 배열이 아니면 3대 모두 표시(하위 호환)
  function isBannerAllowedForScreen(screens, screenId) {
    if (Object.prototype.toString.call(screens) !== '[object Array]') return true;
    var want = String(screenId || '').toLowerCase();
    for (var i = 0; i < screens.length; i++) {
      if (String(screens[i] || '').toLowerCase() === want) return true;
    }
    return false;
  }

  function applyBanner(banner) {
    banner = banner || {};
    var text = (typeof banner.text === 'string') ? banner.text.replace(/^\s+|\s+$/g, '') : '';
    var enabled = banner.enabled === true && text !== '';
    var style = (banner.style === 'light' || banner.style === 'accent') ? banner.style : 'dark';
    var colorHex = resolveBannerColor(banner.color);
    var finalColor = colorHex || defaultBannerColor(style);
    var size = resolveBannerSize(banner.size);
    var pos = resolveBannerPosition(banner.position);
    // v22: 이 화면이 banner.screens 에 들어 있을 때만 배너 표시
    var screenId = window.DID_SCREEN || 'center';
    if (params.screen) screenId = SCREEN; // 주소 ?screen= 이 있으면 그 화면 기준
    screenId = String(screenId).toLowerCase();
    var allowed = isBannerAllowedForScreen(banner.screens, screenId);
    state.bannerScreen = screenId;
    state.bannerAllowed = allowed;
    enabled = enabled && allowed;
    // v19: 스타일·색상·크기·위치·문구·켜짐 상태가 모두 키에 들어가 하나만 바뀌어도 즉시 다시 그린다
    // v22: 화면 허용 여부(allowed ? '1' : '0')도 키에 포함 — 리모컨에서 화면을 껐다 켜면 즉시 반영
    var key = (enabled ? 'on' : 'off') + '|' + (allowed ? '1' : '0') + '|' + style + '|' + colorHex + '|' + size + '|' + pos + '|' + text;
    if (key === state.bannerKey) return;
    state.bannerKey = key;

    if (!enabled) {
      // 꺼짐·문구 없음·이 화면 표시 대상 아님 → 배너 숨기고 티커 타이머 정지
      stopBannerTicker();
      bannerEl.className = 'did-banner';
      bannerEl.style.display = 'none';
      bannerEl.style.color = '';
      if (bannerTrack) bannerTrack.style.color = '';
      state.bannerColor = '';
      bannerEl.setAttribute('aria-hidden', 'true');
      removeClass(document.body, 'did-has-banner');
      return;
    }

    bannerEl.style.display = '';
    bannerEl.className = 'did-banner style-' + style + ' is-visible';
    bannerEl.setAttribute('aria-hidden', 'false');
    state.bannerColor = finalColor;
    state.bannerSize = size;
    state.bannerPosition = pos;
    // v19: 색상을 CSS 클래스 상속에 맡기지 않고 배너·트랙·모든 항목에 #RRGGBB 로 직접 주입
    bannerEl.style.color = finalColor;
    if (bannerTrack) bannerTrack.style.color = finalColor;

    buildBannerTrack(text);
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
    if (state.reloading) return;
    state.config = cfg;

    // v19: config.json 의 playerVersion 이 이 플레이어보다 새로우면 캐시를 건너뛰고 강제 새로고침
    // (주소에 이미 같은 ?v=<playerVersion> 이 있으면 무한 루프 방지를 위해 다시 로드하지 않음)
    var cfgPv = Number(cfg.playerVersion);
    if (isFinite(cfgPv) && cfgPv > PLAYER_VERSION) {
      if (String(params.v || '') !== String(cfgPv)) {
        state.reloading = true;
        try {
          window.location.replace(window.location.pathname + '?v=' + cfgPv + '&t=' + (new Date().getTime()));
        } catch (eReload) {
          state.reloading = false;
        }
        return;
      }
    }

    var secs = Number(cfg.pollSeconds);
    if (isFinite(secs) && secs * 1000 >= MIN_POLL_MS) state.pollMs = Math.round(secs * 1000);

    var sc = pickScreen(cfg, SCREEN);
    if (sc) applyScreen(sc, cfg.version !== undefined ? cfg.version : '');
    applyBanner(cfg.banner);
  }

  /* ---------- 60초 폴링 (순수 XHR) ---------- */
  function schedulePoll() {
    clearTimeout(state.pollTimer);
    state.pollTimer = setTimeout(poll, state.pollMs);
  }

  var polling = false;
  function poll() {
    clearTimeout(state.pollTimer);
    if (polling) { schedulePoll(); return; }
    polling = true;
    requestJson('config.json?t=' + (new Date().getTime()), 10000, function (err, cfg) {
      polling = false;
      if (err) {
        // 실패해도 지금 화면(기본 포스터 포함) 그대로 유지한다
        showDebug('config', 'config.json fail: ' + (err.message || err));
        if (window.console && console.warn) console.warn('[DID] config.json 확인 실패 — 기존 화면 유지', err.message || err);
      } else {
        clearDebug('config');
        try { applyConfig(cfg); }
        catch (e) { showDebug('js', 'applyConfig error: ' + (e.message || e)); }
      }
      schedulePoll();
    });
  }

  /* ---------- 커서 자동 숨김 · 전체화면 ---------- */
  function wakeCursor() {
    removeClass(document.body, 'did-hide-cursor');
    clearTimeout(state.cursorTimer);
    state.cursorTimer = setTimeout(function () {
      addClass(document.body, 'did-hide-cursor');
    }, CURSOR_HIDE_MS);
  }

  function toggleFullscreen() {
    var doc = document;
    var el = doc.documentElement;
    try {
      if (!doc.fullscreenElement && !doc.webkitFullscreenElement && !doc.mozFullScreenElement && !doc.msFullscreenElement) {
        var req = el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen || el.msRequestFullscreen;
        if (req) {
          var r = req.call(el);
          if (r && r.catch) r.catch(function () {});
        }
      } else {
        var exit = doc.exitFullscreen || doc.webkitExitFullscreen || doc.mozCancelFullScreen || doc.msExitFullscreen;
        if (exit) {
          var x = exit.call(doc);
          if (x && x.catch) x.catch(function () {});
        }
      }
    } catch (e) {}
  }

  function bindUi() {
    addEvt(document, 'mousemove', wakeCursor, true);
    addEvt(document, 'mousedown', wakeCursor, true);
    addEvt(document, 'touchstart', function () {
      wakeCursor();
      retryFrontPlay();
    }, true);
    addEvt(document, 'click', retryFrontPlay, false);
    addEvt(document, 'dblclick', toggleFullscreen, false);
    addEvt(document, 'visibilitychange', function () {
      if (!document.hidden) {
        retryFrontPlay();
        poll();
      }
    }, false);
    addEvt(window, 'online', poll, false);
    addEvt(window, 'resize', function () {
      if (state.front) layoutLayer(state.front);
      if (state.config) {
        state.bannerKey = ''; // 배너 폭 재계산
        applyBanner(state.config.banner);
      }
    }, false);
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

    // config.json 을 기다리지 않고 기본 화면의 포스터를 즉시 띄운다(절대 검은 화면 없음)
    try {
      applyScreen(DEFAULT_SCREENS[SCREEN], '');
    } catch (e0) {
      showDebug('js', 'default screen error: ' + (e0.message || e0));
    }
    poll();
  }

  try {
    window.onerror = function (msg, src, line) {
      showDebug('js', 'ERR ' + msg + (line ? ' @' + line : ''));
      return false;
    };
  } catch (eOnError) {}

  try {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () {
        try { init(); } catch (eI) { showDebug('js', 'init error: ' + (eI.message || eI)); }
      }, false);
    } else {
      init();
    }
  } catch (eStart) {
    try { showDebug('js', 'start error: ' + (eStart.message || eStart)); } catch (e2) {}
  }

  // 디버그·확인용 (앱에서는 쓰지 않음)
  window.__DID__ = {
    screen: SCREEN,
    version: PLAYER_VERSION,
    get state() { return state; },
    poll: poll
  };
})();
