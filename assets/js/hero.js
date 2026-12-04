/* Kohir hero: a scroll-driven journey drawn live on canvas.
   Night over Hyderabad -> down through the real layers -> sunrise.
   No video, no network: everything below is generated from code. */
(function () {
  'use strict';

  var clamp = function (v, a, b) { a = a === undefined ? 0 : a; b = b === undefined ? 1 : b; return v < a ? a : v > b ? b : v; };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var seg = function (p, a, b) { return clamp((p - a) / (b - a)); };
  var easeIO = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  var easeIn = function (t) { return t * t * t; };

  function hex(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function mixHex(a, b, t) {
    var x = hex(a), y = hex(b);
    return 'rgb(' + Math.round(lerp(x[0], y[0], t)) + ',' + Math.round(lerp(x[1], y[1], t)) + ',' + Math.round(lerp(x[2], y[2], t)) + ')';
  }
  function mixPal(A, B, t) { var o = {}; for (var k in A) o[k] = (A[k][0] === '#') ? mixHex(A[k], B[k], t) : A[k]; return o; }

  /* Palettes: night, early dawn, full morning. */
  var NIGHT = { skyT: '#0a0d29', skyB: '#2b2b5e', glow: '#5a3f6e', far: '#1c2047', near: '#11152f', wall: '#10132b', wallHi: '#1a1e44', frame: '#0b0d22', sill: '#1c1f42', floor: '#0b0d22', bedFrame: '#231d3a', face: '#262b55', top: '#363d74', blanket: '#424b8a', blanketSh: '#2c3466', pillow: '#55609f', stitch: '#c9a75a', beam: '#9fb0ff' };
  var DAWN = { skyT: '#4f5290', skyB: '#e9a58f', glow: '#f2b48e', far: '#7c7299', near: '#5d5582', wall: '#c9b0a9', wallHi: '#e1c6b5', frame: '#b49c90', sill: '#c2a998', floor: '#b79d90', bedFrame: '#76584a', face: '#e5d8c7', top: '#ece2d3', blanket: '#e4d5c4', blanketSh: '#cbb7a5', pillow: '#f2e8db', stitch: '#145638', beam: '#ffd3a0' };
  var MORNING = { skyT: '#f4ede4', skyB: '#f2c7a4', glow: '#ffe2b0', far: '#c8b9cb', near: '#a798b5', wall: '#efe3d2', wallHi: '#f8eddc', frame: '#e1d0bb', sill: '#d7c2a7', floor: '#e3d1bb', bedFrame: '#a47c58', face: '#f6efe3', top: '#fbf7ef', blanket: '#f1e6d4', blanketSh: '#dfccb3', pillow: '#fffaf1', stitch: '#145638', beam: '#ffd8a0' };

  /* Real Kohir materials, colours sampled from their own spec renders. */
  var LAYERS = [
    { id: 'cover', h: 0.55 },
    { id: 'latex', h: 1.15 },
    { id: 'hr', h: 1.0 },
    { id: 'bonded', h: 1.55 }
  ];

  var seed = 20261204;
  function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }

  function Hero(canvas, opts) {
    this.c = canvas;
    this.x = canvas.getContext('2d', { alpha: false });
    this.opts = opts || {};
    this.small = false;
    this.W = 0; this.H = 0; this.dpr = 1;
    this.tiles = {};
    this.build();
  }

  Hero.prototype.build = function () {
    seed = 20261204;
    var i;
    this.stars = [];
    for (i = 0; i < 150; i++) this.stars.push({ x: rnd(), y: rnd() * 0.75, r: rnd() < 0.85 ? 1 : 1.8, ph: rnd() * 6.28, sp: 0.6 + rnd() * 1.6 });
    /* Skyline in window-relative units. Far towers, then a near row with a
       four-minaret silhouette and a TV mast. Generic shapes, no landmarks traced. */
    this.far = []; var x = -0.02;
    while (x < 1.02) { var w = 0.025 + rnd() * 0.05; this.far.push({ x: x, w: w, h: 0.10 + rnd() * 0.28 }); x += w + rnd() * 0.012; }
    this.near = []; x = -0.02;
    while (x < 1.02) {
      var ww = 0.03 + rnd() * 0.06, hh = 0.05 + rnd() * 0.16;
      this.near.push({ x: x, w: ww, h: hh, lit: [] });
      x += ww + rnd() * 0.008;
    }
    this.minar = { x: 0.09, w: 0.17, h: 0.42 };
    this.mast = { x: 0.78, h: 0.42 };
    /* Windows that glow at night. */
    this.lights = [];
    for (i = 0; i < 260; i++) {
      var b = rnd() < 0.55 ? this.far[Math.floor(rnd() * this.far.length)] : this.near[Math.floor(rnd() * this.near.length)];
      this.lights.push({ b: b, u: 0.15 + rnd() * 0.7, v: 0.08 + rnd() * 0.85, on: rnd(), ph: rnd() * 6.28 });
    }
    this.motes = [];
    for (i = 0; i < 60; i++) this.motes.push({ x: rnd(), y: rnd(), s: 0.4 + rnd() * 1.4, sp: 0.02 + rnd() * 0.05, ph: rnd() * 6.28 });
  };

  Hero.prototype.resize = function (w, h, dprCap) {
    this.small = w < 760;
    this.dpr = Math.min(window.devicePixelRatio || 1, dprCap || (this.small ? 1.5 : 1.75));
    this.W = w; this.H = h;
    this.c.width = Math.round(w * this.dpr);
    this.c.height = Math.round(h * this.dpr);
    this.layout();
    this.makeTiles();
  };

  Hero.prototype.layout = function () {
    var W = this.W, H = this.H;
    if (this.small) {
      this.win = { x: W * 0.08, y: H * 0.11, w: W * 0.84, h: H * 0.33 };
      this.bed = { x: W * 0.04, y: H * 0.56, w: W * 0.92, faceH: H * 0.05, topH: H * 0.09 };
      this.floorY = H * 0.70;
    } else {
      this.win = { x: W * 0.43, y: H * 0.11, w: W * 0.49, h: H * 0.50 };
      this.bed = { x: W * 0.38, y: H * 0.71, w: W * 0.6, faceH: H * 0.075, topH: H * 0.10 };
      this.floorY = H * 0.86;
    }
    var b = this.bed;
    this.focus = { x: b.x + b.w * 0.5, y: b.y + b.faceH * 0.5 };
  };

  function tile(size, dpr, draw) {
    var c = document.createElement('canvas');
    c.width = Math.round(size * dpr); c.height = Math.round(size * dpr);
    var g = c.getContext('2d'); g.scale(dpr, dpr); draw(g, size);
    return c;
  }

  /* Wrap copies only where a shape actually crosses a tile edge. */
  function wraps(cx, cy, r, s) {
    var xs = [0], ys = [0], out = [];
    if (cx < r) xs.push(1); if (cx > s - r) xs.push(-1);
    if (cy < r) ys.push(1); if (cy > s - r) ys.push(-1);
    for (var i = 0; i < xs.length; i++) for (var j = 0; j < ys.length; j++) out.push([xs[i] * s, ys[j] * s]);
    return out;
  }
  var TILE = {
    /* Quilted cover: indigo fabric, gold diamond stitches. */
    cover: [120, 0, function (g, s) {
      g.fillStyle = '#262b55'; g.fillRect(0, 0, s, s);
      var gr = g.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s * 0.6);
      gr.addColorStop(0, 'rgba(255,255,255,0.07)'); gr.addColorStop(1, 'rgba(0,0,0,0.18)');
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
      g.strokeStyle = 'rgba(201,167,90,0.75)'; g.lineWidth = 1.6; g.setLineDash([5, 4]);
      g.beginPath(); g.moveTo(0, s / 2); g.lineTo(s / 2, 0); g.lineTo(s, s / 2); g.lineTo(s / 2, s); g.closePath(); g.stroke();
    }],
    /* Latex: cream with a pinhole grid. */
    latex: [64, 0, function (g, s) {
      g.fillStyle = '#eee9dc'; g.fillRect(0, 0, s, s);
      g.fillStyle = 'rgba(120,104,72,0.55)';
      var y, xx;
      for (y = 8; y < s; y += 16) for (xx = 8 + ((y / 16) % 2) * 8; xx < s; xx += 16) { g.beginPath(); g.arc(xx, y, 2.6, 0, 6.283); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,0.5)';
      for (y = 8; y < s; y += 16) for (xx = 8 + ((y / 16) % 2) * 8; xx < s; xx += 16) { g.beginPath(); g.arc(xx - 0.8, y - 0.8, 0.9, 0, 6.283); g.fill(); }
    }],
    /* HR foam: coral, open cells. */
    hr: [220, 777, function (g, s) {
      g.fillStyle = '#e98d79'; g.fillRect(0, 0, s, s);
      g.strokeStyle = 'rgba(255,214,196,0.35)'; g.lineWidth = 0.8;
      for (var i = 0; i < 520; i++) {
        var cx = rnd() * s, cy = rnd() * s, r = 2 + rnd() * 7, ry = r * (0.7 + rnd() * 0.4), rot = rnd() * 3, a = 0.12 + rnd() * 0.25;
        g.fillStyle = 'rgba(150,62,48,' + a + ')';
        wraps(cx, cy, r + 1, s).forEach(function (o) {
          g.beginPath(); g.ellipse(cx + o[0], cy + o[1], r, ry, rot, 0, 6.283); g.fill(); g.stroke();
        });
      }
    }],
    /* Bonded foam: dense multicolour chips, as in Kohir's renders. */
    bonded: [240, 778, function (g, s) {
      g.fillStyle = '#5c5f6e'; g.fillRect(0, 0, s, s);
      var cols = ['#e2dccf', '#2f3b63', '#b23a3a', '#e3b23c', '#3c8d6a', '#8a8f9e', '#1d1f2a', '#cfd6e6', '#6aa0c8', '#c96b9b', '#f0efe9'];
      for (var i = 0; i < 1500; i++) {
        var cx = rnd() * s, cy = rnd() * s, w = 3 + rnd() * 10, h = 2 + rnd() * 6, a = rnd() * 3.14, ca = Math.cos(a), sa = Math.sin(a);
        g.fillStyle = cols[Math.floor(rnd() * cols.length)];
        var pts = [[-w / 2, -h / 2], [w / 2, -h / 3], [w / 3, h / 2], [-w / 2, h / 3]];
        wraps(cx, cy, w / 2 + 1, s).forEach(function (o) {
          g.beginPath();
          for (var k = 0; k < 4; k++) { var px = pts[k][0], py = pts[k][1], X = cx + o[0] + px * ca - py * sa, Y = cy + o[1] + px * sa + py * ca; if (k) g.lineTo(X, Y); else g.moveTo(X, Y); }
          g.closePath(); g.fill();
        });
      }
    }]
  };

  /* Only the cover is needed for the first frames. The foam tiles are made in idle time, or on first use. */
  Hero.prototype.makeTiles = function () {
    var self = this, gen = (this.gen = (this.gen || 0) + 1);
    this.tiles = {}; this.patScale = 1 / this.dpr;
    this.tile('cover');
    var idle = window.requestIdleCallback || function (f) { return setTimeout(f, 300); };
    ['latex', 'hr', 'bonded'].forEach(function (n, i) {
      idle(function () { if (self.gen === gen) self.tile(n); }, { timeout: 2500 + i * 600 });
    });
  };
  Hero.prototype.tile = function (name) {
    if (this.tiles[name]) return this.tiles[name];
    var T = TILE[name], s0 = seed;
    if (T[1]) seed = T[1];
    var c = tile(T[0], this.dpr, T[2]);
    seed = s0;
    return (this.tiles[name] = this.x.createPattern(c, 'repeat'));
  };

  Hero.prototype.pat = function (name, sc, ox, oy) {
    var p = this.tile(name);
    if (p.setTransform && window.DOMMatrix) p.setTransform(new DOMMatrix().translateSelf(ox || 0, oy || 0).scaleSelf(this.patScale * (sc || 1)));
    return p;
  };

  /* ---------- the room (night or morning) ---------- */
  Hero.prototype.drawRoom = function (P, s) {
    var x = this.x, W = this.W, H = this.H, w = this.win, b = this.bed, t = s.t;
    /* wall */
    x.fillStyle = P.wall; x.fillRect(-W, -H, W * 3, H * 3);
    var wg = x.createRadialGradient(w.x + w.w / 2, w.y + w.h, 10, w.x + w.w / 2, w.y + w.h, Math.max(W, H) * 0.8);
    wg.addColorStop(0, P.wallHi); wg.addColorStop(1, P.wall);
    x.fillStyle = wg; x.fillRect(-W, -H, W * 3, H * 3);

    /* window content */
    x.save(); x.beginPath(); x.rect(w.x, w.y, w.w, w.h); x.clip();
    var sg = x.createLinearGradient(0, w.y, 0, w.y + w.h);
    sg.addColorStop(0, P.skyT); sg.addColorStop(0.72, P.skyB); sg.addColorStop(1, P.glow);
    x.fillStyle = sg; x.fillRect(w.x, w.y, w.w, w.h);
    var horizon = w.y + w.h * 0.98;
    if (s.night > 0) {
      x.fillStyle = 'rgba(244,236,216,' + (0.9 * s.night) + ')';
      for (var i = 0; i < this.stars.length; i++) {
        var st = this.stars[i], tw = 0.55 + 0.45 * Math.sin(t * st.sp + st.ph);
        x.globalAlpha = s.night * tw; x.fillRect(w.x + st.x * w.w, w.y + st.y * w.h * 0.8, st.r, st.r);
      }
      x.globalAlpha = 1;
      /* moon */
      var mx = w.x + w.w * 0.8, my = w.y + w.h * 0.2, mr = Math.min(w.w, w.h) * 0.05;
      var mg = x.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 5);
      mg.addColorStop(0, 'rgba(243,236,216,' + 0.35 * s.night + ')'); mg.addColorStop(1, 'rgba(243,236,216,0)');
      x.fillStyle = mg; x.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
      x.fillStyle = 'rgba(243,236,216,' + s.night + ')'; x.beginPath(); x.arc(mx, my, mr, 0, 6.283); x.fill();
    }
    if (s.sun > 0) {
      var sx = w.x + w.w * 0.62, sy = lerp(horizon + w.h * 0.06, w.y + w.h * 0.45, s.sun), sr = Math.min(w.w, w.h) * 0.075;
      var sgl = x.createRadialGradient(sx, sy, sr * 0.6, sx, sy, sr * 7);
      sgl.addColorStop(0, 'rgba(255,214,140,0.75)'); sgl.addColorStop(0.4, 'rgba(255,196,140,0.25)'); sgl.addColorStop(1, 'rgba(255,196,140,0)');
      x.fillStyle = sgl; x.fillRect(sx - sr * 7, sy - sr * 7, sr * 14, sr * 14);
      x.fillStyle = '#ffe7b3'; x.beginPath(); x.arc(sx, sy, sr, 0, 6.283); x.fill();
    }
    /* skyline: far row, then near row with minarets and a mast */
    var par = s.par || 0;
    x.fillStyle = P.far;
    for (i = 0; i < this.far.length; i++) { var f = this.far[i]; x.fillRect(w.x + (f.x + par * 0.01) * w.w, horizon - f.h * w.h, f.w * w.w + 1, f.h * w.h); }
    if (s.night > 0) {
      for (i = 0; i < this.lights.length; i++) {
        var L = this.lights[i]; if (L.on < 0.35) continue;
        var bb = L.b, isFar = this.far.indexOf(bb) > -1;
        var lx = w.x + (bb.x + (isFar ? par * 0.01 : par * 0.02) + bb.w * L.u) * w.w, ly = horizon - bb.h * w.h * (1 - L.v * 0.92);
        var fl = 0.6 + 0.4 * Math.sin(t * 0.7 + L.ph);
        x.fillStyle = 'rgba(243,199,122,' + (s.night * fl * (isFar ? 0.55 : 0.9)) + ')';
        x.fillRect(lx, ly, Math.max(1.2, w.w * 0.004), Math.max(1.2, w.w * 0.004));
      }
    }
    x.fillStyle = P.near;
    for (i = 0; i < this.near.length; i++) { var n = this.near[i]; x.fillRect(w.x + (n.x + par * 0.02) * w.w, horizon - n.h * w.h, n.w * w.w + 1, n.h * w.h + 2); }
    /* four-minaret silhouette (generic, drawn from simple shapes) */
    var m = this.minar, mx0 = w.x + (m.x + par * 0.02) * w.w, mw = m.w * w.w, mh = m.h * w.h, base = horizon;
    var tw2 = mw * 0.085, bodyH = mh * 0.5;
    x.beginPath();
    x.rect(mx0 + tw2 * 0.5, base - bodyH, mw - tw2, bodyH);
    x.rect(mx0 + tw2 * 0.2, base - bodyH - mh * 0.05, mw - tw2 * 0.4, mh * 0.05);
    [0, 1].forEach(function (side) {
      var tx = side ? mx0 + mw - tw2 : mx0;
      x.rect(tx, base - mh * 0.9, tw2, mh * 0.9);
      x.rect(tx - tw2 * 0.18, base - mh * 0.62, tw2 * 1.36, mh * 0.025);
      x.rect(tx - tw2 * 0.18, base - mh * 0.78, tw2 * 1.36, mh * 0.025);
      x.moveTo(tx + tw2 * 1.1, base - mh * 0.9);
      x.quadraticCurveTo(tx + tw2 * 1.15, base - mh * 0.97, tx + tw2 * 0.5, base - mh);
      x.quadraticCurveTo(tx - tw2 * 0.15, base - mh * 0.97, tx - tw2 * 0.1, base - mh * 0.9);
      x.closePath();
    });
    [0.3, 0.7].forEach(function (u) { var tx = mx0 + mw * u - tw2 * 0.35; x.rect(tx, base - mh * 0.72, tw2 * 0.7, mh * 0.72); });
    x.fill();
    x.fillStyle = P.wall === NIGHT.wall ? 'rgba(243,199,122,0.22)' : 'rgba(255,255,255,0.22)';
    var ax = mx0 + mw * 0.36, aw = mw * 0.28, ah = bodyH * 0.72;
    x.beginPath(); x.moveTo(ax, base); x.lineTo(ax, base - ah * 0.6);
    x.quadraticCurveTo(ax, base - ah, ax + aw / 2, base - ah); x.quadraticCurveTo(ax + aw, base - ah, ax + aw, base - ah * 0.6);
    x.lineTo(ax + aw, base); x.closePath(); x.fill();
    x.fillStyle = P.near;
    var ma = this.mast, mx1 = w.x + (ma.x + par * 0.02) * w.w;
    x.fillRect(mx1 - w.w * 0.003, horizon - ma.h * w.h, w.w * 0.006, ma.h * w.h);
    if (s.night > 0) { x.fillStyle = 'rgba(255,90,80,' + (s.night * (0.5 + 0.5 * Math.sin(t * 2.2))) + ')'; x.beginPath(); x.arc(mx1, horizon - ma.h * w.h, 2.4, 0, 6.283); x.fill(); }
    /* glass reflection */
    var rg = x.createLinearGradient(w.x, w.y, w.x + w.w, w.y + w.h);
    rg.addColorStop(0, 'rgba(255,255,255,0.05)'); rg.addColorStop(0.5, 'rgba(255,255,255,0)'); rg.addColorStop(0.55, 'rgba(255,255,255,0.04)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = rg; x.fillRect(w.x, w.y, w.w, w.h);
    x.restore();

    /* frame and mullions */
    var fw = Math.max(6, w.w * 0.022);
    x.fillStyle = P.frame;
    x.fillRect(w.x - fw, w.y - fw, w.w + fw * 2, fw);
    x.fillRect(w.x - fw, w.y + w.h, w.w + fw * 2, fw);
    x.fillRect(w.x - fw, w.y, fw, w.h);
    x.fillRect(w.x + w.w, w.y, fw, w.h);
    x.fillRect(w.x + w.w / 2 - fw / 3, w.y, fw / 1.5, w.h);
    x.fillRect(w.x, w.y + w.h * 0.42 - fw / 3, w.w, fw / 1.5);
    x.fillStyle = P.sill; x.fillRect(w.x - fw * 2, w.y + w.h + fw, w.w + fw * 4, fw * 0.9);

    /* light beam from the window */
    x.save(); x.globalCompositeOperation = 'lighter';
    var beamA = s.night > 0 ? 0.05 * s.night : 0.12 * s.sun;
    var bg = x.createLinearGradient(0, w.y + w.h, 0, this.floorY + H * 0.1);
    var beamC = s.night > 0 ? '#9fb0ff' : '#ffd8a0';
    bg.addColorStop(0, this.rgba(beamC, beamA)); bg.addColorStop(1, this.rgba(beamC, 0));
    x.fillStyle = bg;
    x.beginPath(); x.moveTo(w.x, w.y + w.h); x.lineTo(w.x + w.w, w.y + w.h); x.lineTo(w.x + w.w * 0.82, this.floorY + H * 0.12); x.lineTo(w.x - w.w * 0.5, this.floorY + H * 0.12); x.closePath(); x.fill();
    x.restore();

    /* floor */
    x.fillStyle = P.floor; x.fillRect(-W, this.floorY, W * 3, H * 2);

    /* bedside table: a phone glowing at 2:47 am, chai in the morning */
    var tbw = b.w * 0.11, tbx = b.x - tbw * 1.25, tby = b.y - b.topH * 0.25, tbh = this.floorY - tby;
    if (tbx > -tbw) {
      x.fillStyle = P.bedFrame; x.fillRect(tbx, tby, tbw, tbh * 0.12); x.fillRect(tbx + tbw * 0.08, tby, tbw * 0.84, tbh);
      x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(tbx + tbw * 0.15, tby + tbh * 0.3, tbw * 0.7, 2);
      if (s.night > 0) {
        var phx = tbx + tbw * 0.3, phy = tby - 3, phw = tbw * 0.4;
        var pg = x.createRadialGradient(phx + phw / 2, phy, 2, phx + phw / 2, phy, tbw * 1.6);
        pg.addColorStop(0, 'rgba(170,190,255,' + (0.35 * s.night * (0.85 + 0.15 * Math.sin(t * 1.3))) + ')'); pg.addColorStop(1, 'rgba(170,190,255,0)');
        x.fillStyle = pg; x.fillRect(phx - tbw * 1.6, phy - tbw * 1.6, phw + tbw * 3.2, tbw * 3.2);
        x.fillStyle = 'rgba(210,222,255,' + s.night + ')'; x.fillRect(phx, phy - 2, phw, 3);
      }
      if (s.sun > 0) {
        var cx2 = tbx + tbw * 0.5, cy2 = tby, cw = tbw * 0.26, ch = tbw * 0.26;
        x.fillStyle = 'rgba(246,239,227,' + s.sun + ')';
        x.beginPath(); x.moveTo(cx2 - cw / 2, cy2 - ch); x.lineTo(cx2 + cw / 2, cy2 - ch); x.lineTo(cx2 + cw * 0.38, cy2); x.lineTo(cx2 - cw * 0.38, cy2); x.closePath(); x.fill();
        x.fillStyle = 'rgba(176,112,64,' + s.sun + ')'; x.fillRect(cx2 - cw * 0.45, cy2 - ch * 0.98, cw * 0.9, ch * 0.16);
        x.strokeStyle = 'rgba(255,255,255,' + 0.55 * s.sun + ')'; x.lineWidth = 1.5;
        for (var si = 0; si < 3; si++) {
          var sx0 = cx2 + (si - 1) * cw * 0.28, ph0 = t * 1.1 + si * 1.7;
          x.beginPath(); x.moveTo(sx0, cy2 - ch * 1.1);
          for (var sj = 1; sj <= 8; sj++) x.lineTo(sx0 + Math.sin(ph0 + sj * 0.8) * cw * 0.12, cy2 - ch * 1.1 - sj * ch * 0.22);
          x.globalAlpha = 0.6; x.stroke(); x.globalAlpha = 1;
        }
      }
    }

    /* the bed */
    var bx = b.x, by = b.y, bw = b.w, fh = b.faceH, th = b.topH, inset = bw * 0.06;
    x.fillStyle = P.bedFrame;
    x.fillRect(bx - bw * 0.015, by + fh, bw * 1.03, fh * 0.55);
    x.fillRect(bx, by + fh * 1.5, bw * 0.03, this.floorY - (by + fh * 1.5) + 2);
    x.fillRect(bx + bw * 0.97, by + fh * 1.5, bw * 0.03, this.floorY - (by + fh * 1.5) + 2);
    /* mattress top (perspective trapezoid) */
    x.fillStyle = P.top;
    x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + bw, by); x.lineTo(bx + bw - inset, by - th); x.lineTo(bx + inset, by - th); x.closePath(); x.fill();
    /* pillows */
    x.fillStyle = P.pillow;
    for (var pi = 0; pi < 2; pi++) {
      var px = bx + inset + bw * 0.06 + pi * (bw * 0.44), pw = bw * 0.34, ph = th * 0.42, py = by - th * 0.92;
      x.beginPath(); x.ellipse(px + pw / 2, py + ph / 2, pw / 2, ph / 2, 0, 0, 6.283); x.fill();
    }
    /* mattress front face, quilted */
    x.save(); x.beginPath(); x.rect(bx, by, bw, fh); x.clip();
    x.fillStyle = P.face; x.fillRect(bx, by, bw, fh);
    if (s.night > 0.01) { x.globalAlpha = s.night; x.fillStyle = this.pat('cover', fh / 120, bx, by); x.fillRect(bx, by, bw, fh); x.globalAlpha = 1; }
    if (s.night < 0.99) {
      x.strokeStyle = this.rgba('#145638', 0.32 * (1 - s.night)); x.lineWidth = 1; x.setLineDash([4, 3]);
      var step = fh * 0.9;
      for (var qx = bx - fh; qx < bx + bw + fh; qx += step) { x.beginPath(); x.moveTo(qx, by); x.lineTo(qx + fh, by + fh); x.moveTo(qx + fh, by); x.lineTo(qx, by + fh); x.stroke(); }
      x.setLineDash([]);
    }
    var fg = x.createLinearGradient(0, by, 0, by + fh);
    fg.addColorStop(0, 'rgba(0,0,0,0)'); fg.addColorStop(1, 'rgba(0,0,0,0.18)');
    x.fillStyle = fg; x.fillRect(bx, by, bw, fh);
    x.restore();
    /* blanket: restless at night, calm and folded in the morning */
    var r = s.restless, bt = by - th * 0.55, amp = th * 0.16 * r;
    x.fillStyle = P.blanket;
    x.beginPath(); x.moveTo(bx + inset * 0.55, bt);
    var steps = 28;
    for (var k = 0; k <= steps; k++) {
      var u = k / steps, xx2 = lerp(bx + inset * 0.55, bx + bw - inset * 0.55, u);
      var yy = bt + Math.sin(u * 7.5 + t * 0.9) * amp * 0.6 + Math.sin(u * 13 - t * 0.6) * amp * 0.35 - Math.sin(u * 3.14) * th * 0.1 * r;
      x.lineTo(xx2, yy);
    }
    x.lineTo(bx + bw + bw * 0.004, by + fh * (0.55 + 0.25 * r)); x.lineTo(bx - bw * 0.004, by + fh * (0.55 + 0.25 * r)); x.closePath(); x.fill();
    /* fold line, the drape over the front, and soft shading */
    x.fillStyle = P.blanketSh;
    x.beginPath(); x.moveTo(bx - bw * 0.004, by); x.lineTo(bx + bw + bw * 0.004, by);
    for (k = steps; k >= 0; k--) { var u2 = k / steps; x.lineTo(lerp(bx, bx + bw, u2), by + fh * (0.55 + 0.25 * r) + Math.sin(u2 * 9 + t * 0.7) * fh * 0.12 * r); }
    x.closePath(); x.fill();
    if (r < 0.5) {
      x.strokeStyle = this.rgba('#ffffff', 0.5 * (1 - r)); x.lineWidth = 2;
      x.beginPath(); x.moveTo(bx + inset * 0.6, bt + th * 0.12); x.lineTo(bx + bw - inset * 0.6, bt + th * 0.12); x.stroke();
    }

    /* morning dust in the sunbeam */
    if (s.sun > 0.05) {
      x.fillStyle = 'rgba(255,240,210,0.55)';
      for (i = 0; i < this.motes.length; i++) {
        var mo = this.motes[i], mxx = w.x + (mo.x * 1.2 - 0.2) * w.w + Math.sin(t * 0.3 + mo.ph) * 8, myy = w.y + w.h + ((mo.y + t * mo.sp) % 1) * (this.floorY - w.y - w.h);
        x.globalAlpha = s.sun * 0.6 * (0.5 + 0.5 * Math.sin(t + mo.ph)); x.fillRect(mxx, myy, mo.s, mo.s);
      }
      x.globalAlpha = 1;
    }
  };

  Hero.prototype.rgba = function (h, a) { var c = hex(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; };

  /* ---------- inside the mattress ---------- */
  Hero.prototype.drawInside = function (camN, s) {
    var x = this.x, W = this.W, H = this.H, t = s.t;
    var total = 0, i; for (i = 0; i < LAYERS.length; i++) total += LAYERS[i].h * H;
    var camY = camN * (total - H);
    x.save(); x.translate(0, -camY);
    var y = 0, drift = t * 6;
    for (i = 0; i < LAYERS.length; i++) {
      var L = LAYERS[i], lh = L.h * H;
      if (y + lh < camY - 2 || y > camY + H + 2) { y += lh; continue; }
      if (L.id === 'cover') {
        x.fillStyle = this.pat('cover', 1.35, 0, 0); x.fillRect(0, y, W, lh);
        var cg = x.createLinearGradient(0, y, 0, y + lh); cg.addColorStop(0, 'rgba(10,12,34,0.35)'); cg.addColorStop(1, 'rgba(10,12,34,0)');
        x.fillStyle = cg; x.fillRect(0, y, W, lh);
      } else if (L.id === 'latex') {
        x.fillStyle = this.pat('latex', this.small ? 1 : 1.4, drift * 0.2, 0); x.fillRect(0, y, W, lh);
        /* seven zones light up in turn as you pass through */
        var lp = seg(s.p, 0.40, 0.53);
        for (var z = 0; z < 7; z++) {
          var on = clamp((lp * 8.2 - z) * 1.2), pulse = 0.75 + 0.25 * Math.sin(t * 1.6 + z);
          if (on <= 0) continue;
          var zx = W * z / 7, zw = W / 7;
          var zg = x.createLinearGradient(zx, 0, zx + zw, 0);
          zg.addColorStop(0, 'rgba(201,167,90,0)'); zg.addColorStop(0.5, 'rgba(201,167,90,' + (0.32 * on * pulse) + ')'); zg.addColorStop(1, 'rgba(201,167,90,0)');
          x.fillStyle = zg; x.fillRect(zx, y, zw, lh);
        }
        x.strokeStyle = 'rgba(160,138,90,0.25)'; x.lineWidth = 1;
        for (z = 1; z < 7; z++) { x.beginPath(); x.moveTo(W * z / 7, y); x.lineTo(W * z / 7, y + lh); x.stroke(); }
      } else if (L.id === 'hr') {
        x.fillStyle = '#e98d79'; x.fillRect(0, y, W, lh);
        var br = 1 + 0.025 * Math.sin(t * 0.9);
        x.save(); x.translate(W / 2, y + lh / 2); x.scale(br, br); x.translate(-W / 2, -(y + lh / 2));
        x.fillStyle = this.pat('hr', this.small ? 1.1 : 1.6, -drift * 0.15, 0); x.fillRect(-20, y - 20, W + 40, lh + 40);
        x.restore();
      } else {
        x.fillStyle = this.pat('bonded', this.small ? 1 : 1.35, drift * 0.1, 0); x.fillRect(0, y, W, lh);
      }
      /* seam to the next layer */
      if (i > 0) {
        var sg2 = x.createLinearGradient(0, y - 18, 0, y + 18);
        sg2.addColorStop(0, 'rgba(10,12,34,0)'); sg2.addColorStop(0.5, 'rgba(10,12,34,0.35)'); sg2.addColorStop(1, 'rgba(10,12,34,0)');
        x.fillStyle = sg2; x.fillRect(0, y - 18, W, 36);
        x.fillStyle = 'rgba(201,167,90,0.8)'; x.fillRect(0, y - 0.5, W, 1);
      }
      y += lh;
    }
    x.restore();
    /* depth: floating specks and a vignette */
    x.fillStyle = 'rgba(246,239,227,0.5)';
    for (i = 0; i < this.motes.length; i++) {
      var mo = this.motes[i];
      x.globalAlpha = 0.35 + 0.35 * Math.sin(t * 0.8 + mo.ph);
      x.fillRect(mo.x * W, ((mo.y - t * mo.sp * 0.6 - camN * 0.8) % 1 + 1) % 1 * H, mo.s * 1.4, mo.s * 1.4);
    }
    x.globalAlpha = 1;
  };

  Hero.prototype.vignette = function (a) {
    var x = this.x, W = this.W, H = this.H;
    var g = x.createRadialGradient(W * 0.55, H * 0.5, Math.min(W, H) * 0.3, W * 0.55, H * 0.5, Math.max(W, H) * 0.85);
    g.addColorStop(0, 'rgba(10,12,34,0)'); g.addColorStop(1, 'rgba(10,12,34,' + a + ')');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
  };

  /* ---------- one frame at progress p (0..1) ---------- */
  Hero.prototype.frame = function (p, t) {
    var x = this.x, W = this.W, H = this.H, f = this.focus;
    x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    var s = { p: p, t: t };
    var zoomIn = easeIO(seg(p, 0.24, 0.38));
    var inA = seg(p, 0.33, 0.39);
    var outA = seg(p, 0.81, 0.87);
    var zoomOut = easeOut(seg(p, 0.81, 0.93));
    var cam;
    if (p < 0.76) { var lc = seg(p, 0.38, 0.76); cam = lc * 0.9 + easeIO(lc) * 0.1; }
    else cam = 1 - easeIn(seg(p, 0.76, 0.85));

    var showNight = p < 0.39, showInside = inA > 0 && outA < 1, showMorning = p > 0.8;

    if (showNight) {
      s.night = 1; s.sun = 0; s.restless = 1; s.par = -seg(p, 0, 0.24) * 1.2;
      var z = lerp(1, 1.08, easeOut(seg(p, 0, 0.24))) * lerp(1, 10, zoomIn);
      var k = zoomIn;
      x.save();
      x.translate(lerp(f.x, W / 2, k), lerp(f.y, H / 2, k)); x.scale(z, z); x.translate(-f.x, -f.y);
      this.drawRoom(NIGHT, s);
      x.restore();
      this.vignette(0.55);
    }
    if (showMorning && (!showInside || outA > 0)) {
      var dl = seg(p, 0.84, 0.97);
      var Pm = mixPal(DAWN, MORNING, easeOut(dl));
      var sm = { p: p, t: t, night: 0, sun: easeOut(seg(p, 0.83, 0.99)), restless: 0, par: 0 };
      var z2 = lerp(10, 1, zoomOut);
      x.save(); x.globalAlpha = 1;
      x.translate(lerp(W / 2, f.x, zoomOut), lerp(H / 2, f.y, zoomOut)); x.scale(z2, z2); x.translate(-f.x, -f.y);
      this.drawRoom(Pm, sm);
      x.restore();
    }
    if (showInside) {
      var a = showNight ? inA : (showMorning ? 1 - outA : 1);
      x.save(); x.globalAlpha = a;
      if (a < 1 && a > 0) {
        var sc = showNight ? lerp(1.25, 1, inA) : lerp(1, 0.8, outA);
        x.translate(W / 2, H / 2); x.scale(sc, sc); x.translate(-W / 2, -H / 2);
      }
      this.drawInside(clamp(cam), s);
      x.restore();
      x.save(); x.globalAlpha = a; this.vignette(0.45); x.restore();
    }
  };

  window.KohirHero = Hero;
})();
