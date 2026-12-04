/* Kohir Mattresses: page behaviour. Plain JS, no build step.
   Data comes from products.json (inline copy for instant paint, fetched copy wins if it changed). */
(function () {
  'use strict';
  var root = document.documentElement;
  var REDUCE = root.classList.contains('reduce');
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b === undefined ? 1 : b, Math.max(a || 0, v)); };
  var fmt = function (n) { return '₹' + new Intl.NumberFormat('en-IN').format(n); };
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  /* ------------------------------------------------------------ data */
  var inlineEl = document.getElementById('kohir-data');
  var DATA = null;
  try { DATA = JSON.parse(inlineEl.textContent); } catch (e) { DATA = null; }

  var state = {
    persona: null, model: 'blue-morning', modelChosen: false,
    size: 'queen', sizeChosen: false, len: '', wid: '',
    quiz: {}, explorerModel: 'blue-morning', layer: -1, lang: 'en'
  };

  function model(id) { return DATA.models.filter(function (m) { return m.id === id; })[0]; }
  function mat(k) {
    if (k === 'cover') return { label: 'Quilted cover', short: 'Cover', density: null, color: '#F6EFE3', does: 'The quilted top you lie on. It holds the layers together and feels smooth to the touch.' };
    return DATA.materials[k];
  }
  function visibleModels() { return DATA.models.filter(function (m) { return !m.hidden && m.layers; }); }
  function explorerModels() { return visibleModels().filter(function (m) { return !m.layersConfirm; }); }
  function title(m) { return m.name + ' · ' + m.heightIn + ' in'; }
  function layersShort(m) { return m.layers.map(function (l) { return mat(l.m).short + ' ' + l.mm; }).join(' · ') + ' mm'; }
  function sizeFlagged(m, sid) { return (m.flags || []).some(function (f) { return f.confirm && f.field === 'prices.' + sid; }); }
  function priceFor(m, sid) {
    if (!m || m.pricesConfirm || !m.prices || sizeFlagged(m, sid)) return null;
    return typeof m.prices[sid] === 'number' ? m.prices[sid] : null;
  }
  function priceRange(m) {
    if (!m || m.pricesConfirm || !m.prices) return null;
    var ids = DATA.sizes.map(function (s) { return s.id; }).filter(function (sid) { return priceFor(m, sid) !== null; });
    if (!ids.length) return null;
    return { lo: priceFor(m, ids[0]), loName: sizeName(ids[0]), hi: priceFor(m, ids[ids.length - 1]), hiName: sizeName(ids[ids.length - 1]) };
  }
  function sizeName(sid) { var s = DATA.sizes.filter(function (x) { return x.id === sid; })[0]; return s ? s.name : 'Custom'; }
  function altText(m) { return 'Kohir ' + m.name + ' layers, top to bottom: ' + m.layers.map(function (l) { return mat(l.m).label + ' ' + l.mm + ' mm'; }).join(', '); }
  function setText(sel, txt) { $$(sel).forEach(function (el) { el.textContent = txt; }); }

  /* ------------------------------------------------------------ tracking */
  var CFG = window.KOHIR_CONFIG || {};
  window.dataLayer = window.dataLayer || [];
  (function loadTags() {
    if (CFG.GA4_ID) {
      var s = document.createElement('script'); s.async = true;
      s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(CFG.GA4_ID);
      document.head.appendChild(s);
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date()); window.gtag('config', CFG.GA4_ID);
    }
    if (CFG.META_PIXEL_ID) {
      /* Meta Pixel base code, unminified. */
      var n = window.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!window._fbq) window._fbq = n;
      n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
      var t = document.createElement('script'); t.async = true; t.src = 'https://connect.facebook.net/en_US/fbevents.js';
      document.head.appendChild(t);
      window.fbq('init', CFG.META_PIXEL_ID); window.fbq('track', 'PageView');
    }
  })();
  var META_STD = { whatsapp_click: 'Contact', call_click: 'Contact', configurator_used: 'CustomizeProduct' };
  function track(name, params) {
    params = params || {};
    window.dataLayer.push(Object.assign({ event: name }, params));
    if (window.gtag) window.gtag('event', name, params);
    if (window.fbq) {
      if (META_STD[name]) window.fbq('track', META_STD[name], params);
      window.fbq('trackCustom', name, params);
    }
  }
  window.kohirTrack = track;

  /* ------------------------------------------------------------ WhatsApp */
  var PERSONA_LINE = {
    back: 'my back, I wake up stiff', parents: 'my parents',
    couple: 'our new home', diwan: 'a diwan or guest bed'
  };
  function sizeLine() {
    if (state.size === 'custom') {
      return (state.len && state.wid) ? 'Custom, ' + state.len + ' x ' + state.wid + ' in' : 'Custom size, I will send the measurement';
    }
    return state.sizeChosen ? sizeName(state.size) : 'Not sure yet';
  }
  function waText(kind, loc) {
    var m = model(state.model);
    var useModel = state.modelChosen || loc === 'configurator' || loc === 'quiz';
    var lines;
    if (kind === 'gift') {
      lines = ['Hi Kohir Mattresses, I want to send a mattress to my parents.',
        'Mattress: ' + (useModel && m ? title(m) : 'please suggest one'),
        'Their area in Hyderabad: ', 'A good time to call them: '];
    } else if (kind === 'review') {
      lines = ['Hi Kohir Mattresses, I bought a mattress from you. Here is how I sleep on it now: '];
    } else {
      lines = ['Hi Kohir Mattresses, I would like my size and price.',
        'Mattress: ' + (useModel && m ? title(m) : 'not sure yet, please suggest one'),
        'Bed size: ' + (loc === 'configurator' ? sizeLineForced() : sizeLine())];
      if (state.persona) lines.push('It is for: ' + PERSONA_LINE[state.persona]);
    }
    lines.push('(Sent from your website)');
    return lines.join('\n');
  }
  function sizeLineForced() { var was = state.sizeChosen; state.sizeChosen = true; var l = sizeLine(); state.sizeChosen = was; return l; }
  function updateWA() {
    if (!DATA) return;
    $$('[data-wa]').forEach(function (a) {
      a.href = 'https://wa.me/' + DATA.business.whatsapp + '?text=' + encodeURIComponent(waText(a.getAttribute('data-wa'), a.getAttribute('data-loc')));
    });
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a');
    if (!a) return;
    if (a.hasAttribute('data-wa')) {
      track('whatsapp_click', { location: a.getAttribute('data-loc') || '', kind: a.getAttribute('data-wa'), model: state.modelChosen ? state.model : '', size: state.sizeChosen ? state.size : '', persona: state.persona || '' });
      try { sessionStorage.setItem('kohir.contacted', '1'); } catch (er) {}
      hideNudge();
    } else if (a.hasAttribute('data-call')) {
      track('call_click', { location: a.getAttribute('data-loc') || '' });
      try { sessionStorage.setItem('kohir.contacted', '1'); } catch (er) {}
    } else if (a.hasAttribute('data-directions')) {
      track('directions_click', {});
    }
  });

  /* ------------------------------------------------------------ persona + pick */
  function renderPick() {
    var P = state.persona && DATA.personas[state.persona];
    if (P) {
      setText('[data-persona-text="headline"]', P.headline);
      setText('[data-persona-text="sub"]', P.sub);
      setText('[data-persona-text="why"]', P.why);
      var eb = $('#pick-eyebrow'); if (eb) eb.textContent = 'Our honest pick · ' + P.short;
    }
    var m = model(P ? P.model : state.model) || model('blue-morning');
    setText('[data-model-text="notFor"]', m.notFor);
    setText('[data-model-text="range"]', m.range);
    setText('[data-model-text="title"]', title(m));
    setText('[data-model-text="layersShort"]', layersShort(m));
    var r = priceRange(m);
    setText('[data-model-text="from"]', r ? 'From ' + fmt(r.lo) + ' for a ' + r.loName.toLowerCase() : 'Price on WhatsApp for your size');
    $$('[data-model-img]').forEach(function (img) { img.src = m.image; img.alt = altText(m); });
  }
  function applyPersona(id, opts) {
    opts = opts || {};
    var P = DATA.personas[id];
    if (!P) return;
    state.persona = id; root.setAttribute('data-persona', id);
    state.model = P.model; state.modelChosen = true;
    $$('[data-persona-btn]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-persona-btn') === id)); });
    renderPick();
    if (explorerModels().some(function (m) { return m.id === P.model; })) setExplorerModel(P.model);
    setCfgModel(P.model);
    updateWA();
    store.set('kohir.persona', id);
    if (opts.track) track('persona_chosen', { persona: id });
    if (opts.scroll) scrollToEl($('#pick'));
  }
  $$('[data-persona-btn]').forEach(function (b) {
    b.addEventListener('click', function () { applyPersona(b.getAttribute('data-persona-btn'), { track: true, scroll: true }); });
  });

  /* ------------------------------------------------------------ explorer (lists + lazy 3D) */
  var EX = { api: null, userDriven: false, loading: false };
  var tabsEl = $('#model-tabs'), layerList = $('#layer-list'), layerInfo = $('#layer-info');
  var stage = $('#stage'), fallbackImg = $('#stage-fallback'), slider = $('#explode');

  function renderTabs() {
    if (!tabsEl) return;
    tabsEl.innerHTML = '';
    explorerModels().forEach(function (m) {
      var b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'tab'); b.id = 'tab-' + m.id;
      b.setAttribute('aria-controls', 'layer-list');
      b.textContent = m.name.replace(/^Ortho /, '') + ' · ' + m.heightIn + ' in';
      b.dataset.model = m.id;
      b.addEventListener('click', function () { setExplorerModel(m.id); track('explorer_model', { model: m.id }); });
      tabsEl.appendChild(b);
    });
    tabsEl.addEventListener('keydown', function (e) {
      var tabs = $$('[role=tab]', tabsEl), i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      var n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (n === undefined) return;
      e.preventDefault(); n = (n + tabs.length) % tabs.length;
      tabs[n].focus(); tabs[n].click();
    });
  }
  function setExplorerModel(id) {
    var m = model(id); if (!m || !tabsEl) return;
    state.explorerModel = id; state.layer = -1;
    $$('[role=tab]', tabsEl).forEach(function (t) {
      var on = t.dataset.model === id;
      t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
    });
    layerList.setAttribute('aria-labelledby', 'tab-' + id);
    renderLayerList(m);
    fallbackImg.src = m.image; fallbackImg.alt = altText(m);
    if (EX.api) EX.api.setModel(m);
    showLayerInfo(-1);
  }
  function stackOf(m) { return [{ m: 'cover', mm: null }].concat(m.layers); }
  function renderLayerList(m) {
    layerList.innerHTML = '';
    stackOf(m).forEach(function (L, i) {
      var M = mat(L.m), li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.setAttribute('aria-pressed', 'false'); b.dataset.idx = i;
      b.innerHTML = '<span class="sw" style="background:' + M.color + '"></span><span></span><span class="mono"></span>';
      b.children[1].textContent = M.label;
      b.children[2].textContent = M.density ? 'density ' + M.density + (L.mm ? ' · ' + L.mm + ' mm' : '') : 'top';
      b.addEventListener('click', function () { selectLayer(state.layer === i ? -1 : i, true); });
      li.appendChild(b); layerList.appendChild(li);
    });
  }
  function showLayerInfo(i) {
    var m = model(state.explorerModel), meta = $('.layer-info__meta', layerInfo), txt = $('.layer-info__text', layerInfo);
    if (i < 0) {
      meta.textContent = 'Tap a layer';
      txt.textContent = 'Every layer shows its density. Higher density means more foam packed into the same space.';
      return;
    }
    var L = stackOf(m)[i], M = mat(L.m);
    meta.textContent = i === 0 ? 'Top · ' + M.label : 'Layer 0' + i + ' · ' + M.label + ' · density ' + M.density + ' · ' + L.mm + ' mm';
    txt.textContent = M.does;
  }
  function selectLayer(i, fromList) {
    state.layer = i;
    $$('button', layerList).forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.idx === i)); });
    showLayerInfo(i);
    if (EX.api && fromList) EX.api.select(i);
    if (i >= 0) track('layer_tapped', { model: state.explorerModel, layer: i });
  }
  function webglOK() {
    try { var c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; }
  }
  function loadExplorer() {
    if (EX.loading || EX.api) return;
    EX.loading = true;
    if (!webglOK() || location.protocol === 'file:') { degradeExplorer(); return; }
    import(new URL('assets/js/explorer.js', document.baseURI).href).then(function (mod) {
      EX.api = mod.mountExplorer(stage, {
        onSelect: function (i) { selectLayer(i, false); if (i >= 0) EX.userDriven = true; }
      });
      EX.api.setModel(model(state.explorerModel));
      EX.api.setExplode(slider.value / 100);
      stage.classList.add('is-3d');
      stage.addEventListener('explode', function (e) { EX.userDriven = true; slider.value = Math.round(e.detail * 100); });
    }).catch(degradeExplorer);
  }
  function degradeExplorer() {
    var lab = slider && slider.closest('label'); if (lab) lab.hidden = true;
    var hint = $('.stage__hint', stage); if (hint) hint.hidden = true;
  }
  if (slider) slider.addEventListener('input', function () { EX.userDriven = true; if (EX.api) EX.api.setExplode(slider.value / 100); });
  if (stage && 'IntersectionObserver' in window) {
    var exIO = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { loadExplorer(); exIO.disconnect(); } }, { rootMargin: '600px 0px' });
    exIO.observe(stage);
  } else if (stage) loadExplorer();

  /* ------------------------------------------------------------ quiz */
  var quizForm = $('#quiz'), quizResult = $('#quiz-result');
  function quizPick(a) {
    var id;
    if (a.feel === 'firm') id = (a.pain === 'no' && a.pos !== 'back') ? 'star-glory' : 'blue-morning';
    else if (a.feel === 'mid') id = a.pain === 'yes' ? 'blue-morning' : 'vitara';
    else id = (a.pain === 'yes' || a.pos === 'stomach') ? 'vitara' : 'softy';
    var why;
    if (id === 'blue-morning') {
      var reason = a.pain === 'yes' ? 'a back that wakes up stiff' : a.pain === 'some' ? 'the mornings your back complains' : a.pos === 'side' ? 'side sleeping' : 'the firm feel you asked for';
      why = 'Firm zoned latex for ' + reason + '. Seven zones push back under your hips and give a little under your shoulders, and the 95-density core keeps your spine from sinking.';
      if (a.feel === 'mid') why = 'You asked for in between, and your back hurts most days, so we lean firm. ' + why;
    } else if (id === 'star-glory') {
      why = 'The firm feel you asked for, at 6 inches and a lower price. The same zoned latex on top, over a dense bonded core.';
    } else if (id === 'vitara') {
      why = a.pain === 'yes' ? 'You like a softer bed, but your back needs support. Vitara puts a soft top over a 95-density core, so you get both.'
        : a.pos === 'stomach' ? 'Soft on top, firm underneath, so your hips do not sink when you sleep on your stomach.'
        : 'A soft top over a dense core. Comfortable on day one, and it keeps its shape.';
    } else {
      why = 'Ten inches with a plush top that hugs you' + (a.pos === 'side' ? ' and gives your shoulders room when you sleep on your side' : '') + '. The 95-density core underneath stops you rolling into the middle.';
    }
    return { id: id, why: why };
  }
  if (quizForm) {
    quizForm.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-q]'); if (!b) return;
      var q = b.getAttribute('data-q');
      state.quiz[q] = b.getAttribute('data-v');
      $$('button[data-q="' + q + '"]', quizForm).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      paintQuizSteps();
      if (state.quiz.pos && state.quiz.pain && state.quiz.feel) showQuizResult();
      else {
        var next = $$('.quiz__step', quizForm).filter(function (s) { return !$('[aria-pressed=true]', s); })[0];
        if (next && window.innerWidth < 760) scrollToEl(next, -110);
      }
    });
    paintQuizSteps();
  }
  function paintQuizSteps() {
    var firstOpen = true;
    $$('.quiz__step', quizForm).forEach(function (s) {
      var done = !!$('[aria-pressed=true]', s);
      s.classList.toggle('is-later', !done && !firstOpen);
      if (!done) firstOpen = false;
    });
  }
  function showQuizResult() {
    var r = quizPick(state.quiz), m = model(r.id);
    state.model = r.id; state.modelChosen = true;
    $('#quiz-name').textContent = title(m);
    $('#quiz-why').textContent = r.why;
    var pr = priceRange(m);
    $('#quiz-price').textContent = pr ? pr.loName + ' ' + fmt(pr.lo) + ' to ' + pr.hiName + ' ' + fmt(pr.hi) + '. Your exact size on WhatsApp.' : 'Price for your size on WhatsApp.';
    var img = $('#quiz-img'); img.src = m.image; img.alt = altText(m);
    quizResult.hidden = false;
    setCfgModel(r.id);
    if (explorerModels().some(function (x) { return x.id === r.id; })) setExplorerModel(r.id);
    updateWA();
    track('quiz_completed', { model: r.id, pos: state.quiz.pos, pain: state.quiz.pain, feel: state.quiz.feel });
    var h = $('#quiz-name'); h.tabIndex = -1;
    scrollToEl(quizResult, -120, function () { h.focus({ preventScroll: true }); });
  }
  var qr = $('#quiz-reset');
  if (qr) qr.addEventListener('click', function () {
    state.quiz = {}; quizResult.hidden = true;
    $$('button[data-q]', quizForm).forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
    paintQuizSteps();
    var first = $('button[data-q]', quizForm); scrollToEl(quizForm, -140, function () { first.focus({ preventScroll: true }); });
  });

  /* ------------------------------------------------------------ configurator */
  var cfgModels = $('#cfg-models'), cfgSizes = $('#cfg-sizes'), cfgCustom = $('#cfg-custom');
  var FEEL = { firm: 'firm', 'medium-soft': 'soft top', soft: 'plush' };
  function chip(name, value, label, small) {
    var l = document.createElement('label'); l.className = 'chip';
    var i = document.createElement('input'); i.type = 'radio'; i.name = name; i.value = value;
    var s = document.createElement('span'); s.textContent = label;
    if (small) { var sm = document.createElement('small'); sm.textContent = small; s.appendChild(sm); }
    l.appendChild(i); l.appendChild(s); return l;
  }
  function renderCfg() {
    if (!cfgModels) return;
    cfgModels.innerHTML = ''; cfgSizes.innerHTML = '';
    visibleModels().forEach(function (m) { cfgModels.appendChild(chip('cfg-model', m.id, m.name.replace(/^Ortho /, ''), m.heightIn + ' in · ' + (FEEL[m.feel] || m.feel))); });
    DATA.sizes.forEach(function (s) { cfgSizes.appendChild(chip('cfg-size', s.id, s.name)); });
    cfgSizes.appendChild(chip('cfg-size', 'custom', 'Custom', 'your inches'));
    syncCfg();
  }
  function syncCfg() {
    $$('input[name=cfg-model]', cfgModels).forEach(function (i) { i.checked = i.value === state.model; });
    $$('input[name=cfg-size]', cfgSizes).forEach(function (i) { i.checked = i.value === state.size; });
    cfgCustom.hidden = state.size !== 'custom';
    var m = model(state.model), price = state.size === 'custom' ? null : priceFor(m, state.size);
    $('#cfg-title').textContent = title(m);
    $('#cfg-size-label').textContent = state.size === 'custom' ? (state.len && state.wid ? 'Custom · ' + state.len + ' × ' + state.wid + ' in' : 'Custom size') : sizeName(state.size);
    var out = $('#cfg-price');
    out.textContent = price !== null ? fmt(price) : (state.size === 'custom' ? 'Custom sizes are priced on WhatsApp' : 'Price on WhatsApp for your size');
    out.classList.toggle('is-ask', price === null);
    var img = $('#cfg-img'); img.src = m.image; img.alt = altText(m);
    /* Cost per night only when this model's warranty years are confirmed in products.json. */
    var night = $('#cfg-night'), wy = m.warrantyYears || {};
    if (night) {
      var show = price !== null && wy.value && !wy.confirm;
      night.hidden = !show;
      if (show) night.textContent = 'About ' + fmt(Math.round(price / (wy.value * 365))) + ' a night over its ' + wy.value + '-year warranty';
    }
  }
  function setCfgModel(id) { if (!model(id) || model(id).hidden) return; state.model = id; if (cfgModels) syncCfg(); }
  var cfgTimer = 0;
  function cfgChanged() {
    syncCfg(); updateWA();
    clearTimeout(cfgTimer);
    cfgTimer = setTimeout(function () { track('configurator_used', { model: state.model, size: state.size }); }, 700);
  }
  if (cfgModels) {
    cfgModels.addEventListener('change', function (e) { state.model = e.target.value; state.modelChosen = true; cfgChanged(); });
    cfgSizes.addEventListener('change', function (e) {
      state.size = e.target.value; state.sizeChosen = true; cfgChanged();
      if (state.size === 'custom') $('#cfg-len').focus();
    });
    ['cfg-len', 'cfg-wid'].forEach(function (id) {
      $('#' + id).addEventListener('input', function (e) {
        var v = e.target.value.replace(/[^\d.]/g, '').slice(0, 5);
        state[id === 'cfg-len' ? 'len' : 'wid'] = v; cfgChanged();
      });
    });
  }

  /* ------------------------------------------------------------ spec cards */
  function renderSpecs() {
    var ul = $('#spec-cards'); if (!ul) return;
    ul.innerHTML = '';
    var seen = {};
    explorerModels().forEach(function (m) {
      if (seen[m.image]) return; seen[m.image] = 1;
      var li = document.createElement('li'); li.className = 'spec';
      li.innerHTML = '<img width="337" height="391" loading="lazy" decoding="async"><strong></strong><span class="mono"></span><span class="mono"></span>';
      li.children[0].src = m.image; li.children[0].alt = altText(m);
      li.children[1].textContent = title(m);
      li.children[2].textContent = layersShort(m);
      li.children[3].textContent = 'Density ' + m.layers.map(function (l) { return mat(l.m).short.toLowerCase() + ' ' + mat(l.m).density; }).join(' · ');
      ul.appendChild(li);
    });
  }

  /* ------------------------------------------------------------ language for headings */
  var I18N = {
    te: {
      tagline: 'ప్రతి ఉదయం, ఒక తాజా ఉదయం.',
      h1: 'లోపల ఏముందో చూపించే హైదరాబాద్ పరుపుల ఫ్యాక్టరీ.',
      who: 'ఇది ఎవరి కోసం?',
      p_back: 'ప్రతి ఉదయం నాకు వెన్నునొప్పి',
      p_parents: 'అమ్మ నాన్నల కోసం',
      p_couple: 'కొత్త ఇల్లు లేదా పెళ్లి',
      p_diwan: 'దివాన్ లేదా అతిథుల మంచం',
      cta: 'నా సైజ్, ధర WhatsAppలో పొందండి',
      inside_h: 'విప్పి చూడండి.',
      find_h: '3 ట్యాప్‌లలో మీ పరుపును కనుగొనండి.',
      price_h: 'మీ సైజ్, మీ ధర.',
      factory_h: 'వచ్చి మీరే నొక్కి చూడండి.',
      proof_h: 'మాకు రివ్యూ ఇచ్చే మొదటి 100 హైదరాబాద్ ఇళ్లలో మీరూ ఒకరవ్వండి.',
      parents_h: 'మీ తల్లిదండ్రులకు పంపండి. ముందుగా వారికి మేమే ఫోన్ చేస్తాం.',
      faq_h: 'కొనే ముందు అందరూ అడిగే ప్రశ్నలు.',
      final_h: 'మీ మంచం సైజ్ చెప్పండి. మీ ధర WhatsAppలో పొందండి.'
    },
    hi: {
      tagline: 'हर सुबह, एक ताज़ा सुबह।',
      h1: 'हैदराबाद की वह गद्दा फ़ैक्ट्री जो दिखाती है कि अंदर क्या है।',
      who: 'यह किसके लिए है?',
      p_back: 'रोज़ सुबह मेरी पीठ दुखती है',
      p_parents: 'अम्मा और पापा के लिए',
      p_couple: 'नया घर या शादी',
      p_diwan: 'दीवान या मेहमानों का बिस्तर',
      cta: 'WhatsApp पर मेरा साइज़ और दाम पाएँ',
      inside_h: 'इसे खोलकर देखिए।',
      find_h: '3 टैप में अपना गद्दा चुनिए।',
      price_h: 'आपका साइज़, आपका दाम।',
      factory_h: 'आइए, ख़ुद दबाकर देखिए।',
      proof_h: 'हमें रिव्यू देने वाले हैदराबाद के पहले 100 घरों में शामिल होइए।',
      parents_h: 'इसे अपने माता-पिता को भेजिए। हम पहले उन्हें फ़ोन करेंगे।',
      faq_h: 'ख़रीदने से पहले लोग जो पूछते हैं।',
      final_h: 'हमें अपने बेड का साइज़ बताइए। WhatsApp पर अपना दाम पाइए।'
    }
  };
  function setLang(lang, user) {
    state.lang = lang; root.setAttribute('data-lang', lang);
    $$('[data-i18n]').forEach(function (el) {
      if (!el.hasAttribute('data-en')) el.setAttribute('data-en', el.textContent);
      var k = el.getAttribute('data-i18n'), t = lang !== 'en' && I18N[lang] && I18N[lang][k];
      el.textContent = t || el.getAttribute('data-en');
      if (t) el.setAttribute('lang', lang); else el.removeAttribute('lang');
    });
    $$('[data-lang-btn]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-lang-btn') === lang)); });
    if (user) { store.set('kohir.lang', lang); track('language_switched', { lang: lang }); }
  }
  $$('[data-lang-btn]').forEach(function (b) { b.addEventListener('click', function () { setLang(b.getAttribute('data-lang-btn'), true); }); });

  /* ------------------------------------------------------------ smooth scroll (Lenis) + reveals (GSAP) */
  var lenis = null, gsap = null, ST = null;
  var navH = function () { var n = $('.nav'); return n ? n.offsetHeight : 68; };
  function loadScript(src) {
    return new Promise(function (res, rej) {
      var sc = document.createElement('script'); sc.src = src; sc.async = false;
      sc.onload = res; sc.onerror = rej; document.head.appendChild(sc);
    });
  }
  function loadVendor() {
    return Promise.all(['assets/vendor/gsap.min.js', 'assets/vendor/ScrollTrigger.min.js', 'assets/vendor/lenis.min.js'].map(loadScript))
      .then(function () { gsap = window.gsap || null; ST = window.ScrollTrigger || null; }, function () { gsap = window.gsap || null; ST = window.ScrollTrigger || null; });
  }
  function initLenis() {
    if (gsap && ST) gsap.registerPlugin(ST);
    if (REDUCE || !window.Lenis) return;
    lenis = new window.Lenis({ lerp: 0.11, smoothWheel: true, wheelMultiplier: 0.9 });
    if (gsap && ST) {
      lenis.on('scroll', ST.update);
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
      gsap.ticker.lagSmoothing(0);
    } else {
      (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(performance.now());
    }
  }
  /* Smooth scroll and reveals are below-the-fold polish: set them up once the page has loaded and gone quiet. */
  function whenIdle(fn) {
    var go = function () { (window.requestIdleCallback || function (f) { setTimeout(f, 1); })(fn, { timeout: 1500 }); };
    if (document.readyState === 'complete') go(); else window.addEventListener('load', go, { once: true });
  }
  function scrollToEl(el, offset, done) {
    if (!el) return;
    var off = offset === undefined ? -navH() - 8 : offset;
    /* Lenis already applies the page's scroll-padding-top, so take that back out of the offset. */
    if (lenis) lenis.scrollTo(el, { offset: off + (parseFloat(getComputedStyle(root).scrollPaddingTop) || 0), duration: 1.3, onComplete: done });
    else {
      var y = el.getBoundingClientRect().top + window.pageYOffset + off;
      window.scrollTo({ top: y, behavior: REDUCE ? 'auto' : 'smooth' });
      if (done) setTimeout(done, REDUCE ? 0 : 600);
    }
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]'); if (!a) return;
    var id = a.getAttribute('href'); if (id.length < 2) return;
    var t = document.getElementById(id.slice(1)); if (!t) return;
    e.preventDefault();
    if (id === '#top') { scrollToEl(t, 0); return; }
    scrollToEl(t, undefined, function () {
      if (id === '#main') { t.tabIndex = -1; t.focus({ preventScroll: true }); return; }
      var h = $('h2, h1', t) || t; if (!h.hasAttribute('tabindex')) h.tabIndex = -1; h.focus({ preventScroll: true });
    });
    if (history.replaceState) history.replaceState(null, '', id);
  });

  function initMotion() {
    if (!gsap || !ST || REDUCE) return;
    $$('[data-reveal]').forEach(function (el) {
      gsap.from(el, { y: 28, opacity: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
    });
    ST.batch('.spec', { start: 'top 90%', once: true, onEnter: function (els) { gsap.from(els, { y: 24, opacity: 0, duration: 0.7, stagger: 0.08, ease: 'power3.out' }); } });
    $$('.stitch').forEach(function (el) {
      gsap.fromTo(el, { '--draw': 0 }, { '--draw': 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 95%', end: 'top 45%', scrub: 0.6 } });
    });
    $$('.ph .zoom').forEach(function (el) {
      gsap.fromTo(el, { scale: 1.14 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    if (stage) ST.create({
      trigger: '#inside', start: 'top 65%', end: 'bottom 70%', scrub: true,
      onUpdate: function (self) {
        if (EX.userDriven || !EX.api) return;
        var v = clamp(self.progress / 0.55) * 0.85;
        slider.value = Math.round(v * 100); EX.api.setExplode(v);
      }
    });
  }

  /* ------------------------------------------------------------ hero journey */
  var hero = $('.hero'), pin = $('.hero__pin'), canvas = $('.hero__canvas');
  var bands = $$('.hero__bands .band, .hero__settle').map(function (el) {
    var r = el.getAttribute('data-band').split(',').map(Number);
    return { el: el, a: r[0], b: r[1], o: -1, settle: el.classList.contains('hero__settle') };
  });
  var chapters = $$('.hero__chapter'), fills = $$('.hero__fill'), hint = $('.hero__hint');
  var H = { scene: null, tp: 0, dp: 0, running: false, visible: true, last: 0, tone: '' };

  function heroProgress() {
    var r = hero.getBoundingClientRect(), span = hero.offsetHeight - pin.offsetHeight;
    return span > 0 ? clamp(-r.top / span) : 0;
  }
  function seg(p, a, b) { return clamp((p - a) / (b - a)); }
  function paintBands(p) {
    bands.forEach(function (B) {
      var fade = Math.min(0.035, (B.b - B.a) * 0.3);
      var o = (B.a <= 0 ? 1 : clamp((p - B.a) / fade)) * (B.b > 1 ? 1 : clamp((B.b - p) / fade));
      o = Math.round(o * 100) / 100;
      if (o === B.o) return;
      B.o = o;
      B.el.style.opacity = o;
      B.el.style.transform = 'translate3d(0,' + ((1 - o) * (p < B.a + 0.05 ? 18 : -14)).toFixed(1) + 'px,0)';
      if (B.settle) B.el.classList.toggle('is-on', o > 0.6);
    });
    chapters.forEach(function (c, i) {
      var on = i === 0 ? p < 0.38 : i === 1 ? p >= 0.38 && p < 0.82 : p >= 0.82;
      c.classList.toggle('is-on', on);
    });
    if (fills[0]) fills[0].style.transform = 'scaleX(' + seg(p, 0, 0.38).toFixed(3) + ')';
    if (fills[1]) fills[1].style.transform = 'scaleX(' + seg(p, 0.38, 0.84).toFixed(3) + ')';
    if (hint) hint.style.visibility = p > 0.02 ? 'hidden' : '';
    var tone = p >= 0.83 ? 'light' : 'dark';
    if (tone !== H.tone) { H.tone = tone; hero.setAttribute('data-tone', tone); }
  }
  function sizeHero() {
    if (!H.scene) return;
    var w = pin.clientWidth, h = pin.clientHeight;
    if (w === H.w && Math.abs(h - (H.h || 0)) < 2) return;
    H.w = w; H.h = h;
    H.scene.resize(w, h);
    H.scene.frame(H.dp, performance.now() / 1000);
  }
  function heroLoop(now) {
    H.running = false;
    if (!H.visible || document.hidden) return;
    var dt = Math.min(0.1, (now - (H.last || now)) / 1000); H.last = now;
    H.tp = heroProgress();
    var diff = H.tp - H.dp;
    H.dp = Math.abs(diff) < 0.0004 ? H.tp : H.dp + diff * (1 - Math.exp(-dt * 10));
    /* When the scroll is still, draw at about 30 fps: the sky still twinkles, the phone still uses less battery. */
    var still = Math.abs(diff) < 0.0004;
    if (!still || !H.skip) H.scene.frame(H.dp, now / 1000);
    H.skip = still ? !H.skip : false;
    paintBands(H.dp);
    H.running = true; requestAnimationFrame(heroLoop);
  }
  function startHero() { if (!H.running && H.scene) { H.running = true; H.last = 0; requestAnimationFrame(heroLoop); } }

  function initHero() {
    if (!hero || !canvas) return;
    var ok = !!window.KohirHero && !!canvas.getContext;
    if (ok) { try { H.scene = new window.KohirHero(canvas); } catch (e) { ok = false; } }
    if (!ok) { root.classList.add('no-canvas'); }
    if (REDUCE) {
      bands.forEach(function (B) { if (B.settle) { B.el.style.opacity = 1; B.el.classList.add('is-on'); } });
      hero.setAttribute('data-tone', 'light');
      if (H.scene) {
        var draw = function () { H.w = 0; sizeHero(); H.scene.frame(1, 0); };
        draw(); window.addEventListener('resize', draw);
      }
      return;
    }
    H.dp = H.tp = heroProgress();
    paintBands(H.dp);
    if (!H.scene) {
      window.addEventListener('scroll', function () { paintBands(heroProgress()); }, { passive: true });
      return;
    }
    sizeHero();
    if ('ResizeObserver' in window) new ResizeObserver(sizeHero).observe(pin); else window.addEventListener('resize', sizeHero);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { H.visible = es[0].isIntersecting; if (H.visible) startHero(); }, { rootMargin: '50px 0px' }).observe(hero);
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) startHero(); });
    startHero();
    /* Keyboard users who tab into the persona buttons before the journey ends get taken to the end of it. */
    var settle = $('.hero__settle');
    settle.addEventListener('focusin', function () {
      if (heroProgress() < 0.94) {
        var y = hero.offsetTop + hero.offsetHeight - pin.offsetHeight;
        if (lenis) lenis.scrollTo(y, { immediate: true }); else window.scrollTo(0, y);
      }
    });
  }

  /* ------------------------------------------------------------ nav tone, dock, nudge */
  var nav = $('.nav'), dock = $('#dock'), nudge = $('#nudge'), finalSec = $('#contact');
  var darkZones = [hero, $('#inside'), finalSec, $('.foot')].filter(Boolean);
  var shell = { ticking: false, start: Date.now(), nudgeShown: false };
  function onScrollShell() {
    shell.ticking = false;
    var probe = navH() / 2, tone = 'light';
    for (var i = 0; i < darkZones.length; i++) {
      var r = darkZones[i].getBoundingClientRect();
      if (r.top <= probe && r.bottom > probe) { tone = darkZones[i] === hero ? (heroProgress() >= 0.83 || REDUCE ? 'light' : 'dark') : 'dark'; break; }
    }
    if (nav.getAttribute('data-tone') !== tone) nav.setAttribute('data-tone', tone);
    if (dock) {
      var vh = window.innerHeight, hb = hero.getBoundingClientRect().bottom, fr = finalSec.getBoundingClientRect();
      var on = hb < vh * 0.5 && !(fr.top < vh * 0.85 && fr.bottom > 0);
      if (dock.classList.contains('is-on') !== on) { dock.classList.toggle('is-on', on); dock.inert = !on; }
      if (fr.top < vh * 0.85 && fr.bottom > 0) hideNudge();
    }
    var depth = (window.pageYOffset + window.innerHeight) / document.documentElement.scrollHeight;
    if (depth >= 0.6 && matchMedia('(max-width: 760px), (pointer: coarse)').matches) showNudge('scroll60');
  }
  function requestShell() { if (!shell.ticking) { shell.ticking = true; requestAnimationFrame(onScrollShell); } }
  window.addEventListener('scroll', requestShell, { passive: true });
  window.addEventListener('resize', requestShell);
  if (dock) dock.inert = true;

  function nudgeAllowed() {
    if (shell.nudgeShown || !nudge) return false;
    try { if (sessionStorage.getItem('kohir.nudged') || sessionStorage.getItem('kohir.contacted')) return false; } catch (e) {}
    return true;
  }
  function showNudge(reason) {
    if (!nudgeAllowed()) return;
    shell.nudgeShown = true;
    try { sessionStorage.setItem('kohir.nudged', '1'); } catch (e) {}
    nudge.hidden = false;
    track('exit_nudge_shown', { reason: reason });
    /* On phones it is a passing offer, not a wall: it leaves by itself. */
    if (reason === 'scroll60') setTimeout(hideNudge, 9000);
  }
  function hideNudge() { if (nudge && !nudge.hidden) nudge.hidden = true; }
  document.addEventListener('mouseout', function (e) {
    if (!e.relatedTarget && e.clientY <= 0 && Date.now() - shell.start > 6000 && matchMedia('(pointer: fine)').matches) showNudge('exit_intent');
  });
  var nc = $('#nudge-close'); if (nc) nc.addEventListener('click', hideNudge);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hideNudge(); });

  /* ------------------------------------------------------------ structured data, kept in step with products.json */
  var SITE = 'https://psychologymatters561-design.github.io/Kohir-Mattress/';
  function productLD(d) {
    return d.models.filter(function (m) { return !m.hidden && m.layers && priceRange(m); }).map(function (m) {
      var ids = d.sizes.map(function (s) { return s.id; }).filter(function (sid) { return priceFor(m, sid) !== null; });
      var ps = ids.map(function (sid) { return priceFor(m, sid); });
      return {
        '@context': 'https://schema.org', '@type': 'Product', '@id': SITE + '#' + m.id,
        name: 'Kohir ' + m.name + ' Mattress (' + m.heightIn + ' in)',
        image: SITE + m.image,
        description: m.forWho + ' Layers: ' + m.layers.map(function (l) { return mat(l.m).label + ' ' + l.mm + ' mm, density ' + mat(l.m).density; }).join('; ') + '.',
        brand: { '@type': 'Brand', name: 'Kohir Mattresses' },
        manufacturer: { '@id': SITE + '#org' },
        category: 'Mattresses',
        material: m.layers.map(function (l) { return mat(l.m).label; }).join(', '),
        offers: { '@type': 'AggregateOffer', priceCurrency: 'INR', lowPrice: Math.min.apply(null, ps), highPrice: Math.max.apply(null, ps), offerCount: ps.length, seller: { '@id': SITE + '#store' } }
      };
    });
  }
  function refreshLD() {
    var el = document.getElementById('ld-products'); if (!el) return;
    el.textContent = JSON.stringify(productLD(DATA));
  }

  /* ------------------------------------------------------------ boot */
  function renderAll() {
    renderPick(); renderTabs(); setExplorerModel(state.explorerModel); renderCfg(); renderSpecs(); updateWA();
  }
  function boot() {
    if (DATA) {
      var params = new URLSearchParams(location.search);
      var fromUrl = params.get('for'), saved = store.get('kohir.persona');
      renderAll();
      var p = DATA.personas[fromUrl] ? fromUrl : (DATA.personas[saved] ? saved : null);
      if (p) applyPersona(p, { track: !!DATA.personas[fromUrl] });
      var lang = store.get('kohir.lang');
      if (lang && I18N[lang]) setLang(lang, false);
    }
    initHero();
    requestShell();
    if (!REDUCE) whenIdle(function () { loadVendor().then(function () { initLenis(); initMotion(); }); });
    /* products.json is the source of truth: if it was edited after the last build, the fetched copy wins. */
    if (location.protocol !== 'file:' && window.fetch) {
      fetch('products.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
        if (!d || (DATA && JSON.stringify(d) === JSON.stringify(DATA))) return;
        DATA = d; renderAll();
        if (state.persona) applyPersona(state.persona, {});
        refreshLD();
        if (ST) ST.refresh();
      }).catch(function () {});
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
