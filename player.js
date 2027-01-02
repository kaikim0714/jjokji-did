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
 * - 하단 공지(v15): 1920×1080 기준 높이 84px·글자 46px(800) 한 줄, 오른쪽→왼쪽 무한 마퀴(14~18초 1주기),
 *   글자색은 banner.color — white·gold·yellow·red·green 또는 #RRGGBB
 */
(function () {
  'use strict';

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
    bannerDur: 0,
    bannerCopies: 0,
    bannerUnit: 0,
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
    '  height:84px;line-height:84px;white-space:nowrap;box-sizing:border-box;',
    '  font-family:"Pretendard","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif;font-weight:800;',
    '  font-size:46px;letter-spacing:.01em;pointer-events:none}',
    '.did-banner.is-visible{display:block}',
    '.did-banner.style-dark{background:rgba(10,8,6,.90);color:#FFFFFF}',
    '.did-banner.style-light{background:rgba(250,246,238,.94);color:#1b140d}',
    '.did-banner.style-accent{background:rgba(214,48,30,.92);color:#FFFFFF}',
    '.did-banner-track{display:inline-block;vertical-align:top;white-space:nowrap;height:84px;line-height:84px;',
    '  -webkit-animation:did-marquee 16s linear infinite;animation:did-marquee 16s linear infinite}',
    '.did-banner-text{display:inline-block;vertical-align:top;height:84px;line-height:84px;padding-right:140px}',
    '@-webkit-keyframes did-marquee{from{-webkit-transform:translateX(0);transform:translateX(0)}to{-webkit-transform:translateX(-50%);transform:translateX(-50%)}}',
    '@keyframes did-marquee{from{transform:translateX(0)}to{transform:translateX(-50%)}}',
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
  var BANNER_GAP_PX = 140;       // 문구와 다음 문구 사이 간격(.did-banner-text padding-right 와 같은 값)
  var BANNER_SPEED_PX_S = 120;   // 읽기 좋은 흐름 속도(px/초)
  var BANNER_MIN_S = 14;         // 1주기 최소 14초
  var BANNER_MAX_S = 18;         // 1주기 최대 18초
  var BANNER_MAX_COPIES = 12;    // 한 묶음 최대 복사 수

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

  function makeBannerSpan(text, dup) {
    var s = document.createElement('span');
    s.className = 'did-banner-text';
    s.textContent = text;
    if (dup) s.setAttribute('aria-hidden', 'true');
    return s;
  }

  // 문구 길이와 화면 너비에 맞춰 복사본을 채운다.
  // 트랙 = [앞 묶음 k개][뒤 묶음 k개] → translateX(-50%) 가 정확히 한 묶음 이동이라 이음매가 없다.
  function buildBannerTrack(text) {
    while (bannerTrack.firstChild) bannerTrack.removeChild(bannerTrack.firstChild);
    bannerTrack.style.webkitAnimation = 'none';
    bannerTrack.style.animation = 'none';

    var first = makeBannerSpan(text, false);
    bannerTrack.appendChild(first);
    var unit = first.offsetWidth || first.scrollWidth || 0;
    if (!unit || unit < 1) unit = (BANNER_GAP_PX + 100);

    var view = bannerEl.clientWidth || window.innerWidth || document.documentElement.clientWidth || 1920;
    var k = Math.ceil(view / unit);
    if (k < 1) k = 1;
    if (k > BANNER_MAX_COPIES) k = BANNER_MAX_COPIES;

    var i;
    for (i = 1; i < k; i++) bannerTrack.appendChild(makeBannerSpan(text, true));
    for (i = 0; i < k; i++) bannerTrack.appendChild(makeBannerSpan(text, true));

    var half = unit * k; // -50% 이동 거리(px) = 한 묶음 너비
    var dur = half / BANNER_SPEED_PX_S;
    if (dur < BANNER_MIN_S) dur = BANNER_MIN_S;
    if (dur > BANNER_MAX_S) dur = BANNER_MAX_S;
    dur = Math.round(dur * 10) / 10;

    // 여기까지의 DOM 조작·offsetWidth 읽기로 레이아웃이 한 번 계산됐으므로 애니메이션이 처음부터 다시 시작된다
    try {
      bannerTrack.style.webkitAnimationName = 'did-marquee';
      bannerTrack.style.animationName = 'did-marquee';
      bannerTrack.style.webkitAnimationDuration = dur + 's';
      bannerTrack.style.animationDuration = dur + 's';
      bannerTrack.style.webkitAnimationTimingFunction = 'linear';
      bannerTrack.style.animationTimingFunction = 'linear';
      bannerTrack.style.webkitAnimationIterationCount = 'infinite';
      bannerTrack.style.animationIterationCount = 'infinite';
    } catch (eAni) {}

    state.bannerDur = dur;
    state.bannerCopies = k * 2;
    state.bannerUnit = unit;
  }

  function applyBanner(banner) {
    banner = banner || {};
    var text = (typeof banner.text === 'string') ? banner.text.replace(/^\s+|\s+$/g, '') : '';
    var enabled = banner.enabled === true && text !== '';
    var style = (banner.style === 'light' || banner.style === 'accent') ? banner.style : 'dark';
    var colorHex = resolveBannerColor(banner.color);
    var key = enabled ? (style + '|' + colorHex + '|' + text) : 'off';
    if (key === state.bannerKey) return;
    state.bannerKey = key;

    if (!enabled) {
      bannerEl.className = 'did-banner';
      bannerEl.style.color = '';
      bannerEl.setAttribute('aria-hidden', 'true');
      removeClass(document.body, 'did-has-banner');
      return;
    }

    bannerEl.className = 'did-banner style-' + style + ' is-visible';
    bannerEl.setAttribute('aria-hidden', 'false');
    if (colorHex) bannerEl.style.color = colorHex;
    else bannerEl.style.color = '';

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
    state.config = cfg;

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
    get state() { return state; },
    poll: poll
  };
})();
