#!/usr/bin/env node
/*
 * Offline test of the ad-click journeys.
 *
 *   node scripts/test-attribution.js            # prints each payload and PASS / FAIL
 *   node scripts/test-attribution.js --quiet    # only the results
 *
 * Runs the REAL js/attribution.js, js/analytics-config.js, js/quote-form.js, the real form script inside each
 * lp/ page and the real redirect pages in a small pretend browser with a movable clock. Nothing goes online:
 * fetch() is replaced and only records what would have been sent to the CRM.
 *
 * Pretend parts: the page's form fields, and the cookies Google (_gcl_aw), Meta (_fbc) and OpenAI (__oppref) set.
 * No dependencies.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const cp = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://carolinacleaningboys.com';
const QUIET = process.argv.includes('--quiet');
const DAY = 86400000;
const START = Date.UTC(2026, 11, 1, 15, 0, 0);
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const inlineScripts = (html) => [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);

const LP_PAGES = ['brand-awareness', 'gutter-cleaning', 'pressure-washing', 'roof-washing', 'soft-washing', 'surface-cleaning', 'window-cleaning'];
const LP_HIDDEN = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid', 'gbraid', 'wbraid', 'oppref', 'landing_page'];
const FIELDS = { first_name: 'Test', last_name: 'Person', email: 'test@example.com', phone: '2525550147', address: '1 Test St', street_address: '1 Test St', city: 'Greenville', state: 'NC', zip: '27834', message: '', additional_info: '', referral_source: '', company_website: '', service_type: 'Pressure Washing' };
const PLATFORM = { gclid: 'google', gbraid: 'google', wbraid: 'google', gad_source: 'google', gad_campaignid: 'google', fbclid: 'meta', oppref: 'openai' };

// ---- pretend browser: one visitor on one device ----
class Browser {
  constructor(opts = {}) {
    this.now = START;
    this.storage = new Map();
    this.jar = new Map();
    this.blockStorage = !!opts.blockStorage;
    this.blockCookies = !!opts.blockCookies;
  }
  day(n) { this.now = START + n * DAY; return this; }
  setCookie(name, value, maxAgeSeconds) { this.jar.set(name, { value, until: this.now + maxAgeSeconds * 1000 }); }
  cookies() { return [...this.jar].filter(([, c]) => c.until > this.now).map(([n, c]) => n + '=' + c.value).join('; '); }

  // Open a page. opts: referrer, capture (false = js/attribution.js did not load), adCookies (false = ad tags blocked)
  open(address, opts = {}) {
    const browser = this;
    const url = new URL(address, SITE);
    const sent = [];
    const events = [];
    const listeners = {};
    const isLp = /^\/lp\/(?!quote)/.test(url.pathname);

    const el = (id, value = '') => ({
      id, value, disabled: false, checked: false, textContent: '', innerHTML: '', style: {}, type: 'text', offsetHeight: 0,
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      addEventListener(type, fn) { (listeners[id + ':' + type] = listeners[id + ':' + type] || []).push(fn); },
      setAttribute() {}, removeAttribute() {}, getAttribute: (n) => (n === 'data-form-source' ? 'full_form' : null), hasAttribute: () => false,
      querySelector: () => null, querySelectorAll: () => [], appendChild() {}, insertBefore() {}, insertAdjacentElement() {},
      scrollIntoView() {}, focus() {}, parentNode: { insertBefore() {}, removeChild() {} },
      getBoundingClientRect: () => ({ top: 0, bottom: 0 }),
    });
    const els = {};
    const names = isLp ? Object.keys(FIELDS).concat(LP_HIDDEN) : Object.keys(FIELDS);
    names.forEach((n) => { els[n] = el(n, FIELDS[n] || ''); });
    els.sms_consent = el('sms_consent'); els.sms_consent.type = 'checkbox';
    els.submitBtn = el('submitBtn');
    const form = el(isLp ? 'quoteForm' : 'leadForm');
    form.querySelector = (sel) => {
      const m = /^#([\w-]+)$/.exec(sel) || /^\[name="([\w-]+)"\]$/.exec(sel);
      if (m) return els[m[1]] || null;
      return /property_type/.test(sel) ? { value: 'Residential' } : null;
    };
    form.querySelectorAll = (sel) => (/services/.test(sel) ? [{ value: 'Pressure Washing' }] : []);
    els[form.id] = form;
    els.quoteFormWrap = el('quoteFormWrap');
    const callLink = el('callLink');

    const storage = {
      getItem: (k) => (browser.storage.has(k) ? browser.storage.get(k) : null),
      setItem: (k, v) => { browser.storage.set(k, String(v)); },
      removeItem: (k) => { browser.storage.delete(k); },
    };
    const document = {
      referrer: opts.referrer || '', readyState: 'loading', head: el('head'), body: el('body'),
      getElementById: (id) => els[id] || null,
      querySelector: () => null,
      querySelectorAll: (sel) => (sel === '.js-cta' ? [callLink] : []),
      getElementsByTagName: () => [el('s')],
      createElement: () => el('new'),
      addEventListener() {}, dispatchEvent() {},
      get cookie() { return browser.blockCookies ? '' : browser.cookies(); },
      set cookie(text) {
        if (browser.blockCookies) return;
        const [pair, ...attrs] = text.split(';');
        const at = pair.indexOf('=');
        const age = attrs.map((a) => /^\s*max-age=(-?\d+)/i.exec(a)).find(Boolean);
        browser.setCookie(pair.slice(0, at).trim(), pair.slice(at + 1), age ? Number(age[1]) : 1e9);
      },
    };
    class FakeDate extends Date {
      constructor(...a) { if (a.length) super(...a); else super(browser.now); }
      static now() { return browser.now; }
    }
    const win = {
      document, URLSearchParams, URL, TextEncoder, Uint8Array, Date: FakeDate,
      console: { log() {}, warn() {}, error() {} },
      navigator: { userAgent: 'offline-test' },
      location: { href: url.href, search: url.search, hash: url.hash, pathname: url.pathname, protocol: url.protocol, hostname: url.hostname, replace(to) { win.wentTo = new URL(to, url.href).href; } },
      setTimeout() {}, addEventListener() {}, alert(m) { throw new Error('alert: ' + m); },
      IntersectionObserver: class { observe() {} disconnect() {} }, MutationObserver: class { observe() {} }, CustomEvent: class {},
      gtag: (...a) => events.push(['gtag', ...a]), fbq: (...a) => events.push(['fbq', ...a]), oaiq: (...a) => events.push(['oaiq', ...a]),
      fetch: (to, req) => { sent.push(JSON.parse(req.body)); return { then() { return this; }, catch() { return this; } }; },
    };
    win.window = win;
    Object.defineProperty(win, 'localStorage', { get() { if (browser.blockStorage) throw new Error('SecurityError'); return storage; } });
    vm.createContext(win);
    const run = (code, name) => vm.runInContext(code, win, { filename: name });

    if (opts.redirectPage) {
      inlineScripts(read(opts.redirectPage)).forEach((s) => run(s, opts.redirectPage));
      return { wentTo: win.wentTo };
    }

    // Same order as the live pages: form script in the body, then the deferred files, then the ad platforms' own files.
    if (isLp) {
      const file = 'lp/' + url.pathname.split('/')[2] + '/index.html';
      inlineScripts(read(file)).filter((s) => /getElementById\('quoteForm'\)\.addEventListener|js-cta/.test(s)).forEach((s) => run(s, file));
    } else {
      run(read('js/quote-form.js'), 'js/quote-form.js');
    }
    if (opts.capture !== false) run(read('js/attribution.js'), 'js/attribution.js');
    run(read('js/analytics-config.js'), 'js/analytics-config.js');
    if (opts.adCookies !== false && !this.blockCookies) {
      const q = url.searchParams;
      if (q.get('gclid')) this.setCookie('_gcl_aw', 'GCL.' + Math.floor(this.now / 1000) + '.' + q.get('gclid'), 90 * 86400);
      if (q.get('fbclid')) this.setCookie('_fbc', 'fb.1.' + this.now + '.' + q.get('fbclid'), 90 * 86400);
      if (q.get('oppref')) this.setCookie('__oppref', encodeURIComponent(q.get('oppref')), 30 * 86400);
    }

    return {
      win, events,
      submit() {
        if (isLp) listeners['quoteForm:submit'].forEach((fn) => fn({ preventDefault() {}, target: form }));
        else win.submitForm({ preventDefault() {} });
        if (sent.length !== 1) throw new Error('the form sent ' + sent.length + ' leads instead of 1');
        return JSON.parse(JSON.stringify(sent[0]));
      },
      tapCall() { (listeners['callLink:click'] || []).forEach((fn) => fn({})); },
    };
  }
}

// ---- what the CRM would read: nested attribution over flat fields, then the tags inside landing_page ----
function seenByCrm(payload) {
  const src = Object.assign({}, payload, payload.attribution || {});
  const out = {};
  let lp = new URLSearchParams();
  try { lp = new URL(src.landing_page).searchParams; } catch (e) { /* not an address */ }
  for (const k of [...Object.keys(PLATFORM), 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content']) {
    const v = (typeof src[k] === 'string' && src[k]) || lp.get(k);
    if (v) out[k] = v;
  }
  return out;
}

let failed = 0;
let passed = 0;
function show(payload) {
  const keep = payload.attribution
    ? { attribution: payload.attribution, oppref: payload.oppref, fbc: payload.fbc }
    : Object.fromEntries([...LP_HIDDEN, 'fbc'].map((k) => [k, payload[k]]));
  return JSON.stringify(keep, null, 2).replace(/^/gm, '      ');
}
function test(name, fn) {
  try {
    const payload = fn();
    passed++;
    console.log('PASS  ' + name);
    if (!QUIET && payload) console.log(show(payload) + '\n');
  } catch (e) {
    failed++;
    console.log('FAIL  ' + name + '\n      ' + e.message + '\n');
  }
}
function same(actual, expected, what) {
  const a = JSON.stringify(actual), b = JSON.stringify(expected);
  if (a !== b) throw new Error((what || 'value') + '\n        got      ' + a + '\n        expected ' + b);
}
// `expected` must be everything the CRM can see: an extra tag from another click fails the test.
function expectAd(payload, expected) {
  const sort = (o) => Object.fromEntries(Object.entries(o).sort());
  same(sort(seenByCrm(payload)), sort(expected), 'tags the CRM would see');
  const platforms = new Set(Object.keys(seenByCrm(payload)).filter((k) => PLATFORM[k]).map((k) => PLATFORM[k]));
  if (platforms.size > 1) throw new Error('two ad platforms in one lead: ' + [...platforms]);
  if (!payload.attribution) LP_HIDDEN.forEach((k) => { if (typeof payload[k] !== 'string') throw new Error(k + ' must be text, or the CRM rejects the lead'); });
  return payload;
}

// ---- the ads ----
const G1 = { gclid: 'G1click', gad_source: '1', gad_campaignid: '2201' };
const G2 = { gclid: 'G2click', gad_source: '1', gad_campaignid: '2202' };
const M1 = { fbclid: 'M1click', utm_source: 'ig', utm_medium: 'paid', utm_campaign: 'house-wash' };
const O1 = { oppref: 'O1click', utm_source: 'openai', utm_medium: 'cpc', utm_campaign: 'chat' };
const link = (page, tags) => page + '?' + new URLSearchParams(tags);

// Every journey runs on both kinds of form.
for (const [kind, page, other] of [['main form', '/', '/services/roof-cleaning.html'], ['lp form', '/lp/pressure-washing/', '/lp/roof-washing/']]) {
  const T = (name, fn) => test(kind + ': ' + name, fn);

  T('Google click', () => expectAd(new Browser().open(link(page, G1)).submit(), G1));
  T('Google iPhone click (gbraid only)', () => expectAd(new Browser().open(link(page, { gbraid: 'GB1', gad_source: '1' })).submit(), { gbraid: 'GB1', gad_source: '1' }));
  T('Meta click', () => expectAd(new Browser().open(link(page, M1)).submit(), M1));
  T('ChatGPT click', () => expectAd(new Browser().open(link(page, O1)).submit(), O1));

  T('Google, then Meta 10 days later', () => {
    const b = new Browser(); b.open(link(other, G1));
    return expectAd(b.day(10).open(link(page, M1)).submit(), M1);
  });
  T('Meta, then Google 10 days later', () => {
    const b = new Browser(); b.open(link(other, M1));
    return expectAd(b.day(10).open(link(page, G1)).submit(), G1);
  });
  T('ChatGPT, then Google 10 days later', () => {
    const b = new Browser(); b.open(link(other, O1));
    return expectAd(b.day(10).open(link(page, G1)).submit(), G1);
  });
  T('Google, then Meta, then a page with no tags', () => {
    const b = new Browser(); b.open(link(other, G1)); b.day(10).open(link(other, M1));
    return expectAd(b.day(11).open(page).submit(), M1);
  });
  T('Google, Meta, then the old Google link opened again with Back', () => {
    const b = new Browser(); b.open(link(page, G1)); b.day(10).open(link(page, M1));
    return expectAd(b.day(11).open(link(page, G1)).submit(), M1);
  });
  T('two Google clicks: the newest one, whole', () => {
    const b = new Browser(); b.open(link(page, Object.assign({ utm_campaign: 'old' }, G1)));
    return expectAd(b.day(5).open(link(page, G2)).submit(), G2);
  });
  T('Google ad, then an untagged-ad link (Google Business Profile): the ad keeps it', () => {
    const b = new Browser(); b.open(link(other, G1));
    return expectAd(b.day(3).open(link(page, { utm_source: 'google', utm_medium: 'organic' })).submit(), G1);
  });
  T('one link carrying a gclid and then an fbclid (shared on Facebook)', () => expectAd(new Browser().open(link(page, { gclid: 'G1click', fbclid: 'M1click' })).submit(), { fbclid: 'M1click' }));

  T('storage blocked, same page: read again at submit', () => expectAd(new Browser({ blockStorage: true, blockCookies: true }).open(link(page, M1)).submit(), M1));
  T('localStorage blocked, second page: the cookie has it', () => {
    const b = new Browser({ blockStorage: true }); b.open(link(other, M1));
    return expectAd(b.day(1).open(page).submit(), M1);
  });
  T('cookies blocked, second page: localStorage has it', () => {
    const b = new Browser({ blockCookies: true }); b.open(link(other, M1));
    return expectAd(b.day(1).open(page).submit(), M1);
  });
  T('js/attribution.js did not load, same page: the lead still goes and keeps its tags', () => expectAd(new Browser().open(link(page, M1), { capture: false }).submit(), M1));

  T('return visit on day 89, with visits in between: still counted', () => {
    const b = new Browser(); b.open(link(other, G1)); b.day(40).open(other); b.day(80).open(other);
    return expectAd(b.day(89).open(page).submit(), G1);
  });
  T('return visit on day 91, with visits in between: expired', () => {
    const b = new Browser(); b.open(link(other, G1)); b.day(40).open(other); b.day(80).open(other);
    return expectAd(b.day(91).open(page).submit(), {});
  });
  T('the same ad link opened again on day 91 (bookmark): expired', () => {
    const b = new Browser(); b.open(link(page, G1)); b.day(80).open(link(page, G1));
    return expectAd(b.day(91).open(link(page, G1)).submit(), {});
  });
  T('no ad at all', () => expectAd(new Browser().open(page).submit(), {}));

  // Saved by the scripts that were live until this change.
  const oldData = (b, bundle, ageDays) => b.storage.set('ccb_attribution', JSON.stringify(Object.assign({ referrer: '' }, bundle, { captured_at: b.now - ageDays * DAY })));
  T('old saved Meta click, 20 days old', () => {
    const b = new Browser(); oldData(b, Object.assign({ landing_page: SITE + link('/lp/quote/', M1) }, M1), 20);
    return expectAd(b.open(page).submit(), M1);
  });
  T('old saved mix, Meta address last', () => {
    const b = new Browser(); oldData(b, Object.assign({ landing_page: SITE + link('/', M1), gclid: 'G1click' }, M1), 5);
    b.setCookie('_gcl_aw', 'GCL.' + Math.floor((b.now - 15 * DAY) / 1000) + '.G1click', 60 * 86400);
    return expectAd(b.open(page).submit(), M1);
  });
  T('old saved mix with no tagged address: the platform cookies show Meta was newer', () => {
    const b = new Browser(); oldData(b, Object.assign({ landing_page: SITE + '/our-work.html', gclid: 'G1click' }, M1), 0);
    b.setCookie('_gcl_aw', 'GCL.' + Math.floor((b.now - 15 * DAY) / 1000) + '.G1click', 60 * 86400);
    b.setCookie('_fbc', 'fb.1.' + (b.now - 5 * DAY) + '.M1click', 60 * 86400);
    return expectAd(b.open(page).submit(), M1);
  });
  T('old saved Google click whose date was renewed by page views: the real click date counts', () => {
    const b = new Browser(); b.day(100);
    oldData(b, { landing_page: SITE + '/our-work.html', gclid: 'G1click' }, 1);
    b.setCookie('_gcl_aw', 'GCL.' + Math.floor((b.now - 60 * DAY) / 1000) + '.G1click', 30 * 86400);
    b.open(other);
    expectAd(b.day(129).open(other).submit(), { gclid: 'G1click' });
    return expectAd(b.day(131).open(page).submit(), {});
  });
  T('broken saved data never stops the lead', () => {
    for (const junk of ['{', 'null', '[]', '"x"', '{"captured_at":"soon","gclid":5}', '{"captured_at":1,"landing_page":7}']) {
      const b = new Browser();
      ['ccb_attribution', 'ccb_first_touch', 'ccb_first_page'].forEach((k) => b.storage.set(k, junk));
      ['ccb_attr', 'ccb_attr_first', '_gcl_aw', '_fbc', '__oppref'].forEach((k) => b.setCookie(k, '%E0%A4%A', 9999));
      b.jar.delete('__oppref');
      expectAd(b.open(link(page, M1)).submit(), M1);
    }
    return null;
  });
}

test('main form: first and last touch are both sent, each with its own page and date', () => {
  const b = new Browser(); b.open(link('/lp/quote/', M1), { referrer: 'https://l.instagram.com/' });
  b.day(10).open(link('/services/roof-cleaning.html', G1), { referrer: 'https://www.google.com/' });
  const p = b.day(12).open('/').submit(), a = p.attribution;
  same([a.channel, a.landing_page, a.referrer, a.captured_at], ['google', SITE + link('/services/roof-cleaning.html', G1), 'https://www.google.com/', START + 10 * DAY], 'last touch');
  same([a.first_touch.channel, a.first_touch.fbclid, a.first_touch.landing_page, a.first_touch.captured_at], ['meta', 'M1click', SITE + link('/lp/quote/', M1), START], 'first touch');
  return p;
});
test('main form: no ad sends the first page of the visit and its referrer', () => {
  const b = new Browser(); b.open('/our-story.html', { referrer: 'https://www.google.com/' });
  const p = b.open('/').submit();
  same([p.attribution.landing_page, p.attribution.referrer], [SITE + '/our-story.html', 'https://www.google.com/']);
  return p;
});
test('main form: an ad click from before today, recorded only as the first page (Service Areas had no capture)', () => {
  const b = new Browser(); b.storage.set('ccb_first_page', JSON.stringify({ landing_page: SITE + link('/locations/', G1), referrer: '', captured_at: b.now - 4 * DAY }));
  return expectAd(b.open('/').submit(), G1);
});

test('lp form: a Google ID the browser put back in a hidden box is cleared when Meta is the newest click', () => {
  const pg = new Browser().open(link('/lp/pressure-washing/', M1));
  pg.win.document.getElementById('gclid').value = 'G1click';
  return expectAd(pg.submit(), M1);
});

for (const name of LP_PAGES) test('lp/' + name + ': Google, then Meta', () => {
  const b = new Browser(); b.open(link('/', G1));
  expectAd(b.day(2).open(link('/lp/' + name + '/', M1)).submit(), M1);
});

test('lp/brand-awareness: a call tap sends Meta Contact and no Google conversion', () => {
  const pg = new Browser().open('/lp/brand-awareness/'); pg.tapCall();
  same(pg.events, [['fbq', 'track', 'Contact']], 'events after the tap');
});

const stubs = cp.execSync('git ls-files "*.html"', { cwd: ROOT, encoding: 'utf8' }).split('\n').filter((f) => f && /http-equiv="refresh"/.test(read(f)));
test('all ' + stubs.length + ' redirect pages keep the query string and hash, and the ad reaches the form', () => {
  if (stubs.length < 43) throw new Error('expected at least 43 redirect pages');
  for (const f of stubs) {
    const b = new Browser();
    const { wentTo } = b.open(link('/' + f, G1) + '#hero-quote-form', { redirectPage: f });
    if (!wentTo || !wentTo.endsWith(link('', G1) + '#hero-quote-form')) throw new Error(f + ' went to ' + wentTo);
    expectAd(b.open(wentTo).submit(), G1);
  }
});

console.log('\n' + passed + ' passed, ' + failed + ' failed. Nothing was sent online.');
process.exit(failed ? 1 : 0);
