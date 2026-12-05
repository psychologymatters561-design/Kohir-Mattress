#!/usr/bin/env python3
"""Kohir site build. Run after editing products.json or the FAQ:  python3 tools/build.py

Injects into index.html (between <!--NAME:start--> and <!--NAME:end--> markers, re-runnable):
  LOGO_SYMBOL   the logo and icon sprite
  DATA          an inline copy of products.json (instant paint, and works from file://)
  JSONLD_STATIC FurnitureStore, Organization, WebSite, BreadcrumbList, FAQPage
  JSONLD_PRODUCTS one Product per priced model
Also writes Telugu and Devanagari heading-font subsets when fonttools and the Noto files are present.
"""
import html, json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://psychologymatters561-design.github.io/Kohir-Mattress/'
P = lambda *a: os.path.join(ROOT, *a)

data = json.load(open(P('products.json'), encoding='utf-8'))
page = open(P('index.html'), encoding='utf-8').read()


def put(name, content):
    global page
    block = '<!--%s:start-->\n%s\n<!--%s:end-->' % (name, content, name)
    pat = re.compile(r'<!--%s:start-->.*?<!--%s:end-->' % (name, name), re.S)
    if pat.search(page):
        page = pat.sub(lambda m: block, page)
    elif '<!--%s-->' % name in page:
        page = page.replace('<!--%s-->' % name, block)
    else:
        sys.exit('marker %s missing' % name)


def ld(obj, id_=None):
    s = json.dumps(obj, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    return '<script type="application/ld+json"%s>%s</script>' % (' id="%s"' % id_ if id_ else '', s)


# ---------------------------------------------------------------- logo + icons
logo = open(P('assets/img/kohir-logo.svg'), encoding='utf-8').read()
inner = re.search(r'<svg[^>]*>(.*)</svg>', logo, re.S).group(1)
inner = inner.replace('fill="var(--logo-gold,#B4A256)"', 'class="lg-gold"').replace('fill="var(--logo-ink,#145638)"', 'class="lg-ink"')
inner = re.sub(r'\s+', ' ', inner)
S = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"'
icons = {
    'wa': '<path %s d="M12 2.8a9.2 9.2 0 0 0-7.9 13.9L2.9 21.1l4.6-1.2A9.2 9.2 0 1 0 12 2.8z"/>'
          '<path d="M8.7 7.4c.3-.3.8-.3 1 .1l1 1.5c.2.3.2.7-.1 1l-.6.6c.5 1.2 1.5 2.2 2.7 2.7l.6-.6c.3-.3.7-.3 1-.1l1.5 1c.4.2.4.7.1 1l-.8.8c-.6.6-1.6.8-2.4.4-1.9-.9-3.4-2.4-4.3-4.3-.4-.8-.2-1.8.4-2.4z"/>' % S,
    'factory': '<path %s d="M3 21h18M4 21V11l5 3v-3l5 3V4h4v17M7 17h2M12 17h2"/>' % S,
    'shield': '<path %s d="M12 3l7 3v5.2c0 4.3-2.9 8-7 9.8-4.1-1.8-7-5.5-7-9.8V6z"/><path %s d="M9 12l2 2 4-4"/>' % (S, S),
    'truck': '<path %s d="M2.5 6.5h10.5v9.5H2.5zM13 10h4l3 3.2V16h-7"/><circle %s cx="6.5" cy="17.5" r="1.8"/><circle %s cx="16.5" cy="17.5" r="1.8"/>' % (S, S, S),
    'cash': '<rect %s x="2.5" y="6" width="19" height="12" rx="2"/><circle %s cx="12" cy="12" r="2.6"/><path %s d="M6 9.5v5M18 9.5v5"/>' % (S, S, S),
    'emi': '<rect %s x="3" y="5" width="18" height="16" rx="2"/><path %s d="M3 10h18M8 3v4M16 3v4M8 14.5h3M13 14.5h3M8 17.5h3"/>' % (S, S),
    'ruler': '<path %s d="M3 16.5L16.5 3 21 7.5 7.5 21z"/><path %s d="M7 12.5l1.6 1.6M10 9.5l1.6 1.6M13 6.5l1.6 1.6"/>' % (S, S),
    'lock': '<rect %s x="4.5" y="10.5" width="15" height="10" rx="2.2"/><path %s d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7M12 14.6v2.2"/>' % (S, S),
    'star': '<path d="M12 2.8l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.7l-5.6 3.1 1.3-6.2L3 9.3l6.3-.7z"/>',
    'share': '<circle %s cx="18" cy="5.5" r="2.5"/><circle %s cx="6" cy="12" r="2.5"/><circle %s cx="18" cy="18.5" r="2.5"/><path %s d="M8.2 10.8l7.6-4.1M8.2 13.2l7.6 4.1"/>' % (S, S, S, S),
    'phone': '<path d="M6.6 3.4c.4-.4 1.1-.4 1.4.1l2 2.6c.3.4.3 1-.1 1.4L8.7 8.7c1 2.2 2.8 4 5 5l1.2-1.2c.4-.4 1-.4 1.4-.1l2.6 2c.5.4.5 1 .1 1.4l-1.4 1.4c-1 1-2.6 1.2-3.9.6-3.6-1.7-6.5-4.6-8.2-8.2-.6-1.3-.4-2.9.6-3.9z"/>',
}
sprite = ['<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>',
          '<style>.lg-gold{fill:var(--logo-gold,#B4A256)}.lg-ink{fill:var(--logo-ink,#145638)}</style>',
          '<g id="kohir-logo">%s</g>' % inner]
for k, v in icons.items():
    sprite.append('<symbol id="ico-%s" viewBox="0 0 24 24">%s</symbol>' % (k, v))
sprite.append('</defs></svg>')
put('LOGO_SYMBOL', ''.join(sprite))

# ---------------------------------------------------------------- inline data
put('DATA', '<script type="application/json" id="kohir-data">%s</script>' %
    json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/'))

# ---------------------------------------------------------------- JSON-LD
B = data['business']
A = B['address']
mats = data['materials']
sizes = [s['id'] for s in data['sizes']]


def flagged(m, sid):
    return any(f.get('confirm') and f.get('field') == 'prices.' + sid for f in m.get('flags', []))


def prices(m):
    if m.get('hidden') or not m.get('layers') or m.get('pricesConfirm') or not m.get('prices'):
        return []
    return [m['prices'][s] for s in sizes if isinstance(m['prices'].get(s), (int, float)) and not flagged(m, s)]


all_p = [p for m in data['models'] for p in prices(m)]
faq = []
for q, a in re.findall(r'<details><summary>(.*?)</summary><p>(.*?)</p></details>', page, re.S):
    if 'class="demo"' in a:  # unconfirmed with Kohir yet: keep it off search results until it is
        continue
    faq.append({'@type': 'Question', 'name': html.unescape(re.sub('<[^>]+>', '', q)),
                'acceptedAnswer': {'@type': 'Answer', 'text': html.unescape(re.sub('<[^>]+>', '', a))}})

graph = [
    {'@type': 'Organization', '@id': SITE + '#org', 'name': B['name'], 'legalName': B['legalName'],
     'url': SITE, 'logo': SITE + 'assets/img/logo-512.png', 'email': B['email'], 'telephone': B['phoneE164'],
     'slogan': B['tagline'], 'sameAs': ['https://kohirmattresses.in/']},
    {'@type': 'FurnitureStore', '@id': SITE + '#store', 'name': B['name'], 'url': SITE,
     'image': SITE + 'assets/img/og.jpg', 'logo': SITE + 'assets/img/logo-512.png',
     'telephone': B['phoneE164'], 'email': B['email'], 'parentOrganization': {'@id': SITE + '#org'},
     'description': 'Mattress factory in Hyderabad making orthopedic, latex and custom-size diwan mattresses, with every foam density published.',
     'address': {'@type': 'PostalAddress', 'streetAddress': A['street'], 'addressLocality': A['locality'],
                 'addressRegion': A['region'], 'postalCode': A['postalCode'], 'addressCountry': A['country']},
     'areaServed': [{'@type': 'City', 'name': 'Hyderabad'}, {'@type': 'City', 'name': 'Secunderabad'}],
     'paymentAccepted': 'UPI, credit and debit cards, net banking, EMI',
     'currenciesAccepted': 'INR',
     'hasMap': 'https://www.google.com/maps/search/?api=1&query=Kohir+Mattresses+Plot+289+HMDA+Layout+Rd+opposite+Nagole+Shilparamam+Uppal+Hyderabad+500039'},
    {'@type': 'WebSite', '@id': SITE + '#site', 'url': SITE, 'name': B['name'], 'inLanguage': 'en-IN',
     'publisher': {'@id': SITE + '#org'}},
    {'@type': 'BreadcrumbList', '@id': SITE + '#crumbs', 'itemListElement': [
        {'@type': 'ListItem', 'position': 1, 'name': 'Kohir Mattresses', 'item': SITE},
        {'@type': 'ListItem', 'position': 2, 'name': 'Mattress sizes and prices', 'item': SITE + '#price'}]},
    {'@type': 'FAQPage', '@id': SITE + '#faq', 'mainEntity': faq},
]
if all_p:
    graph[1]['priceRange'] = '₹%s to ₹%s' % (format(min(all_p), ',d'), format(max(all_p), ',d'))
put('JSONLD_STATIC', ld({'@context': 'https://schema.org', '@graph': graph}))

products = []
for m in data['models']:
    ps = prices(m)
    if not ps:
        continue
    products.append({
        '@context': 'https://schema.org', '@type': 'Product', '@id': SITE + '#' + m['id'],
        'name': 'Kohir %s Mattress (%s in)' % (m['name'], m['heightIn']),
        'image': SITE + m['image'],
        'description': m['forWho'] + ' Layers: ' + '; '.join('%s %s mm, density %s' % (mats[l['m']]['label'], l['mm'], mats[l['m']]['density']) for l in m['layers']) + '.',
        'brand': {'@type': 'Brand', 'name': 'Kohir Mattresses'},
        'manufacturer': {'@id': SITE + '#org'},
        'category': 'Mattresses',
        'material': ', '.join(mats[l['m']]['label'] for l in m['layers']),
        'offers': {'@type': 'AggregateOffer', 'priceCurrency': 'INR', 'lowPrice': min(ps), 'highPrice': max(ps),
                   'offerCount': len(ps), 'seller': {'@id': SITE + '#store'}},
    })
put('JSONLD_PRODUCTS', ld(products, 'ld-products'))

# ---------------------------------------------------------------- photos not delivered yet
# A photo slot whose file isn't in assets/ stays hidden, so the live page never shows a broken image.
def photo_slot(mt):
    tag, src = mt.group(1), mt.group(2)
    tag = re.sub(r' hidden(?=>)', '', tag)
    if not os.path.exists(P(src)):
        print('photo missing, slot hidden: %s' % src)
        tag = tag[:-1] + ' hidden>'
    return tag + mt.group(0)[len(mt.group(1)):]
page = re.sub(r'(<figure class="[^"]*\bmedia\b[^"]*"[^>]*>)\s*<img src="([^"]+)"', photo_slot, page)

open(P('index.html'), 'w', encoding='utf-8').write(page)
print('index.html: %d products in JSON-LD, %d FAQ entries, %d bytes' % (len(products), len(faq), len(page.encode())))

# ---------------------------------------------------------------- Indic font subsets
# Three cuts per script, each holding only the letters the page uses:
#   'Kohir Lang'       the two language buttons, so English visitors download ~2 KB
#   'Kohir Indic'      serif headings (Noto Serif 500)
#   'Kohir Indic Sans' body text (Noto Sans 400 and 600)
# The last two load only once someone switches language, through unicode-range.
NOTO = os.environ.get('KOHIR_NOTO_DIR', '')
words = open(P('assets/js/app.js'), encoding='utf-8').read() + open(P('index.html'), encoding='utf-8').read()
for f in ('te', 'hi'):
    fp = P('assets/i18n', f + '.js')
    if os.path.exists(fp):
        words += open(fp, encoding='utf-8').read()
BUTTONS = {'telugu': 'తెలుగు', 'devanagari': 'हिंदी'}
for script, rng, slug in [('telugu', 'ఀ-౿', 'telugu'), ('devanagari', 'ऀ-ॿ', 'devanagari')]:
    chars = ''.join(sorted(set(re.findall('[%s‌‍।॥]' % rng, words)))) + '.,?!:;()%₹◌ 0123456789-'
    cuts = [('noto-serif-%s/files/noto-serif-%s-%s-500-normal.woff2' % (slug, slug, slug), 'noto-serif-%s-sub.woff2' % slug, chars),
            ('noto-sans-%s/files/noto-sans-%s-%s-400-normal.woff2' % (slug, slug, slug), 'noto-sans-%s-400-sub.woff2' % slug, chars),
            ('noto-sans-%s/files/noto-sans-%s-%s-600-normal.woff2' % (slug, slug, slug), 'noto-sans-%s-600-sub.woff2' % slug, chars),
            ('noto-sans-%s/files/noto-sans-%s-%s-500-normal.woff2' % (slug, slug, slug), 'kohir-lang-%s.woff2' % slug, BUTTONS[script])]
    for src, out, text in cuts:
        path = os.path.join(NOTO, src)
        if not NOTO or not os.path.exists(path):
            print('skip %s (set KOHIR_NOTO_DIR to the @fontsource folder)' % out)
            continue
        subprocess.check_call(['pyftsubset', path, '--text=' + text, '--layout-features=*', '--flavor=woff2',
                               '--output-file=' + P('assets/fonts', out)])
        print('%s: %d chars, %d bytes' % (out, len(text), os.path.getsize(P('assets/fonts', out))))
