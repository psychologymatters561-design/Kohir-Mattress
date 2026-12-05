/* Kohir Mattresses: page behaviour. Plain JS, no build step.
   Data comes from products.json (inline copy for instant paint, fetched copy wins if it changed).
   The page is one funnel: hero, the dip, inside, your pick, quiz, price, buy (checkout), proof, close. */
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
  var SITE = 'https://psychologymatters561-design.github.io/Kohir-Mattress/';

  /* ------------------------------------------------------------ data */
  var inlineEl = document.getElementById('kohir-data');
  var DATA = null;
  try { DATA = JSON.parse(inlineEl.textContent); } catch (e) { DATA = null; }

  var state = {
    persona: null, model: 'blue-morning', modelChosen: false,
    size: 'queen', sizeChosen: false, len: '', wid: '',
    quiz: {}, explorerModel: 'blue-morning', layer: -1, lang: 'en', gift: false, years: 8
  };

  function model(id) { return DATA.models.filter(function (m) { return m.id === id; })[0]; }
  function mat(k) { return DATA.materials[k]; }
  function visibleModels() { return DATA.models.filter(function (m) { return !m.hidden && m.layers && m.layers.length; }); }
  function explorerModels() { return visibleModels().filter(function (m) { return !m.layersConfirm; }); }
  function title(m) { return m.name + ' · ' + m.heightIn + ' in'; }
  function layersShort(m) { return m.layers.map(function (l) { return mat(l.m).short + ' ' + l.mm; }).join(' · ') + ' mm'; }
  function sizeFlagged(m, sid) { return (m.flags || []).some(function (f) { return f.confirm && f.field === 'prices.' + sid; }); }
  function priceFor(m, sid) {
    if (!m || m.pricesConfirm || !m.prices || sizeFlagged(m, sid)) return null;
    return typeof m.prices[sid] === 'number' ? m.prices[sid] : null;
  }
  function pricedSizes(m) { return DATA.sizes.filter(function (s) { return priceFor(m, s.id) !== null; }); }
  function priceRange(m) {
    var ids = m ? pricedSizes(m) : [];
    if (!ids.length) return null;
    var a = ids[0], b = ids[ids.length - 1];
    return { lo: priceFor(m, a.id), loName: a.name, hi: priceFor(m, b.id), hiName: b.name };
  }
  function sizeName(sid) { var s = DATA.sizes.filter(function (x) { return x.id === sid; })[0]; return s ? s.name : 'Custom'; }
  function altText(m) { return 'Kohir ' + m.name + ' layers, top to bottom: ' + m.layers.map(function (l) { return mat(l.m).label + ' ' + l.mm + ' mm'; }).join(', '); }
  function setText(sel, txt) { $$(sel).forEach(function (el) { el.textContent = txt; }); }
  function currentPrice() { return state.size === 'custom' ? null : priceFor(model(state.model), state.size); }
  function emiFor(price) {
    var e = DATA.terms.emi || {};
    return price && e.months ? { per: Math.ceil(price / e.months), months: e.months, demo: !!(e.demo || e.confirm) } : null;
  }
  function demoTag() { var s = document.createElement('span'); s.className = 'demo'; s.textContent = 'Demo'; return s; }

  /* ------------------------------------------------------------ tracking */
  var CFG = window.KOHIR_CONFIG || {};
  var RZP = CFG.razorpay || {};
  var PAY_LIVE = !!(RZP.key && RZP.orderEndpoint);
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
  /* GA4 event name -> Meta standard event. Ecommerce events carry value and currency for both. */
  var META_STD = {
    whatsapp_click: 'Contact', call_click: 'Contact', configurator_used: 'CustomizeProduct',
    begin_checkout: 'InitiateCheckout', add_payment_info: 'AddPaymentInfo', purchase: 'Purchase'
  };
  function track(name, params, meta) {
    params = params || {};
    window.dataLayer.push(Object.assign({ event: name }, params));
    if (window.gtag) window.gtag('event', name, params);
    if (window.fbq) {
      if (META_STD[name]) window.fbq('track', META_STD[name], meta || params);
      else window.fbq('trackCustom', name, params);
    }
  }
  function ecom(m, sid, price) {
    var sku = m.id + '_' + sid;
    return {
      ga: { currency: 'INR', value: price || 0, items: [{ item_id: sku, item_name: m.name, item_brand: 'Kohir Mattresses', item_category: 'Mattresses', item_variant: sizeName(sid), price: price || 0, quantity: 1 }] },
      meta: { currency: 'INR', value: price || 0, content_ids: [sku], content_type: 'product', content_name: m.name + ' ' + sizeName(sid) }
    };
  }
  window.kohirTrack = track;

  /* ------------------------------------------------------------ WhatsApp (questions, custom sizes, demo orders) */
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
  function waText(kind) {
    var m = model(state.model), lines;
    if (kind === 'size') {
      lines = ['Hi Kohir Mattresses, I am not sure which size fits my bed. I will send a photo of the bed frame.',
        'Mattress: ' + (state.modelChosen ? title(m) : 'not decided yet')];
    } else if (kind === 'order' && CO.order) {
      var o = CO.order;
      lines = ['Hi Kohir Mattresses, I would like to order:',
        'Mattress: ' + o.title, 'Size: ' + o.sizeName, 'Price: ' + fmt(o.price),
        'Name: ' + o.name, 'Mobile: ' + o.phone, 'Address: ' + o.address + ', ' + o.pin];
      if (o.gift) lines.push('Gift. Please call ' + (o.gname || 'them') + (o.gphone ? ' on ' + o.gphone : '') + ' before delivery.');
      lines.push('Please send me the payment link.');
    } else {
      lines = ['Hi Kohir Mattresses, I have a question before I order.',
        'Mattress: ' + (state.modelChosen ? title(m) : 'not decided yet'),
        'Bed size: ' + sizeLine()];
      if (state.persona) lines.push('It is for: ' + PERSONA_LINE[state.persona]);
    }
    lines.push('(Sent from your website)');
    return lines.join('\n');
  }
  function waHref(kind) { return 'https://wa.me/' + DATA.business.whatsapp + '?text=' + encodeURIComponent(waText(kind)); }
  function updateWA() {
    if (!DATA) return;
    $$('[data-wa]').forEach(function (a) { a.href = waHref(a.getAttribute('data-wa')); });
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a');
    if (!a) return;
    if (a.hasAttribute('data-wa')) {
      track('whatsapp_click', { location: a.getAttribute('data-loc') || '', kind: a.getAttribute('data-wa'), model: state.modelChosen ? state.model : '', size: state.sizeChosen ? state.size : '', persona: state.persona || '' });
    } else if (a.hasAttribute('data-call')) {
      track('call_click', { location: a.getAttribute('data-loc') || '' });
    }
  });

  /* ------------------------------------------------------------ send to family (big purchases are family decisions) */
  var SHARE_OPEN = {
    parents: 'I am thinking of getting this mattress for Amma and Papa. What do you think?',
    couple: 'What do you think of this mattress for our new home?',
    diwan: 'Found a mattress cut to size for the diwan. What do you think?'
  };
  function shareText(where) {
    var m = model(state.model), price = currentPrice();
    var link = SITE + '?m=' + m.id + (state.size !== 'custom' ? '&s=' + state.size : '') + '&utm_source=family_share';
    var lines = [where === 'done' ? 'I just ordered our new mattress from Kohir:' : (SHARE_OPEN[state.persona] || 'What do you think of this mattress for us?'),
      'Kohir ' + title(m) + (state.size !== 'custom' ? ', ' + sizeName(state.size) : '') + (price ? ': ' + fmt(price) : ''),
      'Inside: ' + m.layers.map(function (l) { return mat(l.m).short + ' ' + l.mm + ' mm (density ' + mat(l.m).density + ')'; }).join(', '),
      'Made in Hyderabad. ' + link];
    return { text: lines.join('\n'), url: link };
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-share]'); if (!b) return;
    var s = shareText(b.getAttribute('data-share'));
    track('share_family', { location: b.getAttribute('data-share'), model: state.model, size: state.size });
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      navigator.share({ text: s.text }).catch(function () {});
    } else {
      window.open('https://wa.me/?text=' + encodeURIComponent(s.text), '_blank', 'noopener');
    }
  });

  /* ------------------------------------------------------------ persona + pick + message-matched hero */
  function renderPick() {
    var P = state.persona && DATA.personas[state.persona];
    if (P) {
      setText('[data-persona-text="headline"]', P.headline);
      setText('[data-persona-text="sub"]', P.sub);
      setText('[data-persona-text="why"]', P.why);
      var eb = $('#pick-eyebrow'); if (eb) eb.textContent = 'Our honest pick · ' + P.short;
    }
    var m = model(state.modelChosen ? state.model : (P ? P.model : state.model)) || model('blue-morning');
    setText('[data-model-text="notFor"]', m.notFor);
    setText('[data-model-text="range"]', m.range);
    setText('[data-model-text="title"]', title(m));
    setText('[data-model-text="layersShort"]', layersShort(m));
    var r = priceRange(m);
    setText('[data-model-text="from"]', r ? 'From ' + fmt(r.lo) + ' for a ' + r.loName.toLowerCase() : 'Price on WhatsApp for your size');
    $$('[data-model-img]').forEach(function (img) { img.src = m.image; img.alt = altText(m); });
    setPersonaPhoto(state.persona || 'back');
  }
  /* The pick section's photo follows the persona: same man, same light, a different life. */
  var PHOTOS = {
    back: ['assets/img/v2/p-back.webp', 'A man stretching on his bed at sunrise, no stiffness'],
    parents: ['assets/img/v2/p-parents.webp', 'An older couple laughing on a new bed over morning chai'],
    couple: ['assets/img/v2/p-couple.webp', 'A new home with a freshly made bed in the morning sun'],
    diwan: ['assets/img/v2/p-diwan.webp', 'A diwan with a block-print mattress cover and bolsters']
  };
  function setPersonaPhoto(id) {
    var img = $('[data-persona-img]'), P = PHOTOS[id];
    if (!img || !P || img.getAttribute('data-for') === id) return;
    img.setAttribute('data-for', id);
    if (!img.complete || REDUCE) { img.src = P[0]; img.alt = P[1]; return; }
    var pre = new Image();
    pre.onload = function () {
      img.classList.add('is-swap');
      setTimeout(function () { img.src = P[0]; img.alt = P[1]; img.classList.remove('is-swap'); }, 260);
    };
    pre.src = P[0];
  }
  function setHeroLine(P) {
    var h = $('#hero-h1'); if (!h || !P || !P.hero) return;
    h.textContent = P.hero;
  }
  function applyPersona(id, opts) {
    opts = opts || {};
    var P = DATA.personas[id];
    if (!P) return;
    state.persona = id; root.setAttribute('data-persona', id);
    if (!opts.keepModel) { state.model = P.model; }
    state.modelChosen = true;
    $$('[data-persona-btn]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-persona-btn') === id)); });
    if (opts.hero) setHeroLine(P);
    renderPick();
    if (explorerModels().some(function (m) { return m.id === state.model; })) setExplorerModel(state.model);
    syncCfg();
    updateWA();
    store.set('kohir.persona', id);
    if (opts.track) track('persona_chosen', { persona: id });
    if (opts.scroll) scrollToEl($('#pick'));
  }
  $$('[data-persona-btn]').forEach(function (b) {
    b.addEventListener('click', function () { applyPersona(b.getAttribute('data-persona-btn'), { track: true, scroll: true }); });
  });

  /* ------------------------------------------------------------ inside: the printed spec sheet */
  /* Marker positions (x %, y %) of each layer on its image, top layer first. */
  var SPOTS = {
    'assets/img/slab-blue-morning.webp': [[9.1, 20.1], [9.1, 36.3], [9.1, 51.8]],
    'assets/img/slab-star-glory.webp': [[8.5, 20.2], [8.5, 36.6], [8.5, 52.5]],
    'assets/img/slab-softy.webp': [[7.8, 19.6], [7.8, 34.9], [7.8, 49.9]],
    'assets/img/slab-vitara.webp': [[9.9, 24.8], [9.9, 40.4], [9.9, 55.6]],
    'assets/img/slab-extreme.webp': [[8.1, 20.1], [7.8, 36.2], [8.1, 51.8]]
  };
  var tabsEl = $('#model-tabs'), layerList = $('#layer-list'), layerInfo = $('#layer-info');
  var stackImg = $('#stack-img'), spotsEl = $('#spots');

  function stackSrc(m) { return m.stackImage || m.image; }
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
  }
  if (tabsEl) tabsEl.addEventListener('keydown', function (e) {
    var tabs = $$('[role=tab]', tabsEl), i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    var n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (n === undefined) return;
    e.preventDefault(); n = (n + tabs.length) % tabs.length;
    tabs[n].focus(); tabs[n].click();
  });
  function setExplorerModel(id) {
    var m = model(id); if (!m || !tabsEl) return;
    state.explorerModel = id; state.layer = -1;
    $$('[role=tab]', tabsEl).forEach(function (t) {
      var on = t.dataset.model === id;
      t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
    });
    layerList.setAttribute('aria-labelledby', 'tab-' + id);
    renderLayerList(m);
    var src = stackSrc(m);
    if (stackImg.getAttribute('src') !== src) stackImg.src = src;
    stackImg.alt = altText(m);
    renderSpots(m);
    showLayerInfo(-1);
  }
  function renderLayerList(m) {
    layerList.innerHTML = '';
    m.layers.forEach(function (L, i) {
      var M = mat(L.m), li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.setAttribute('aria-pressed', 'false'); b.dataset.idx = i;
      b.innerHTML = '<span class="sw"></span><span></span><span class="mono"></span>';
      b.children[0].style.background = M.color;
      b.children[1].textContent = M.label;
      b.children[2].textContent = 'density ' + M.density + ' · ' + L.mm + ' mm';
      b.addEventListener('click', function () { selectLayer(state.layer === i ? -1 : i); });
      b.addEventListener('mouseenter', function () { hoverSpot(i); });
      b.addEventListener('mouseleave', function () { hoverSpot(-1); });
      li.appendChild(b); layerList.appendChild(li);
    });
  }
  function renderSpots(m) {
    if (!spotsEl) return;
    spotsEl.innerHTML = '';
    var pos = m.stackSpots || SPOTS[stackSrc(m)];
    if (!pos) return;
    pos.forEach(function (p, i) {
      var s = document.createElement('span');
      s.className = 'spot'; s.style.left = p[0] + '%'; s.style.top = p[1] + '%'; s.dataset.idx = i;
      s.innerHTML = '<i></i><b></b>';
      s.lastChild.textContent = mat(m.layers[i].m).short + ' · ' + mat(m.layers[i].m).density;
      s.addEventListener('click', function () { selectLayer(state.layer === i ? -1 : i); });
      spotsEl.appendChild(s);
    });
  }
  function hoverSpot(i) { $$('.spot', spotsEl).forEach(function (s) { s.classList.toggle('is-hover', +s.dataset.idx === i); }); }
  function showLayerInfo(i) {
    var m = model(state.explorerModel), meta = $('.layer-info__meta', layerInfo), txt = $('.layer-info__text', layerInfo);
    if (i < 0) {
      meta.textContent = 'Tap a layer';
      txt.textContent = 'Density is how much foam is packed into the same space. Higher density holds its shape longer.';
      return;
    }
    var L = m.layers[i], M = mat(L.m);
    meta.textContent = 'Layer 0' + (i + 1) + ' · ' + M.label + ' · density ' + M.density + ' · ' + L.mm + ' mm';
    txt.textContent = M.does;
  }
  function selectLayer(i) {
    state.layer = i;
    $$('button', layerList).forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.idx === i)); });
    $$('.spot', spotsEl).forEach(function (s) { s.classList.toggle('is-on', +s.dataset.idx === i); });
    showLayerInfo(i);
    if (i >= 0) track('layer_tapped', { model: state.explorerModel, layer: i });
  }

  /* ------------------------------------------------------------ quiz */
  var quizForm = $('#quiz'), quizResult = $('#quiz-result'), quizFill = $('#quiz-fill');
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
    var firstOpen = true, done = 0;
    $$('.quiz__step', quizForm).forEach(function (s) {
      var d = !!$('[aria-pressed=true]', s);
      if (d) done++;
      s.classList.toggle('is-later', !d && !firstOpen);
      if (!d) firstOpen = false;
    });
    if (quizFill) quizFill.style.transform = 'scaleX(' + (done / 3).toFixed(3) + ')';
  }
  function showQuizResult() {
    var r = quizPick(state.quiz), m = model(r.id);
    state.model = r.id; state.modelChosen = true;
    $('#quiz-name').textContent = title(m);
    $('#quiz-why').textContent = r.why;
    var pr = priceRange(m);
    $('#quiz-price').textContent = pr ? pr.loName + ' ' + fmt(pr.lo) + ' to ' + pr.hiName + ' ' + fmt(pr.hi) + '.' : 'Price for your size on WhatsApp.';
    var img = $('#quiz-img'); img.src = m.image; img.alt = altText(m);
    quizResult.hidden = false;
    syncCfg(); renderPick();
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

  /* ------------------------------------------------------------ configurator: your mattress, your price */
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
    if (!cfgModels) return;
    $$('input[name=cfg-model]', cfgModels).forEach(function (i) { i.checked = i.value === state.model; });
    $$('input[name=cfg-size]', cfgSizes).forEach(function (i) { i.checked = i.value === state.size; });
    cfgCustom.hidden = state.size !== 'custom';
    var m = model(state.model), price = currentPrice();
    $('#cfg-own').textContent = 'Your ' + m.name.replace(/^Ortho /, '');
    $('#cfg-title').textContent = title(m);
    $('#cfg-size-label').textContent = state.size === 'custom' ? (state.len && state.wid ? 'Custom · ' + state.len + ' × ' + state.wid + ' in' : 'Custom size') : sizeName(state.size);
    var out = $('#cfg-price');
    if (price !== null) tickPrice(out, price);
    else { out._v = null; out.textContent = state.size === 'custom' ? 'Custom sizes are priced on WhatsApp' : 'Price on WhatsApp for this size'; }
    out.classList.toggle('is-ask', price === null);
    var img = $('#cfg-img'); img.src = m.image; img.alt = altText(m);
    /* EMI per month: shown with a Demo tag until Sameer confirms the tenure. */
    var emi = $('#cfg-emi'), E = emiFor(price);
    emi.hidden = !E;
    if (E) { emi.textContent = 'or ' + fmt(E.per) + '/month with EMI over ' + E.months + ' months '; if (E.demo) emi.appendChild(demoTag()); }
    syncNight(price);
    /* Buy online when the price is known; otherwise the honest route is WhatsApp. */
    $('#buy-btn').hidden = price === null;
    $('#ask-btn').hidden = price !== null;
    var sub = price !== null ? fmt(price) + ' · secure online payment' : 'Choose your size first';
    $('#buy-sub').textContent = sub;
    $$('[data-buy-sub]').forEach(function (s) { s.textContent = price !== null ? (s.closest('.dock') ? fmt(price) : sub) : 'Choose your size'; });
  }
  /* The price, spread over the nights you'll sleep on it. The buyer picks the years; we don't promise them. */
  function syncNight(price) {
    var night = $('#cfg-night');
    if (!night) return;
    night.hidden = price === null;
    if (price === null) return;
    var per = price / (state.years * 365);
    $('#night-num').textContent = fmt(Math.max(1, Math.round(per)));
    $('#night-chai').hidden = per >= 15;
    $$('[data-years]', night).forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-years') === state.years)); });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-years]'); if (!b) return;
    state.years = +b.getAttribute('data-years');
    syncNight(currentPrice());
    track('night_years', { years: state.years });
  });
  /* "How old is your mattress?" turns the years into hours on the dip. */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-age]'); if (!b) return;
    var v = b.getAttribute('data-age');
    $$('[data-age]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    $$('[data-age-out]').forEach(function (p) { p.hidden = p.getAttribute('data-age-out') !== v; });
    track('mattress_age', { years: +v });
  });

  var cfgTimer = 0;
  function cfgChanged() {
    syncCfg(); updateWA();
    clearTimeout(cfgTimer);
    cfgTimer = setTimeout(function () { track('configurator_used', { model: state.model, size: state.size }); }, 700);
  }
  if (cfgModels) {
    cfgModels.addEventListener('change', function (e) { state.model = e.target.value; state.modelChosen = true; cfgChanged(); renderPick(); });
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

  /* ------------------------------------------------------------ reviews: real ones only */
  function renderReviews() {
    var R = DATA.reviews || {}, sec = $('#reviews'); if (!sec) return;
    var cards = [['google', 'Google'], ['flipkart', 'Flipkart']].filter(function (k) { return R[k[0]] && R[k[0]].rating; });
    var items = (R.items || []).filter(function (r) { return r && r.text && r.name; });
    var has = cards.length > 0 || items.length > 0;
    sec.hidden = !has;
    $$('[data-needs="reviews"]').forEach(function (el) { el.hidden = !has; });
    if (!has) return;
    var top = cards.slice().sort(function (a, b) { return (R[b[0]].count || 0) - (R[a[0]].count || 0); })[0];
    var tr = $('#trust-rating');
    if (tr && top) tr.textContent = R[top[0]].rating + ' on ' + top[1] + (R[top[0]].count ? ' (' + R[top[0]].count + ' reviews)' : '');
    var box = $('#ratings'); box.innerHTML = '';
    cards.forEach(function (k) {
      var c = R[k[0]], el = document.createElement(c.url ? 'a' : 'div');
      el.className = 'rating';
      if (c.url) { el.href = c.url; el.target = '_blank'; el.rel = 'noopener'; }
      el.innerHTML = '<span class="rating__num"></span><span class="rating__stars" aria-hidden="true"></span><span class="rating__src"></span>';
      el.children[0].textContent = c.rating;
      el.children[1].style.setProperty('--r', c.rating);
      el.children[2].textContent = (c.count ? c.count + ' reviews on ' : 'on ') + k[1] + (c.url ? ' ↗' : '');
      el.setAttribute('aria-label', 'Rated ' + c.rating + ' out of 5' + (c.count ? ' from ' + c.count + ' reviews' : '') + ' on ' + k[1] + (c.url ? ', opens ' + k[1] : ''));
      box.appendChild(el);
    });
    var ul = $('#review-list'); ul.innerHTML = '';
    items.forEach(function (r) {
      var li = document.createElement('li'); li.className = 'rev';
      li.innerHTML = '<blockquote><p></p></blockquote><p class="rev__who"><strong></strong><span></span></p>';
      li.querySelector('blockquote p').textContent = r.text;
      li.querySelector('strong').textContent = r.name;
      li.querySelector('.rev__who span').textContent = [r.area, r.source].filter(Boolean).join(' · ');
      ul.appendChild(li);
    });
  }

  /* ------------------------------------------------------------ checkout: Make it mine */
  var co = $('#checkout'), coForm = $('#co-form'), coSize = $('#co-size');
  var CO = { order: null, from: '' };
  function coStep(name) {
    ['form', 'demo', 'done'].forEach(function (n) { $('#co-' + n + '-step').hidden = n !== name; });
  }
  function coSync() {
    var m = model(state.model), price = currentPrice();
    $('#co-img').src = m.image; $('#co-img').alt = altText(m);
    $('#co-title').textContent = title(m);
    $('#co-price').textContent = price !== null ? fmt(price) : '';
    var E = emiFor(price), ce = $('#co-emi');
    ce.hidden = !E;
    if (E) { ce.textContent = 'or ' + fmt(E.per) + '/month with EMI '; if (E.demo) ce.appendChild(demoTag()); }
    $('#co-pay').textContent = 'Pay ' + fmt(price) + ' securely';
    $('#co-demo-tag').hidden = PAY_LIVE;
  }
  function openCheckout(from) {
    var m = model(state.model);
    if (state.size === 'custom' || priceFor(m, state.size) === null) {
      var ok = pricedSizes(m);
      if (state.size === 'custom' || !ok.length) { scrollToEl($('#price')); return; }
      state.size = ok.filter(function (s) { return s.id === 'queen'; }).length ? 'queen' : ok[0].id;
    }
    CO.from = from;
    if (from === 'gift') state.gift = true;
    coSize.innerHTML = '';
    pricedSizes(m).forEach(function (s) {
      var o = document.createElement('option'); o.value = s.id; o.textContent = s.name + ' · ' + fmt(priceFor(m, s.id));
      o.selected = s.id === state.size; coSize.appendChild(o);
    });
    $('#co-gift').checked = state.gift;
    $('#co-gift-fs').hidden = !state.gift;
    $('#co-err').textContent = '';
    coSync(); coStep('form');
    if (co.showModal) { if (!co.open) co.showModal(); } else co.setAttribute('open', '');
    root.classList.add('co-open');
    var price = currentPrice(), E = ecom(m, state.size, price);
    track('begin_checkout', Object.assign({ location: from }, E.ga), E.meta);
  }
  function closeCheckout() {
    if (co.close && co.open) co.close(); else co.removeAttribute('open');
  }
  if (co) {
    co.addEventListener('close', function () { root.classList.remove('co-open'); requestShell(); });
    co.addEventListener('click', function (e) {
      if (e.target === co) closeCheckout();
      if (e.target.closest('[data-co-close]')) closeCheckout();
      if (e.target.closest('[data-co-back]')) { coStep('form'); }
      if (e.target.closest('[data-co-preview]')) { showDone(CO.order, null); }
    });
    coSize.addEventListener('change', function () { state.size = coSize.value; state.sizeChosen = true; syncCfg(); coSync(); updateWA(); });
    $('#co-gift').addEventListener('change', function (e) { state.gift = e.target.checked; $('#co-gift-fs').hidden = !state.gift; });
    coForm.addEventListener('input', function (e) {
      if (e.target.name === 'phone' || e.target.name === 'gphone' || e.target.name === 'pin') e.target.value = e.target.value.replace(/\D/g, '');
      if (e.target.name === 'pin') pinNote(e.target.value);
      e.target.removeAttribute('aria-invalid');
    });
    coForm.addEventListener('submit', function (e) { e.preventDefault(); submitOrder(); });
  }
  function pinNote(v) {
    var n = $('#co-pin-note');
    if (v.length < 6) { n.textContent = ''; return; }
    n.textContent = /^50[0-2]/.test(v)
      ? 'Free delivery to ' + v + ' on most orders. We confirm the date on a call.'
      : 'We deliver free across Hyderabad and Secunderabad on most orders. For ' + v + ', we confirm delivery with you on a call before your order is final.';
  }
  function fieldErr(name, msg) {
    var f = coForm.elements[name]; f.setAttribute('aria-invalid', 'true');
    $('#co-err').textContent = msg; f.focus();
    return false;
  }
  function submitOrder() {
    var f = coForm.elements, v = function (n) { return (f[n].value || '').trim(); };
    if (v('name').length < 2) return fieldErr('name', 'Please add your full name.');
    if (!/^[6-9]\d{9}$/.test(v('phone'))) return fieldErr('phone', 'Please check your mobile number. It should be 10 digits.');
    if (v('email') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('email'))) return fieldErr('email', 'Please check your email, or leave it empty.');
    if (v('address').length < 8) return fieldErr('address', 'Please add your full address: house or flat, street and area.');
    if (!/^\d{6}$/.test(v('pin'))) return fieldErr('pin', 'Please add your 6-digit pincode.');
    if (state.gift && v('gphone') && !/^[6-9]\d{9}$/.test(v('gphone'))) return fieldErr('gphone', 'Please check their mobile number, or leave it empty.');
    $('#co-err').textContent = '';
    var m = model(state.model), price = currentPrice();
    CO.order = {
      model: m.id, title: title(m), size: state.size, sizeName: sizeName(state.size), price: price,
      name: v('name'), phone: v('phone'), email: v('email'), address: v('address'), pin: v('pin'),
      gift: state.gift, gname: state.gift ? v('gname') : '', gphone: state.gift ? v('gphone') : ''
    };
    var E = ecom(m, state.size, price);
    track('add_payment_info', Object.assign({ payment_type: PAY_LIVE ? 'razorpay' : 'demo' }, E.ga), E.meta);
    if (PAY_LIVE) payLive(CO.order); else showDemo();
  }
  function showDemo() {
    $('#co-demo-wa').href = waHref('order');
    coStep('demo');
    $('#co-demo-h').focus();
  }
  function payLive(o) {
    var btn = $('#co-pay'); btn.disabled = true; btn.textContent = 'Opening secure payment…';
    var notes = { model: o.model, size: o.size, address: o.address + ', ' + o.pin, gift: o.gift ? 'yes' : 'no', gift_contact: o.gift ? (o.gname + ' ' + o.gphone).trim() : '' };
    loadScript('https://checkout.razorpay.com/v1/checkout.js').then(function () {
      return fetch(RZP.orderEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: o.model, size: o.size, notes: notes }) });
    }).then(function (r) { if (!r.ok) throw new Error('order'); return r.json(); }).then(function (ord) {
      /* Our dialog sits in the top layer, so it steps aside while Razorpay's window is open. */
      closeCheckout();
      var rz = new window.Razorpay({
        key: RZP.key, order_id: ord.id, amount: ord.amount, currency: 'INR',
        name: 'Kohir Mattresses', description: o.title + ' · ' + o.sizeName, image: SITE + 'assets/img/logo-512.png',
        prefill: { name: o.name, email: o.email, contact: '+91' + o.phone }, notes: notes, theme: { color: '#145638' },
        handler: function (res) { reopen(); showDone(o, res.razorpay_payment_id); },
        modal: { ondismiss: function () { reopen(); coStep('form'); } }
      });
      rz.on('payment.failed', function () { reopen(); coStep('form'); $('#co-err').textContent = 'The payment did not go through. Please try again, or choose another way to pay.'; });
      rz.open();
    }).catch(function () {
      $('#co-err').textContent = 'We could not start the payment. Check your connection and try again, or send your order on WhatsApp.';
    }).then(function () { btn.disabled = false; coSync(); });
  }
  function reopen() { if (co.showModal && !co.open) co.showModal(); root.classList.add('co-open'); }
  function showDone(o, paymentId) {
    o = o || { title: title(model(state.model)), sizeName: sizeName(state.size), price: currentPrice() };
    $('#co-done-line').textContent = 'Your ' + o.title + ', ' + o.sizeName + ', is booked.' + (paymentId ? ' Payment ID ' + paymentId + '.' : '');
    coStep('done');
    $('#co-done-h').focus();
    if (paymentId) {
      var E = ecom(model(o.model), o.size, o.price);
      track('purchase', Object.assign({ transaction_id: paymentId }, E.ga), E.meta);
    }
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-buy]'); if (!b) return;
    openCheckout(b.getAttribute('data-buy'));
  });

  /* ------------------------------------------------------------ language: the whole page in Telugu or Hindi
     The page is written in English. assets/i18n/te.js and hi.js map each English line to its
     translation, plus patterns for lines with prices and sizes in them. Switching swaps every text
     node and a few attributes in place and keeps the English in memory, so EN puts it back. Lines
     that the page writes later (prices, quiz results, checkout) are translated as they appear. */
  var LANG_TAG = { en: 'en-IN', te: 'te-IN', hi: 'hi-IN' };
  var I18N_ATTRS = ['aria-label', 'alt', 'placeholder', 'title'];
  var I18N_SKIP = 'script,style,noscript,textarea,[data-no-i18n]';
  var DICTS = {}, dict = null, enText = new WeakMap(), i18nMiss = window.__i18nMiss = {};
  function norm(s) { return s.replace(/\s+/g, ' ').trim(); }
  function prepDict(raw) {
    var D = { text: {}, re: [] };
    Object.keys(raw.text).forEach(function (k) { D.text[norm(k)] = raw.text[k]; });
    raw.patterns.forEach(function (p) { D.re.push([new RegExp(p[0]), p[1]]); });
    return D;
  }
  function tr(s) {
    var k = norm(s);
    if (!k || !/[A-Za-z]/.test(k)) return null;
    if (Object.prototype.hasOwnProperty.call(dict.text, k)) return dict.text[k];
    for (var i = 0; i < dict.re.length; i++) {
      var m = k.match(dict.re[i][0]);
      if (m) return dict.re[i][1].replace(/\$(\d)/g, function (_, n) { var g = m[+n] || '', t = tr(g); return t == null ? g : t; });
    }
    i18nMiss[k] = 1;
    return null;
  }
  function skipEl(el) { return !el || !!el.closest(I18N_SKIP); }
  function doText(n) {
    /* A node whose text no longer matches what we last wrote was rewritten by the page: that is its new English. */
    if (!enText.has(n) || n.nodeValue !== n.__set) enText.set(n, n.nodeValue);
    var en = enText.get(n), out = en;
    if (dict) {
      var t = tr(en);
      if (t != null) out = en.match(/^\s*/)[0] + t + en.match(/\s*$/)[0];
    }
    n.__set = out;
    if (n.nodeValue !== out) n.nodeValue = out;
  }
  function doAttr(el, a) {
    var v = el.getAttribute(a); if (v == null) return;
    var S = el.__i18n || (el.__i18n = {}), r = S[a];
    if (!r || v !== r.set) r = S[a] = { en: v };
    var out = r.en;
    if (dict) { var t = tr(r.en); if (t != null) out = t; }
    r.set = out;
    if (v !== out) el.setAttribute(a, out);
  }
  function i18nWalk(root) {
    if (!root) return;
    if (root.nodeType === 3) { if (!skipEl(root.parentElement)) doText(root); return; }
    if (root.nodeType !== 1 || skipEl(root)) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) if (!skipEl(n.parentElement)) doText(n);
    var els = [root].concat([].slice.call(root.querySelectorAll('[aria-label],[alt],[placeholder],[title]')));
    els.forEach(function (el) { if (!skipEl(el)) I18N_ATTRS.forEach(function (a) { if (el.hasAttribute(a)) doAttr(el, a); }); });
  }
  var i18nMO = window.MutationObserver ? new MutationObserver(function (list) {
    if (!dict) return;
    list.forEach(function (r) {
      if (r.type === 'characterData') { if (r.target.nodeValue !== r.target.__set && !skipEl(r.target.parentElement)) doText(r.target); }
      else if (r.type === 'attributes') { if (!skipEl(r.target)) doAttr(r.target, r.attributeName); }
      else r.addedNodes.forEach(i18nWalk);
    });
  }) : null;
  function loadLang(l) {
    return new Promise(function (ok, fail) {
      var have = window.KOHIR_I18N && window.KOHIR_I18N[l];
      if (have) return ok(DICTS[l] = DICTS[l] || prepDict(have));
      var s = document.createElement('script');
      s.src = 'assets/i18n/' + l + '.js';
      s.onload = function () { var raw = window.KOHIR_I18N && window.KOHIR_I18N[l]; if (raw) ok(DICTS[l] = prepDict(raw)); else fail(); };
      s.onerror = fail;
      document.head.appendChild(s);
    });
  }
  function setLang(lang, user) {
    if (!LANG_TAG[lang]) return;
    if (lang !== 'en' && !DICTS[lang]) {
      root.classList.add('is-lang-loading');
      loadLang(lang).then(function () { root.classList.remove('is-lang-loading'); setLang(lang, user); },
        function () { root.classList.remove('is-lang-loading'); });
      return;
    }
    state.lang = lang;
    dict = lang === 'en' ? null : DICTS[lang];
    root.setAttribute('data-lang', lang);
    root.setAttribute('lang', LANG_TAG[lang]);
    if (i18nMO) i18nMO.disconnect();
    i18nWalk(document.body);
    if (dict && i18nMO) i18nMO.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: I18N_ATTRS });
    $$('[data-lang-btn]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-lang-btn') === lang)); });
    if (ST) ST.refresh();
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
    if (co) {
      co.addEventListener('close', function () { lenis.start(); });
      new MutationObserver(function () { if (co.open) lenis.stop(); }).observe(co, { attributes: true, attributeFilter: ['open'] });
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
    var t = document.getElementById(id.slice(1)); if (!t || t.hidden) return;
    e.preventDefault();
    if (id === '#top') { scrollToEl(t, 0); return; }
    scrollToEl(t, undefined, function () {
      if (id === '#main') { t.tabIndex = -1; t.focus({ preventScroll: true }); return; }
      var h = $('h2, h1', t) || t; if (!h.hasAttribute('tabindex')) h.tabIndex = -1; h.focus({ preventScroll: true });
    });
    if (history.replaceState) history.replaceState(null, '', id + location.search.replace(/^\?$/, ''));
  });

  function initMotion() {
    if (!gsap || !ST || REDUCE) return;
    /* Telugu and Hindi fonts, and late images, change the page height after the trigger points were measured.
       Measure again whenever the height settles, or text further down never fades in. */
    if ('ResizeObserver' in window) {
      var lastH = document.body.offsetHeight, rt = 0;
      new ResizeObserver(function () {
        var h = document.body.offsetHeight;
        if (Math.abs(h - lastH) < 40) return;
        lastH = h; clearTimeout(rt); rt = setTimeout(function () { ST.refresh(); }, 250);
      }).observe(document.body);
    }
    /* Research numbers count up once, the first time they come into view. */
    $$('[data-count]').forEach(function (el) {
      var to = parseFloat(el.getAttribute('data-count')), dp = (el.getAttribute('data-count').split('.')[1] || '').length, o = { v: 0 };
      el.textContent = (0).toFixed(dp);
      gsap.to(o, { v: to, duration: 1.6, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true },
        onUpdate: function () { el.textContent = o.v.toFixed(dp); }, onComplete: function () { el.textContent = el.getAttribute('data-count'); } });
    });
    /* Section headings rise out of a mask. */
    $$('main .section h2').forEach(function (el) {
      gsap.fromTo(el, { clipPath: 'inset(0% 0% 100% 0%)', y: 34 }, { clipPath: 'inset(0% 0% -12% 0%)', y: 0, duration: 1.15, ease: 'power4.out', delay: 0.08,
        scrollTrigger: { trigger: el, start: 'top 90%', once: true }, onComplete: function () { el.style.clipPath = ''; } });
    });
    /* Photos open from a smaller frame as they scroll in. */
    $$('.media, .final__bg').forEach(function (el) {
      gsap.fromTo(el, { clipPath: 'inset(9% 7% 9% 7% round 28px)' }, { clipPath: 'inset(0% 0% 0% 0% round 28px)', ease: 'none',
        scrollTrigger: { trigger: el, start: 'top 98%', end: 'top 40%', scrub: 0.6 } });
    });
    /* Buy buttons lean toward the cursor on desktop. */
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      $$('.btn--buy, .btn--light-buy').forEach(function (b) {
        var qx = gsap.quickTo(b, 'x', { duration: 0.5, ease: 'power3.out' }), qy = gsap.quickTo(b, 'y', { duration: 0.5, ease: 'power3.out' });
        b.addEventListener('pointermove', function (e) { var r = b.getBoundingClientRect(); qx((e.clientX - r.left - r.width / 2) * 0.16); qy((e.clientY - r.top - r.height / 2) * 0.28); });
        b.addEventListener('pointerleave', function () { qx(0); qy(0); });
      });
    }
    $$('[data-reveal]').forEach(function (el) {
      gsap.from(el, { y: 28, opacity: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
    });
    $$('.media img').forEach(function (el) {
      gsap.fromTo(el, { scale: 1.12 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    ST.batch('.how__steps li, .rev', { start: 'top 90%', once: true, onEnter: function (els) { gsap.from(els, { y: 24, opacity: 0, duration: 0.7, stagger: 0.09, ease: 'power3.out' }); } });
    var num = $('.dip__num');
    if (num) {
      var o = { v: 0 };
      gsap.to(o, { v: 2920, duration: 1.6, ease: 'power2.out', scrollTrigger: { trigger: num, start: 'top 85%', once: true },
        onUpdate: function () { num.textContent = new Intl.NumberFormat('en-IN').format(Math.round(o.v)); } });
    }
  }

  /* The price rolls to its new value, so a size change feels like a real quote. */
  function tickPrice(el, to) {
    var from = el._v;
    el._v = to;
    if (REDUCE || from == null || from === to) { el.textContent = fmt(to); return; }
    var t0 = performance.now(), D = 520;
    cancelAnimationFrame(el._raf);
    (function step(now) {
      var u = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - u, 3);
      el.textContent = fmt(Math.round(from + (to - from) * e));
      if (u < 1 && el._v === to) el._raf = requestAnimationFrame(step);
    })(t0);
  }

  /* Short loops (parents, the final close): load when near the screen, play only while seen. */
  function initLoops() {
    var vids = $$('video[data-src]');
    if (!vids.length) return;
    var conn = navigator.connection || {};
    if (REDUCE || conn.saveData || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) {
          if (!v.getAttribute('src')) { v.src = v.getAttribute('data-src'); v.load(); }
          var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
        } else if (!v.paused) v.pause();
      });
    }, { rootMargin: '200px 0px' });
    vids.forEach(function (v) { v.muted = true; io.observe(v); });
  }

  /* ------------------------------------------------------------ hero journey */
  var hero = $('.hero'), pin = $('.hero__pin'), canvas = $('.hero__canvas');
  var bands = $$('.hero__bands .band, .hero__settle').map(function (el) {
    var r = el.getAttribute('data-band').split(',').map(Number);
    return { el: el, a: r[0], b: r[1], o: -1, settle: el.classList.contains('hero__settle') };
  });
  var chapters = $$('.hero__chapter'), fills = $$('.hero__fill'), hint = $('.hero__hint'), floor = $('.hero__floor');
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
    /* On phones the lower part of the opening frame is soft bed edge: a night floor holds the captions there, then lifts as the camera dives in. */
    if (floor) { var f = (1 - seg(p, 0.2, 0.3)).toFixed(2); if (f !== H.floor) { H.floor = f; floor.style.setProperty('--floor', f); } }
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
    /* When the scroll is still, draw at about 30 fps to save battery. */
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
    if (ok) { try { H.scene = new window.KohirHero(canvas, { reduce: REDUCE }); } catch (e) { ok = false; } }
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

  /* ------------------------------------------------------------ nav tone and the buy dock */
  var nav = $('.nav'), dock = $('#dock'), finalSec = $('#contact'), priceSec = $('#price');
  var darkZones = [hero, $('#inside'), $('#seven'), finalSec, $('.foot')].filter(Boolean);
  var shell = { ticking: false };
  function onScrollShell() {
    shell.ticking = false;
    var probe = navH() / 2, tone = 'light', overFilm = false;
    for (var i = 0; i < darkZones.length; i++) {
      var r = darkZones[i].getBoundingClientRect();
      if (r.top <= probe && r.bottom > probe) {
        if (darkZones[i] === hero) { var hp = heroProgress(); tone = hp >= 0.83 || REDUCE ? 'light' : 'dark'; overFilm = !REDUCE; }
        else tone = 'dark';
        break;
      }
    }
    if (nav.getAttribute('data-tone') !== tone) nav.setAttribute('data-tone', tone);
    /* Over the film the bar has no background, so the film runs edge to edge instead of sitting under a header. */
    if (nav.hasAttribute('data-hero') !== overFilm) nav.toggleAttribute('data-hero', overFilm);
    if (dock) {
      /* The dock steps aside where the page already shows a buy button: the price card and the close. */
      var vh = window.innerHeight, hb = hero.getBoundingClientRect().bottom;
      var inView = function (el) { if (!el) return false; var b = el.getBoundingClientRect(); return b.top < vh * 0.8 && b.bottom > vh * 0.2; };
      var on = hb < vh * 0.5 && !inView(finalSec) && !inView($('#buy-btn')) && !root.classList.contains('co-open');
      if (dock.classList.contains('is-on') !== on) { dock.classList.toggle('is-on', on); dock.inert = !on; }
    }
  }
  function requestShell() { if (!shell.ticking) { shell.ticking = true; requestAnimationFrame(onScrollShell); } }
  window.addEventListener('scroll', requestShell, { passive: true });
  window.addEventListener('resize', requestShell);
  if (dock) dock.inert = true;

  /* ------------------------------------------------------------ structured data, kept in step with products.json */
  function productLD(d) {
    return d.models.filter(function (m) { return !m.hidden && m.layers && m.layers.length && priceRange(m); }).map(function (m) {
      var ps = pricedSizes(m).map(function (s) { return priceFor(m, s.id); });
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
    renderTabs(); setExplorerModel(state.explorerModel); renderCfg(); renderPick(); renderReviews(); updateWA();
  }
  function fromLink(params) {
    /* A link a family member shared: open on their exact mattress and size. */
    var m = model(params.get('m')), s = params.get('s');
    if (!m || m.hidden) return false;
    state.model = m.id; state.modelChosen = true;
    if (s && DATA.sizes.some(function (x) { return x.id === s; })) { state.size = s; state.sizeChosen = true; }
    return true;
  }
  function boot() {
    if (DATA) {
      var params = new URLSearchParams(location.search);
      var fromUrl = params.get('for'), saved = store.get('kohir.persona');
      var shared = fromLink(params);
      renderAll();
      var p = DATA.personas[fromUrl] ? fromUrl : (DATA.personas[saved] ? saved : null);
      if (p) applyPersona(p, { track: !!DATA.personas[fromUrl], hero: !!DATA.personas[fromUrl], keepModel: shared });
      if (shared) { syncCfg(); renderPick(); if (explorerModels().some(function (x) { return x.id === state.model; })) setExplorerModel(state.model); updateWA(); track('shared_link_open', { model: state.model, size: state.size }); }
      var lang = store.get('kohir.lang');
      if (lang && lang !== 'en' && LANG_TAG[lang]) setLang(lang, false);
    }
    initHero();
    initLoops();
    requestShell();
    if (!REDUCE) whenIdle(function () { loadVendor().then(function () { initLenis(); initMotion(); }); });
    /* products.json is the source of truth: if it was edited after the last build, the fetched copy wins. */
    if (location.protocol !== 'file:' && window.fetch) {
      fetch('products.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
        if (!d || (DATA && JSON.stringify(d) === JSON.stringify(DATA))) return;
        DATA = d; renderAll();
        if (state.persona) applyPersona(state.persona, { keepModel: true });
        refreshLD();
        if (ST) ST.refresh();
      }).catch(function () {});
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
