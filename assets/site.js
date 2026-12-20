/* Shelf Contained, site script. ES5, for old Android browsers.
   Without it the page shows everything and the buttons stay "Coming soon". */
(function () {
  'use strict';

  /* ---------------------------------------------------------------------------
     RELEASE SWITCH. When the first release is public, set RELEASED to true.
     Each "Coming soon" (data-release="soon") becomes a link to the address below,
     "Get the app" at the top goes to the file and not to the Install section,
     and the text marked data-when="released" takes the place of data-when="soon".
     --------------------------------------------------------------------------- */
  var RELEASED = false;
  var LINKS = {
    apk: 'https://github.com/abe238/shelf-contained/releases/latest/download/shelf-contained.apk',
    checksum: 'https://github.com/abe238/shelf-contained/releases/latest/download/shelf-contained.apk.sha256',
    releases: 'https://github.com/abe238/shelf-contained/releases/latest',
    obtainium: 'obtainium://add/https://github.com/abe238/shelf-contained',
    source: 'https://github.com/abe238/shelf-contained',
    privacy: 'https://github.com/abe238/shelf-contained/blob/main/PRIVACY.md'
  };

  var root = document.documentElement;

  function all(selector, parent) {
    return Array.prototype.slice.call((parent || document).querySelectorAll(selector));
  }

  if (RELEASED) {
    all('[data-release="soon"]').forEach(function (el) {
      var a = document.createElement('a');
      a.className = el.getAttribute('data-release-class') || 'btn btn-green';
      a.href = LINKS[el.getAttribute('data-release-to')];
      a.setAttribute('data-release', 'out');
      a.textContent = el.getAttribute('data-release-label');
      el.parentNode.replaceChild(a, el);
    });
    all('[data-release-href]').forEach(function (a) { a.href = LINKS[a.getAttribute('data-release-href')]; });
    all('[data-when]').forEach(function (el) {
      el.hidden = el.getAttribute('data-when') !== 'released';
    });
  }

  /* ---- Small menu: close it after a choice, on Escape and on a tap outside ---- */
  var menu = document.querySelector('[data-menu]');
  if (menu) {
    document.addEventListener('click', function (e) {
      if (menu.open && (!menu.contains(e.target) || e.target.tagName === 'A')) { menu.open = false; }
    });
    document.addEventListener('keydown', function (e) {
      if (menu.open && (e.key === 'Escape' || e.keyCode === 27)) {
        menu.open = false;
        menu.querySelector('summary').focus();
      }
    });
  }

  /* ---- Screenshots: buttons and arrow keys ---- */
  var track = document.querySelector('[data-shots-track]');
  if (track) {
    var prev = document.querySelector('[data-shots-prev]');
    var next = document.querySelector('[data-shots-next]');
    var slide = function (dir) {
      var by = dir * Math.max(240, Math.round(track.clientWidth * 0.7));
      var smooth = root.className.indexOf('motion') > -1 && 'scrollBehavior' in root.style;
      if (smooth) { track.scrollBy({ left: by, behavior: 'smooth' }); } else { track.scrollLeft += by; }
    };
    var ends = function () {
      prev.disabled = track.scrollLeft < 4;
      next.disabled = track.scrollLeft + track.clientWidth > track.scrollWidth - 4;
    };
    prev.addEventListener('click', function () { slide(-1); });
    next.addEventListener('click', function () { slide(1); });
    track.addEventListener('keydown', function (e) {
      var k = e.keyCode;
      if (k === 37 || k === 39) { e.preventDefault(); slide(k === 39 ? 1 : -1); }
    });
    track.addEventListener('scroll', ends, { passive: true });
    window.addEventListener('resize', ends);
    ends();
  }

  /* ---- Copy the build commands ---- */
  all('[data-copy]').forEach(function (button) {
    var label = button.textContent;
    var status = button.parentNode.querySelector('[data-copy-status]');
    function say(text) {
      button.textContent = text;
      status.textContent = text;
      setTimeout(function () { button.textContent = label; status.textContent = ''; }, 2400);
    }
    function byHand(text) {
      var box = document.createElement('textarea');
      var ok = false;
      box.value = text;
      box.setAttribute('readonly', '');
      box.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(box);
      box.select();
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      document.body.removeChild(box);
      button.focus();
      say(ok ? 'Copied' : 'Copy failed');
    }
    button.addEventListener('click', function () {
      var text = document.getElementById(button.getAttribute('data-copy')).textContent;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { say('Copied'); }, function () { byHand(text); });
      } else {
        byHand(text);
      }
    });
  });

  /* ---------------------------------------------------------------------------
     MOVEMENT. One requestAnimationFrame loop. It writes only transform and opacity,
     only for scenes near the screen, and it stops when everything has settled.
     data-depth: how far a layer trails (plus) or leads (minus) the page.
     --------------------------------------------------------------------------- */
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  var hasSticky = window.CSS && CSS.supports && (CSS.supports('position', 'sticky') || CSS.supports('position', '-webkit-sticky'));
  var tall = window.matchMedia && window.matchMedia('(min-height: 520px)');
  var dawn = document.querySelector('[data-dawn]');
  var scenes = [];
  var dawnParts = null;
  var dawnNow = null;
  var frame = 0;
  var last = 0;

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ease(p, from, to) { var t = clamp((p - from) / (to - from)); return t * t * (3 - 2 * t); }
  function shiftOf(el) { /* the translateY that the style sheet gave it */
    var m = /^matrix(3d)?\((.+)\)$/.exec(getComputedStyle(el).transform || '');
    return m ? parseFloat(m[2].split(',')[m[1] ? 13 : 5]) || 0 : 0;
  }
  function move(el, y) { el.style.transform = 'translate3d(0,' + y.toFixed(1) + 'px,0)'; }

  function paintDawn(p, vh) {
    var day = ease(p, 0.36, 0.7);
    dawnParts.day.forEach(function (el) { el.style.opacity = day.toFixed(3); });
    var glow = ease(p, 0.14, 0.46).toFixed(3);
    var wipe = 101 * (1 - ease(p, 0.3, 0.74));
    dawnParts.glow.forEach(function (el) { el.style.opacity = glow; });
    /* morning light crosses the page from the right: the outer box slides in, the inner one slides back. */
    dawnParts.wipe.forEach(function (w) { w.el.style.transform = 'translate3d(' + (w.by * wipe).toFixed(2) + '%,0,0)'; });
    dawnParts.night.style.opacity = (1 - ease(p, 0.2, 0.34)).toFixed(3);
    dawnParts.dayText.style.opacity = ease(p, 0.64, 0.8).toFixed(3);
    move(dawnParts.sun, (1 - ease(p, 0.1, 0.95)) * vh * 0.55);
    dawnParts.move.forEach(function (m) { move(m.el, p * m.by * vh / 100); });
  }

  function tick(time) {
    var vh = window.innerHeight;
    var pull = 1 - Math.pow(0.0025, Math.min(64, time - last || 16) / 1000 * 2.2);
    var busy = false;
    var jobs = [];
    last = time;

    /* Read first, then write, so the browser lays the page out once. */
    scenes.forEach(function (s) {
      if (!s.near) { return; }
      var r = s.el.getBoundingClientRect();
      s.want = s.hero ? Math.max(0, -r.top) : vh / 2 - (r.top + r.height / 2);
      if (s.now === null) { s.now = s.want; }
      s.now += (s.want - s.now) * pull;
      s.riseAt = Math.max(0, r.height - vh); /* on a phone, wait until the drawer is in view */
      if (Math.abs(s.want - s.now) > 0.4) { busy = true; } else { s.now = s.want; }
      jobs.push(s);
    });
    var p = null;
    if (dawnParts && dawnParts.near) {
      var d = dawn.getBoundingClientRect();
      var want = clamp(-d.top / Math.max(1, d.height - vh));
      if (dawnNow === null) { dawnNow = want; }
      dawnNow += (want - dawnNow) * pull;
      if (Math.abs(want - dawnNow) > 0.0008) { busy = true; } else { dawnNow = want; }
      p = dawnNow;
    }

    jobs.forEach(function (s) {
      s.layers.forEach(function (l) { move(l.el, s.now * l.by); });
      /* The tablet rises out of the drawer, and stops before its foot shows. */
      if (s.rise) { move(s.rise, s.riseFrom * (1 - ease(s.now, s.riseAt, s.riseAt + s.riseFrom * 5))); }
    });
    if (p !== null) { paintDawn(p, vh); }
    frame = busy ? requestAnimationFrame(tick) : 0;
  }

  function wake() {
    if (!frame && root.className.indexOf('motion') > -1) { last = 0; frame = requestAnimationFrame(tick); }
  }

  function pin() {
    var on = root.className.indexOf('motion') > -1 && hasSticky && (!tall || tall.matches);
    if (!dawn) { return; }
    if (on && !dawnParts) {
      root.className += ' pinned';
      dawnParts = {
        near: true,
        day: all('[data-dawn-day]', dawn),
        glow: all('[data-dawn-glow]', dawn),
        wipe: all('[data-dawn-wipe]', dawn).map(function (el) { return { el: el, by: parseFloat(el.getAttribute('data-dawn-wipe')) }; }),
        sun: dawn.querySelector('[data-dawn-sun]'),
        night: dawn.querySelector('[data-dawn-say="night"]'),
        dayText: dawn.querySelector('[data-dawn-say="day"]'),
        move: all('[data-dawn-move]', dawn).map(function (el) { return { el: el, by: parseFloat(el.getAttribute('data-dawn-move')) }; })
      };
    } else if (!on && dawnParts) {
      root.className = root.className.replace(' pinned', '');
      dawnParts.day.concat(dawnParts.glow, dawnParts.sun, dawnParts.night, dawnParts.dayText, dawnParts.move.concat(dawnParts.wipe).map(function (m) { return m.el; })).forEach(function (el) {
        el.style.opacity = '';
        el.style.transform = '';
      });
      dawnParts = null;
      dawnNow = null;
    }
  }

  function still() {
    root.className = root.className.replace(' motion', '');
    pin();
    all('[data-depth], [data-rise]').forEach(function (el) { el.style.transform = ''; });
  }

  if (root.className.indexOf('motion') > -1) {
    scenes = all('[data-scene]').map(function (el) {
      var hero = el.getAttribute('data-scene') === 'hero';
      var rise = el.querySelector('[data-rise]');
      return {
        el: el, hero: hero, near: true, now: null, want: 0, rise: rise,
        riseFrom: rise ? shiftOf(rise) : 0,
        layers: all('[data-depth]', el).map(function (l) { return { el: l, by: parseFloat(l.getAttribute('data-depth')) }; })
      };
    });
    pin();
    if ('IntersectionObserver' in window) {
      var watch = new IntersectionObserver(function (seen) {
        seen.forEach(function (e) {
          if (e.target === dawn) { if (dawnParts) { dawnParts.near = e.isIntersecting; } }
          scenes.forEach(function (s) {
            if (s.el === e.target) {
              s.near = e.isIntersecting;
              if (s.hero) { s.el.classList.toggle('away', !s.near); }
            }
          });
        });
        wake();
      }, { rootMargin: '25% 0px' });
      scenes.forEach(function (s) { watch.observe(s.el); });
      if (dawn) { watch.observe(dawn); }
    }
    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', function () { pin(); wake(); });
    if (calm && calm.addListener) { calm.addListener(function () { if (calm.matches) { still(); } }); }
    wake();
  }
})();
