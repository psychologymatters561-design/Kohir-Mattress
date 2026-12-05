/* Kohir hero: the night-to-morning film, scrubbed by scroll.
   Two frame sets cut by tools/media.py: 'm' (portrait, phones) and 'd' (landscape).
   Frames load coarse-to-fine after the page has loaded, and the player
   cross-fades between the nearest loaded frames, so the film plays smoothly
   from the first second and only gets sharper as the rest arrives. */
(function () {
  'use strict';

  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var FPS = 24;
  /* warp: scroll progress -> seconds of film. The page's caption bands sit on
     the same progress values (data-band in index.html), so each line lands on
     its moment: the dip, the layers opening, the morning stretch. */
  var SETS = {
    m: { dir: 'assets/hero/m/', w: 540, h: 958, fx: 0.5, fy: 0.42,
      segs: [[0, 120, 3], [120, 228, 2], [228, 254, 1], [254, 372, 2], [372, 433, 3]],
      warp: [[0, 0], [0.22, 4.9], [0.37, 9.55], [0.40, 10.0], [0.77, 10.3], [0.84, 13.0], [0.92, 15.6], [1, 18]] },
    d: { dir: 'assets/hero/d/', w: 1280, h: 720, fx: 0.56, fy: 0.5,
      segs: [[0, 34, 2], [34, 82, 1], [82, 240, 2]],
      warp: [[0, 0], [0.22, 1.45], [0.37, 2.05], [0.40, 2.15], [0.77, 2.95], [0.84, 5.4], [0.92, 7.6], [1, 9.6]] }
  };
  Object.keys(SETS).forEach(function (k) {
    var S = SETS[k], idx = [];
    S.segs.forEach(function (g) { for (var i = g[0]; i < g[1]; i += g[2]) idx.push(i); });
    S.idx = idx;
    S.t = idx.map(function (i) { return i / FPS; });
  });

  function pad(n) { return ('000' + n).slice(-4); }
  function timeAt(S, p) {
    var w = S.warp;
    for (var i = 1; i < w.length; i++) {
      if (p <= w[i][0]) {
        var a = w[i - 1], b = w[i], u = (p - a[0]) / (b[0] - a[0] || 1);
        return a[1] + (b[1] - a[1]) * u;
      }
    }
    return w[w.length - 1][1];
  }

  function Hero(canvas, opts) {
    this.c = canvas;
    this.x = canvas.getContext('2d', { alpha: false });
    this.opts = opts || {};
    this.sets = {};
    this.key = '';
    this.p = 0;
    var conn = navigator.connection || {};
    this.lite = !!conn.saveData || /(^|-)2g/.test(conn.effectiveType || '');
    this.started = false;
    var self = this;
    var go = function () { self.started = true; if (self.S) self.load(self.S); };
    if (document.readyState === 'complete') setTimeout(go, 50);
    else window.addEventListener('load', function () { setTimeout(go, 50); });
  }

  Hero.prototype.pick = function (w, h) {
    var id = w / h < 1 ? 'm' : 'd';
    if (!this.sets[id]) {
      var S = Object.create(SETS[id]);
      S.id = id; S.img = new Array(S.idx.length); S.ok = new Array(S.idx.length); S.queued = false;
      this.sets[id] = S;
    }
    return this.sets[id];
  };

  /* Load order: first and last frame, then every 8th, 4th, 2nd, then the rest. */
  Hero.prototype.load = function (S) {
    if (S.queued) return;
    S.queued = true;
    var n = S.idx.length, order = [0, n - 1], seen = {}, self = this;
    if (this.opts.reduce) order = [n - 1];
    else {
      [8, 4, 2, 1].forEach(function (step) {
        if (self.lite && step < 4) return;
        for (var i = 0; i < n; i += step) order.push(i);
      });
    }
    order = order.filter(function (i) { if (seen[i]) return false; seen[i] = 1; return true; });
    var at = 0, live = 0, MAX = 6;
    var next = function () {
      while (live < MAX && at < order.length) {
        (function (i) {
          live++;
          var im = new Image();
          im.decoding = 'async';
          var done = function () {
            S.ok[i] = true; live--;
            /* draw() skips unless this frame changes the pair on screen. */
            if (S === self.S) self.draw(false);
            next();
          };
          im.onload = function () { if (im.decode) im.decode().then(done, done); else done(); };
          im.onerror = function () { live--; next(); };
          im.src = S.dir + pad(S.idx[i]) + '.webp';
          S.img[i] = im;
        })(order[at++]);
      }
    };
    next();
  };

  Hero.prototype.resize = function (w, h) {
    var S = this.pick(w, h);
    if (S !== this.S) { this.S = S; this.key = ''; if (this.started || this.opts.reduce) this.load(S); }
    /* The backing store matches the part of the frame that is visible, so the
       browser never draws more pixels than the film has. */
    var va = w / h, fa = S.w / S.h, bw, bh;
    if (va > fa) { bw = S.w; bh = Math.round(S.w / va); } else { bh = S.h; bw = Math.round(S.h * va); }
    this.c.width = bw; this.c.height = bh;
    this.key = '';
    this.draw(true);
  };

  Hero.prototype.frame = function (p) {
    this.p = clamp(p, 0, 1);
    this.draw(false);
  };

  Hero.prototype.draw = function (force) {
    var S = this.S;
    if (!S) return;
    var p = this.opts.reduce ? 1 : this.p;
    var t = timeAt(S, p), T = S.t, n = T.length, k = 0;
    while (k < n - 2 && T[k + 1] <= t) k++;
    var lo = k, hi = k + 1;
    while (lo > 0 && !S.ok[lo]) lo--;
    while (hi < n - 1 && !S.ok[hi]) hi++;
    if (!S.ok[lo] && S.ok[hi]) lo = hi;
    if (!S.ok[lo]) return;
    if (!S.ok[hi]) hi = lo;
    var a = hi === lo ? 0 : clamp((t - T[lo]) / (T[hi] - T[lo]), 0, 1);
    a = Math.round(a * 40) / 40;
    /* A slow push-in while the layers are on screen. */
    var z = 1 + 0.06 * Math.sin(Math.PI * clamp((p - 0.38) / 0.42, 0, 1));
    var key = lo + ':' + hi + ':' + a + ':' + z.toFixed(3) + ':' + this.c.width;
    if (!force && key === this.key) return;
    this.key = key;
    var cw = this.c.width, ch = this.c.height, sw = cw / z, sh = ch / z;
    /* Same alignment rule as CSS object-position, so the poster and frame 0 line up exactly. */
    var sx = (S.w - sw) * S.fx, sy = (S.h - sh) * S.fy;
    var x = this.x;
    x.globalAlpha = 1;
    x.drawImage(S.img[lo], sx, sy, sw, sh, 0, 0, cw, ch);
    if (a > 0.02) { x.globalAlpha = a; x.drawImage(S.img[hi], sx, sy, sw, sh, 0, 0, cw, ch); x.globalAlpha = 1; }
    /* On the opening frame the full-resolution poster underneath is sharper than any film
       frame, so the canvas stays clear until the scroll moves the film on. */
    var first = !this.opts.reduce && lo === 0 && a === 0 && z < 1.0005;
    this.c.classList.toggle('is-ready', !first);
  };

  window.KohirHero = Hero;
})();
