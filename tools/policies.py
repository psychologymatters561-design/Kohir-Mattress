#!/usr/bin/env python3
"""Writes the five policy pages a payment gateway asks for: terms, privacy, refunds, shipping, contact.

Facts come from products.json. Anything Kohir has not confirmed carries a Demo chip, so nothing
unconfirmed reads as a promise. Edit the text here, then run tools/build.sh.
"""
import html
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://psychologymatters561-design.github.io/Kohir-Mattress/'
UPDATED = '4 December 2026'

D = json.load(open(os.path.join(ROOT, 'products.json'), encoding='utf-8'))
B, T = D['business'], D['terms']
A = B['address']
ADDR = '%s, %s, %s %s' % (A['street'], A['locality'], A['region'], A['postalCode'])
E = html.escape
DEMO = '<span class="demo">Demo</span>'
PHONE = '<a href="tel:%s">%s</a>' % (B['phoneE164'], E(B['phoneDisplay']))
MAIL = '<a href="mailto:%s">%s</a>' % (B['email'], E(B['email']))
WA = '<a href="https://wa.me/%s" target="_blank" rel="noopener">WhatsApp</a>' % B['whatsapp']

PAGES = [
    ('terms', 'Terms of sale', 'The terms for buying a Kohir mattress on this website: orders, prices, payment, made-to-order production, delivery and warranty.'),
    ('privacy', 'Privacy policy', 'What Kohir Mattresses collects when you order, why, who it is shared with, and how to see, correct or delete it.'),
    ('refunds', 'Cancellations and refunds', 'How to cancel a Kohir mattress order, what happens if it arrives damaged, and how refunds reach you.'),
    ('shipping', 'Shipping and delivery', 'Where Kohir Mattresses delivers, how long a made-to-order mattress takes, and what happens on delivery day.'),
    ('contact', 'Contact us', 'Phone, WhatsApp, email and address for Kohir Mattresses, Kohir Innovations Pvt Ltd, Uppal, Hyderabad.'),
]


def sec(h, *paras):
    return '<h2>%s</h2>\n%s' % (h, '\n'.join('<p>%s</p>' % p for p in paras))


BODY = {}

BODY['terms'] = '\n'.join([
    sec('Who you are buying from',
        'Kohir Mattresses is a brand of %s, %s. Phone %s, email %s.' % (E(B['legalName']), E(ADDR), PHONE, MAIL)),
    sec('Your order',
        'When you pay on this website, you order the mattress, size and price shown at checkout.',
        'We call you to confirm your size, address and a delivery date. %s' % DEMO,
        'If we cannot fulfil your order, for example because we cannot deliver to your pincode, we cancel it and refund you in full.'),
    sec('Prices',
        'Prices are in Indian rupees and are shown on this website for each model and size.',
        'Whether prices include GST, and how the GST invoice is issued, is waiting for Kohir to confirm. %s' % DEMO,
        'Custom sizes are priced on WhatsApp before you pay anything.'),
    sec('Payment',
        'You pay online through Razorpay, by UPI, debit or credit card, net banking or EMI. Your card and UPI details go to the payment gateway. We never see or store them.',
        'EMI is offered by the lender you choose at checkout, on that lender\'s terms. Tenure and any no-cost EMI offer are waiting for Kohir to confirm. %s' % DEMO,
        'This website does not offer cash on delivery.'),
    sec('Made to order',
        'Your mattress is made in our Hyderabad factory after you order. Delivery is covered on the <a href="shipping.html">shipping and delivery</a> page, cancellations and refunds on the <a href="refunds.html">cancellations and refunds</a> page.'),
    sec('Warranty',
        'Warranty is up to 10 years, depending on the model. The years for each model, what the warranty covers and how to claim are waiting for Kohir to confirm. %s' % DEMO,
        'Your warranty is with the factory that made your mattress, not with a dealer.'),
    sec('About health claims',
        'Our mattresses are built to support your spine. They are not a medical device, and they do not treat or cure any condition. If you have a back problem, talk to your doctor about what is right for you.'),
    sec('Law',
        'These terms follow the laws of India. Any dispute goes to the courts in Hyderabad, Telangana. %s' % DEMO),
])

BODY['privacy'] = '\n'.join([
    sec('What we collect when you order',
        'Your name, mobile number, delivery address and pincode, and your email if you choose to give it. For a gift, the name and mobile number of the person receiving it.',
        'Razorpay handles your payment. We receive the payment status and a payment ID. We never receive your card or UPI details.'),
    sec('Why we use it',
        'To make and deliver your mattress, to call you or the person receiving it before delivery, to send your receipt, and to look after your warranty. We do not use it for anything else without asking you.'),
    sec('Who we share it with',
        'Only the people who deliver your order, and Razorpay to process your payment. We share it with authorities only when the law requires it. We never sell your data.'),
    sec('What your browser keeps',
        'This website remembers your language and your answer to "Who is this for?" in your own browser, so the page looks right when you come back. It stays on your device and is not sent to us.'),
    sec('Analytics and ads',
        'This website is set up for Google Analytics and the Meta Pixel, to measure which pages and ads lead to orders. When they are switched on, they set cookies, and you can block them in your browser settings. They are not switched on yet. %s' % DEMO),
    sec('WhatsApp',
        'If you message us on WhatsApp, the chat is also covered by WhatsApp\'s own privacy policy.'),
    sec('How long we keep it',
        'We keep order records for as long as tax law and your warranty need them. The exact period is waiting for Kohir to confirm. %s' % DEMO),
    sec('Your rights',
        'You can ask to see, correct or delete your personal data, as the Digital Personal Data Protection Act, 2023 allows. Email %s or call %s. The name of the person who handles these requests is waiting for Kohir to confirm. %s' % (MAIL, PHONE, DEMO)),
])

BODY['refunds'] = '\n'.join([
    sec('Changing or cancelling your order',
        'Call or %s us as soon as you can. If we have not started making your mattress, you get a full refund. %s' % (WA, DEMO),
        'Once your mattress has been made, and for custom sizes cut to your measurement, the cancellation rules are waiting for Kohir to confirm. %s' % DEMO),
    sec('If it arrives damaged or wrong',
        'Please check your mattress when it arrives. If it is damaged, or not the model or size you ordered, send us photos on %s within 48 hours and we will replace it. %s' % (WA, DEMO)),
    sec('The 7-night return',
        'Sleep on your new mattress for up to seven nights from the day it is delivered. If it is not right for you, %s us before your seventh night is over and tell us what feels wrong. %s' % (WA, DEMO),
        'We will try to put it right first. If you still want to return it, we collect it from your door and refund what you paid, back to the way you paid.',
        'This applies to standard sizes. The mattress must come back clean, dry and undamaged, so please sleep on it with a sheet or a mattress protector. Custom-cut sizes are made to fit one bed, so they cannot be returned, though they keep their full warranty.'),
    sec('How refunds reach you',
        'Refunds go back to the way you paid, through Razorpay. Banks usually take 5 to 7 working days after we start the refund. %s' % DEMO),
    sec('Warranty claims',
        'A fault covered by warranty is repaired or replaced, not refunded. See the <a href="terms.html">terms of sale</a>.'),
])

BODY['shipping'] = '\n'.join([
    sec('Where we deliver',
        '%s.' % E(T['delivery']['value']),
        'Outside Hyderabad and Secunderabad, we confirm delivery and any charge with you on a call before your order is final. %s' % DEMO),
    sec('How long it takes',
        'Every mattress is made to order in our Hyderabad factory. The usual number of days from order to delivery is waiting for Kohir to confirm. %s' % DEMO),
    sec('Before we come',
        'We call you to agree a delivery date. %s' % DEMO,
        'For a gift, we call the person receiving it, so nobody is surprised at the door. %s' % DEMO),
    sec('On delivery day',
        'Please check your mattress before our team leaves. If anything is wrong, see <a href="refunds.html">cancellations and refunds</a>.',
        'Whether we take away your old mattress is waiting for Kohir to confirm. %s' % DEMO),
])

BODY['contact'] = '\n'.join([
    '<dl class="pol__card">',
    '<dt>Business</dt><dd>%s, trading as %s</dd>' % (E(B['legalName']), E(B['name'])),
    '<dt>Address</dt><dd>%s</dd>' % E(ADDR),
    '<dt>Phone</dt><dd>%s</dd>' % PHONE,
    '<dt>WhatsApp</dt><dd><a href="https://wa.me/%s" target="_blank" rel="noopener">%s</a></dd>' % (B['whatsapp'], E(B['phoneDisplay'])),
    '<dt>Email</dt><dd>%s</dd>' % MAIL,
    '<dt>Hours</dt><dd>%s</dd>' % (E(B['hours']['value']) if B['hours'].get('value') else 'Waiting for Kohir to confirm. ' + DEMO),
    '<dt>GSTIN</dt><dd>Waiting for Kohir to confirm. %s</dd>' % DEMO,
    '</dl>',
    '<div class="cta-row"><a class="btn btn--wa" href="https://wa.me/%s" target="_blank" rel="noopener">WhatsApp us</a><a class="btn btn--ghost" href="tel:%s">Call %s</a></div>' % (B['whatsapp'], B['phoneE164'], E(B['phoneDisplay'])),
])

TEMPLATE = '''<!doctype html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} | Kohir Mattresses</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{site}{slug}.html">
<meta name="theme-color" content="#141833">
<link rel="icon" href="assets/img/favicon-64.png" type="image/png" sizes="64x64">
<link rel="stylesheet" href="assets/css/site.css">
</head>
<body class="pol-page">
<a class="skip" href="#main">Skip to content</a>
<header class="pol__top">
  <div class="wrap pol__bar">
    <a href="./" class="pol__brand"><img src="assets/img/kohir-logo.svg" width="64" height="40" alt="Kohir Mattresses home"></a>
    <a class="btn btn--buy btn--sm" href="./#price">Back to the mattresses</a>
  </div>
</header>
<main id="main" class="pol section">
  <div class="wrap wrap--narrow">
    <p class="eyebrow">Kohir Mattresses · Updated {updated}</p>
    <h1>{title}</h1>
    <p class="pol__draft"><span class="demo">Demo</span> This page is a draft for Kohir to review. Lines marked Demo are waiting for Kohir's confirmation.</p>
{body}
  </div>
</main>
<footer class="foot">
  <div class="wrap">
    <nav class="foot__pol" aria-label="Policies">{nav}</nav>
    <div class="foot__small"><p>{legal} · {addr}</p><p>© 2026 {legal}</p></div>
  </div>
</footer>
</body>
</html>
'''


def nav(current):
    out = []
    for slug, title, _ in PAGES:
        cur = ' aria-current="page"' if slug == current else ''
        out.append('<a href="%s.html"%s>%s</a>' % (slug, cur, E(title)))
    return ''.join(out)


for slug, title, desc in PAGES:
    page = TEMPLATE.format(title=E(title), desc=E(desc), site=SITE, slug=slug, updated=UPDATED,
                           body=BODY[slug], nav=nav(slug), legal=E(B['legalName']), addr=E(ADDR))
    with open(os.path.join(ROOT, slug + '.html'), 'w', encoding='utf-8') as f:
        f.write(page)
    print('wrote %s.html' % slug)
