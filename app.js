/* ============================================================
   디자인예숲 (Design Yesup) — 2027 리뉴얼 초안
   app.js
   - 헤더 / 모바일 메뉴
   - 스크롤 등장(reveal)
   - 리퀴드 디스토션 (SVG feTurbulence + feDisplacementMap)
   - 전/후 비교 슬라이더 (드래그·터치·키보드) + 주간/야간 3D 탭
   - 이미지 아코디언 (클릭·탭·호버·키보드)
   - CI·BI / 옥외광고물 필터 탭 + 라이트박스
   - 문자 견적 폼 (sms:)
   ============================================================ */
(function () {
  'use strict';

  var root = document.documentElement;
  root.classList.add('js');
  var slice = function (list) { return Array.prototype.slice.call(list || []); };
  var mqReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function prefersReduce() { return !!(mqReduce && mqReduce.matches); }

  /* ------------------------------------------------------------
     1. 리퀴드 디스토션 엔진
     ------------------------------------------------------------ */
  var Liquid = (function () {
    var turb = document.getElementById('liquid-turb');
    var disp = document.getElementById('liquid-disp');
    var active = null;
    var log = [];
    window.__yesupLiquid = log;
    var MAX_AREA = 1800000; /* px^2 — 넘으면 경량 CSS melt로 대체 (모바일 성능 우선) */

    function pulse(el, opts) {
      if (!el) return;
      opts = opts || {};
      var scale = opts.scale || 60;
      var dur = opts.dur || 560;
      var mid = opts.mid || null;
      var entry = {
        target: el.id || (typeof el.className === 'string' ? el.className : '') || el.tagName,
        at: Date.now(), mode: 'svg', scale: scale, dur: dur
      };
      log.push(entry);
      if (log.length > 60) log.shift();

      if (prefersReduce()) {
        entry.mode = 'reduced';
        if (mid) mid();
        return;
      }

      var area = (el.offsetWidth || 0) * (el.offsetHeight || 0);
      if (!turb || !disp || area > MAX_AREA) {
        entry.mode = 'css';
        el.classList.add('is-melting');
        setTimeout(function () { if (mid) mid(); }, Math.round(dur * 0.34));
        setTimeout(function () { el.classList.remove('is-melting'); }, dur);
        return;
      }

      if (active) { try { active.cancel(); } catch (e) {} }

      var start = performance.now();
      var firedMid = false;
      el.classList.add('is-melting');
      el.style.filter = 'url(#liquid-warp)';
      el.style.willChange = 'filter';

      function finish() {
        el.style.filter = '';
        el.style.willChange = '';
        el.classList.remove('is-melting');
        disp.setAttribute('scale', '0');
        turb.setAttribute('baseFrequency', '0.01 0.02');
        if (active && active.el === el) active = null;
      }

      function frame(now) {
        var t = Math.min(1, (now - start) / dur);
        var env = Math.sin(Math.PI * t); /* 0 → 1 → 0 */
        disp.setAttribute('scale', (scale * env).toFixed(1));
        if (t < 1) {
          turb.setAttribute('baseFrequency', (0.008 + 0.014 * env).toFixed(4) + ' ' + (0.018 + 0.018 * env).toFixed(4));
          if (!firedMid && t >= 0.36) {
            firedMid = true;
            if (mid) mid();
            el.classList.remove('is-melting');
          }
          active.raf = requestAnimationFrame(frame);
        } else {
          finish();
        }
      }

      active = {
        el: el, raf: 0,
        cancel: function () { cancelAnimationFrame(this.raf); finish(); }
      };
      active.raf = requestAnimationFrame(frame);
    }

    return { pulse: pulse };
  })();

  /* ------------------------------------------------------------
     2. 헤더 · 모바일 메뉴
     ------------------------------------------------------------ */
  var header = document.getElementById('site-header');
  var toggle = document.getElementById('nav-toggle');
  var menu = document.getElementById('nav-mobile');

  if (toggle && menu) {
    var setMenu = function (open) {
      menu.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    };
    toggle.addEventListener('click', function () { setMenu(!menu.classList.contains('open')); });
    slice(menu.querySelectorAll('a')).forEach(function (a) {
      a.addEventListener('click', function () { setMenu(false); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); toggle.focus(); }
    });
  }

  if (header) {
    var onScroll = function () { header.classList.toggle('scrolled', window.scrollY > 12); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ------------------------------------------------------------
     3. 스크롤 등장
     ------------------------------------------------------------ */
  var revealItems = slice(document.querySelectorAll('.reveal'));
  if ('IntersectionObserver' in window && !prefersReduce()) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.06, rootMargin: '0px 0px -6% 0px' });
    revealItems.forEach(function (el) { io.observe(el); });
  } else {
    revealItems.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ------------------------------------------------------------
     4. 전/후 비교 슬라이더 (.ba) — 드래그 · 터치 · 키보드
     ------------------------------------------------------------ */
  var compares = [];

  function initCompare(el) {
    var pos = 50;
    var leftLabel = el.dataset.left || '왼쪽';
    var rightLabel = el.dataset.right || '오른쪽';
    var activeId = null;

    function set(v) {
      pos = Math.max(0, Math.min(100, v));
      el.style.setProperty('--pos', pos.toFixed(1));
      var r = Math.round(pos);
      el.setAttribute('aria-valuenow', String(r));
      el.setAttribute('aria-valuetext', leftLabel + ' ' + r + '%, ' + rightLabel + ' ' + (100 - r) + '%');
    }
    function fromX(clientX) {
      var b = el.getBoundingClientRect();
      return ((clientX - b.left) / b.width) * 100;
    }

    el.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      activeId = e.pointerId;
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      set(fromX(e.clientX));
    });
    el.addEventListener('pointermove', function (e) {
      if (activeId === e.pointerId) set(fromX(e.clientX));
    });
    function end(e) { if (activeId === e.pointerId) activeId = null; }
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('lostpointercapture', function () { activeId = null; });
    el.addEventListener('keydown', function (e) {
      var step = e.shiftKey ? 10 : 4;
      var handled = true;
      if (e.key === 'ArrowLeft') set(pos - step);
      else if (e.key === 'ArrowRight') set(pos + step);
      else if (e.key === 'Home') set(0);
      else if (e.key === 'End') set(100);
      else handled = false;
      if (handled) e.preventDefault();
    });

    set(50);
    var api = { el: el, set: set, get: function () { return pos; } };
    compares.push(api);
    return api;
  }

  slice(document.querySelectorAll('.ba')).forEach(initCompare);

  /* ------------------------------------------------------------
     5. 히어로 주간 ↔ 야간 3D 비교 탭
     ------------------------------------------------------------ */
  (function () {
    var wrap = document.getElementById('hero-compare');
    var ba = document.getElementById('hero-ba');
    if (!wrap || !ba) return;
    var comp = compares.filter(function (c) { return c.el === ba; })[0];
    var dataEl = document.getElementById('dn-data');
    var pairs = [];
    try { pairs = (JSON.parse(dataEl.textContent || '{}').pairs) || []; } catch (e) { pairs = []; }
    if (!pairs.length) return;

    var tabs = slice(wrap.querySelectorAll('.dn-tab'));
    var dayImg = document.getElementById('hero-ba-day');
    var nightImg = document.getElementById('hero-ba-night');
    var titleEl = document.getElementById('dn-title');
    var noteEl = document.getElementById('dn-note');
    var token = 0;
    wrap.dataset.pair = pairs[0].slug;

    function apply(p, slug) {
      ba.style.aspectRatio = p.aspect[0] + ' / ' + p.aspect[1];
      dayImg.src = p.day;
      nightImg.src = p.night;
      dayImg.alt = p.title + ' 주간 3D 투시도';
      nightImg.alt = p.title + ' 야간 3D 투시도';
      titleEl.textContent = p.title;
      noteEl.textContent = p.note;
      comp.set(50);
      tabs.forEach(function (t) { t.setAttribute('aria-pressed', t.dataset.pair === slug ? 'true' : 'false'); });
      wrap.dataset.pair = slug;
    }

    function select(slug) {
      var p = pairs.filter(function (x) { return x.slug === slug; })[0];
      if (!p || wrap.dataset.pair === slug) return;
      var my = ++token;
      var d = new Image(), n = new Image(), loaded = 0, done = false;
      function go() {
        if (done || my !== token) return;
        done = true;
        Liquid.pulse(ba, { scale: 60, dur: 580, mid: function () { apply(p, slug); } });
      }
      d.onload = n.onload = function () { if (++loaded >= 2) go(); };
      d.onerror = n.onerror = function () { go(); };
      d.src = p.day;
      n.src = p.night;
    }

    tabs.forEach(function (t) {
      t.addEventListener('click', function () { select(t.dataset.pair); });
    });
    window.__yesupHeroCompare = { select: select, pairs: pairs };
  })();

  /* ------------------------------------------------------------
     6. 이미지 아코디언
     ------------------------------------------------------------ */
  (function () {
    var acc = document.getElementById('accordion');
    if (!acc) return;
    var items = slice(acc.querySelectorAll('.acc-item'));

    function openItem(item) {
      if (!item || item.classList.contains('is-open')) return;
      items.forEach(function (it) {
        var on = it === item;
        it.classList.toggle('is-open', on);
        var b = it.querySelector('.acc-btn');
        if (b) b.setAttribute('aria-expanded', on ? 'true' : 'false');
      });
      var img = item.querySelector('.acc-media img');
      Liquid.pulse(img, { scale: 30, dur: 470 });
    }

    var hoverFine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    items.forEach(function (it, i) {
      var btn = it.querySelector('.acc-btn');
      if (btn) {
        btn.addEventListener('click', function () { openItem(it); });
        btn.addEventListener('keydown', function (e) {
          var dir = 0;
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') dir = 1;
          else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') dir = -1;
          if (!dir) return;
          e.preventDefault();
          var next = items[(i + dir + items.length) % items.length];
          openItem(next);
          var nb = next.querySelector('.acc-btn');
          if (nb) nb.focus();
        });
      }
      if (hoverFine) {
        var timer = null;
        it.addEventListener('pointerenter', function (e) {
          if (e.pointerType && e.pointerType !== 'mouse') return;
          clearTimeout(timer);
          timer = setTimeout(function () { if (!it.classList.contains('is-open')) openItem(it); }, 90);
        });
        it.addEventListener('pointerleave', function () { clearTimeout(timer); });
      }
    });
  })();

  /* ------------------------------------------------------------
     7. 라이트박스 (CI·BI / 옥외광고물 / 패키지 공용)
     ------------------------------------------------------------ */
  var lb = document.getElementById('lightbox');
  var lbDialog = lb ? lb.querySelector('.lb-dialog') : null;
  var lbImg = document.getElementById('lb-img');
  var lbTitle = document.getElementById('lb-title');
  var lbDesc = document.getElementById('lb-desc');
  var lbKind = document.getElementById('lb-kind');
  var lbCount = document.getElementById('lb-count');
  var lbPrev = lb ? lb.querySelector('.lb-prev') : null;
  var lbNext = lb ? lb.querySelector('.lb-next') : null;
  var lbCloseBtn = lb ? lb.querySelector('.lb-close') : null;
  var lbStage = document.getElementById('lb-stage');
  var lbState = { items: [], i: 0 };
  var lastFocus = null;

  function lbRender() {
    var it = lbState.items[lbState.i];
    if (!it) return;
    lbImg.src = it.full;
    lbImg.alt = it.alt || it.title;
    lbTitle.textContent = it.title;
    lbDesc.textContent = it.desc || '';
    lbKind.textContent = it.kindLabel || '';
    lbCount.textContent = (lbState.i + 1) + ' / ' + lbState.items.length;
    var multi = lbState.items.length > 1;
    lbPrev.disabled = !multi;
    lbNext.disabled = !multi;
    if (lbDialog) lbDialog.scrollTop = 0;
    Liquid.pulse(lbStage, { scale: 24, dur: 400 });
  }

  function lbOpen(items, i, kind) {
    if (!lb || !items || !items.length) return;
    lbState.items = items;
    lbState.i = Math.max(0, Math.min(items.length - 1, i || 0));
    lb.dataset.kind = kind || '';
    lastFocus = document.activeElement;
    lb.hidden = false;
    root.classList.add('lb-open');
    lbRender();
    if (lbCloseBtn) lbCloseBtn.focus();
  }

  function lbClose() {
    if (!lb || lb.hidden) return;
    lb.hidden = true;
    lb.dataset.kind = '';
    root.classList.remove('lb-open');
    lbImg.removeAttribute('src');
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
  }

  function lbStep(d) {
    var n = lbState.items.length;
    if (n < 2) return;
    lbState.i = (lbState.i + d + n) % n;
    lbRender();
  }

  if (lb) {
    lb.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-lb-close]') : null;
      if (t) lbClose();
    });
    lbPrev.addEventListener('click', function (e) { e.stopPropagation(); lbStep(-1); });
    lbNext.addEventListener('click', function (e) { e.stopPropagation(); lbStep(1); });
    document.addEventListener('keydown', function (e) {
      if (lb.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); lbClose(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); lbStep(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); lbStep(1); }
      else if (e.key === 'Tab') {
        var f = slice(lbDialog.querySelectorAll('button:not([disabled])'));
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && (document.activeElement === first || !lbDialog.contains(document.activeElement))) {
          e.preventDefault(); last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault(); first.focus();
        }
      }
    });
  }

  /* ------------------------------------------------------------
     8. CI · BI 필터 + 라이트박스
     ------------------------------------------------------------ */
  (function () {
    var tabsEl = document.getElementById('ci-tabs');
    var grid = document.getElementById('ci-grid');
    if (!tabsEl || !grid) return;
    var tabs = slice(tabsEl.querySelectorAll('.tab'));
    var cards = slice(grid.querySelectorAll('.ci-card'));
    var visible = cards.slice();
    var current = 'all';

    function items() {
      return visible.map(function (c) {
        var img = c.querySelector('img');
        return {
          full: img ? img.getAttribute('src') : '',
          alt: c.dataset.title + ' CI·BI 로고',
          title: c.dataset.title,
          desc: c.dataset.detail,
          kindLabel: 'CI · BI — ' + c.dataset.catlabel
        };
      });
    }

    tabs.forEach(function (b) {
      b.addEventListener('click', function () {
        var cat = b.dataset.filter;
        if (cat === current) return;
        current = cat;
        tabs.forEach(function (t) { t.setAttribute('aria-pressed', String(t.dataset.filter === cat)); });
        Liquid.pulse(grid, {
          scale: 56, dur: 600,
          mid: function () {
            cards.forEach(function (c) { c.hidden = !(cat === 'all' || c.dataset.cat === cat); });
            visible = cards.filter(function (c) { return !c.hidden; });
          }
        });
      });
    });

    cards.forEach(function (c) {
      c.addEventListener('click', function () {
        lbOpen(items(), visible.indexOf(c), 'ci');
      });
    });
  })();

  /* ------------------------------------------------------------
     9. 옥외광고물 필터 + 라이트박스
     ------------------------------------------------------------ */
  (function () {
    var tabsEl = document.getElementById('sig-tabs');
    var grid = document.getElementById('sg-grid');
    if (!tabsEl || !grid) return;
    var tabs = slice(tabsEl.querySelectorAll('.tab'));
    var cards = slice(grid.querySelectorAll('.sg-card'));
    var visible = cards.slice();
    var current = 'all';

    function items() {
      return visible.map(function (c) {
        var kindLabel = c.dataset.kind === '간판개선사업 도판' ? c.dataset.kind : (c.dataset.kind + ' · ' + c.dataset.moodlabel);
        return {
          full: c.dataset.full,
          alt: c.dataset.title + ' — ' + c.dataset.place,
          title: c.dataset.title,
          desc: c.dataset.place + ' — ' + c.dataset.desc,
          kindLabel: kindLabel
        };
      });
    }

    tabs.forEach(function (b) {
      b.addEventListener('click', function () {
        var cat = b.dataset.sfilter;
        if (cat === current) return;
        current = cat;
        tabs.forEach(function (t) { t.setAttribute('aria-pressed', String(t.dataset.sfilter === cat)); });
        Liquid.pulse(grid, {
          scale: 56, dur: 600,
          mid: function () {
            cards.forEach(function (c) { c.hidden = !(cat === 'all' || c.dataset.group === cat); });
            visible = cards.filter(function (c) { return !c.hidden; });
          }
        });
      });
    });

    cards.forEach(function (c) {
      c.addEventListener('click', function () {
        lbOpen(items(), visible.indexOf(c), 'signage');
      });
    });
  })();

  /* ------------------------------------------------------------
     10. 패키지 갤러리 → 라이트박스
     ------------------------------------------------------------ */
  (function () {
    var cards = slice(document.querySelectorAll('#pkg-grid .pkg-card'));
    if (!cards.length) return;
    function items() {
      return cards.map(function (c) {
        return {
          full: c.dataset.full,
          alt: c.dataset.title,
          title: c.dataset.title,
          desc: c.dataset.desc,
          kindLabel: 'Package — 별빛촌 사과 5kg 박스'
        };
      });
    }
    cards.forEach(function (c, i) {
      c.addEventListener('click', function () { lbOpen(items(), i, 'package'); });
    });
  })();

  /* ------------------------------------------------------------
     11. 견적·상담 문의 — 문자 앱(sms:)으로 보내기
     ------------------------------------------------------------ */
  (function () {
    var PHONE = '01047765789';
    var form = document.getElementById('inquiry-form');
    if (!form) return;
    var result = document.getElementById('inq-result');
    var preview = document.getElementById('inq-preview');
    var copyBtn = document.getElementById('inq-copy');
    var lastBody = '';

    function val(id) {
      var el = document.getElementById(id);
      return el ? String(el.value || '').trim() : '';
    }

    function buildBody() {
      var lines = ['[디자인예숲 홈페이지 문의]'];
      lines.push('성함: ' + val('inq-name'));
      lines.push('연락처: ' + val('inq-phone'));
      var service = val('inq-service'); if (service) lines.push('관심 서비스: ' + service);
      var org = val('inq-org'); if (org) lines.push('가게·교회 이름: ' + org);
      var msg = val('inq-msg'); if (msg) lines.push('문의 내용: ' + msg);
      return lines.join('\n');
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var body = buildBody();
      lastBody = body;
      preview.textContent = body;
      result.classList.add('show');
      copyBtn.textContent = '내용 복사';
      copyBtn.classList.remove('copied');
      /* iOS는 &body=, 그 밖(Android 등)은 ?body= */
      var ua = navigator.userAgent || '';
      var isIOS = /iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      var smsHref = 'sms:' + PHONE + (isIOS ? '&' : '?') + 'body=' + encodeURIComponent(body);
      window.location.href = smsHref;
    });

    function fallbackCopy(text, done) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '0';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      document.body.removeChild(ta);
      done(ok);
    }

    copyBtn.addEventListener('click', function () {
      var text = lastBody || preview.textContent || '';
      function done(ok) {
        copyBtn.textContent = ok ? '✓ 복사했어요' : '복사가 안 되면 내용을 길게 눌러 선택해 주세요';
        copyBtn.classList.toggle('copied', ok);
        clearTimeout(copyBtn._t);
        copyBtn._t = setTimeout(function () {
          copyBtn.textContent = '내용 복사';
          copyBtn.classList.remove('copied');
        }, 2200);
      }
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { fallbackCopy(text, done); });
      } else {
        fallbackCopy(text, done);
      }
    });
  })();

  /* ------------------------------------------------------------
     12. 사업 카드 호버 리퀴드 펄스
     ------------------------------------------------------------ */
  (function () {
    if (!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches)) return;
    slice(document.querySelectorAll('[data-liquid-hover]')).forEach(function (card) {
      var media = card.querySelector('.biz-media');
      var last = 0;
      card.addEventListener('pointerenter', function (e) {
        if (e.pointerType && e.pointerType !== 'mouse') return;
        var now = Date.now();
        if (now - last < 700) return;
        last = now;
        Liquid.pulse(media, { scale: 26, dur: 520 });
      });
    });
  })();
})();
