/*
 * Ad-click capture: the ONE script that remembers which ad a visitor came from.
 * Loaded with `defer` in the <head> of every live page. Added 2026-12-26; it replaced five
 * inline copies that disagreed with each other and could mix two ads into one lead.
 *
 * A "touch" is one visit that arrived with ad or campaign tags. Rules:
 *   1. The newest ad click replaces the older one whole. Fields from two clicks are never combined.
 *   2. 90 days count from the click. Page views, reloads and the back button never extend it.
 *   3. A tagged link that is not an ad (utm_medium=organic, email...) is kept only when there is no live ad click.
 *   4. First and last touch are both kept.
 *   5. Saved to localStorage AND a first-party cookie, and the address is read again at submit,
 *      so the form still sends the click when a browser blocks storage.
 *   6. Nothing here may ever throw: a lead matters more than its tracking.
 *
 * Saved as: ccb_attribution (last touch, same flat shape the old scripts used), ccb_first_touch,
 * and the cookies ccb_attr and ccb_attr_first.
 *
 * Used by: js/quote-form.js -> ccbAttribution.forForm()      (sent as the nested `attribution` object)
 *          the 7 lp/ forms  -> ccbAttribution.fillInputs()   (fills the flat hidden inputs)
 * Both still work, with less data, if this file fails to load.
 *
 * After editing: node scripts/check-form-scripts.js  and  node scripts/test-attribution.js
 */
(function () {
  'use strict';

  var DAY = 86400000;
  var MAX_AGE = 90 * DAY;
  var LAST_KEY = 'ccb_attribution';
  var FIRST_KEY = 'ccb_first_touch';
  var LAST_COOKIE = 'ccb_attr';
  var FIRST_COOKIE = 'ccb_attr_first';
  var MAX_COOKIE = 3000;

  // Click ID -> the ad platform that adds it.
  var CLICK_IDS = { gclid: 'google', gbraid: 'google', wbraid: 'google', fbclid: 'meta', oppref: 'openai' };
  // Google also adds these; on their own they still prove a Google ad.
  var GOOGLE_EXTRAS = ['gad_source', 'gad_campaignid'];
  var UTMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id'];
  var PARAMS = ['gclid', 'gbraid', 'wbraid', 'fbclid', 'oppref'].concat(GOOGLE_EXTRAS, UTMS);
  // The hidden inputs on the lp/ forms (names = the CRM's flat fields).
  var FORM_INPUTS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid', 'gbraid', 'wbraid', 'oppref'];
  var SOURCES = { google: 'google', fb: 'meta', facebook: 'meta', ig: 'meta', instagram: 'meta', meta: 'meta', openai: 'openai' };

  var memory = { last: null, first: null };

  // ---- small helpers ----
  function clean(v) { return typeof v === 'string' ? v.trim().slice(0, 500) : ''; }
  function sourceChannel(t) {
    var s = clean(t.utm_source).toLowerCase();
    return Object.prototype.hasOwnProperty.call(SOURCES, s) ? SOURCES[s] : '';
  }
  function hasClickId(t) {
    for (var k in CLICK_IDS) { if (t[k]) return true; }
    return false;
  }
  function isAd(t) {
    if (hasClickId(t) || t.gad_source || t.gad_campaignid) return true;
    var m = clean(t.utm_medium).toLowerCase();
    if (/^(cpc|ppc|cpm|cpv|cpa|display|retargeting|remarketing)$/.test(m) || /(^|[^a-z])paid/.test(m)) return true;
    // A bare utm_source=google / fb / openai with no medium: treat as an ad, as the CRM does.
    return !m && !!sourceChannel(t);
  }
  function isLive(t, now) { return !!t && now - t.captured_at <= MAX_AGE; }
  function copy(t) {
    var out = {};
    for (var k in t) { if (Object.prototype.hasOwnProperty.call(t, k)) out[k] = t[k]; }
    return out;
  }

  // Tags from an address, plus the order the click IDs appear in it.
  function readUrl(url) {
    var out = { tags: {}, order: [], any: false };
    try {
      var q = String(url || '').split('#')[0];
      if (q.indexOf('?') === -1) return out;
      new URLSearchParams(q.slice(q.indexOf('?') + 1)).forEach(function (raw, name) {
        var v = clean(raw);
        if (!v || PARAMS.indexOf(name) === -1 || out.tags[name]) return;
        out.tags[name] = v;
        out.any = true;
        if (CLICK_IDS[name]) out.order.push(name);
      });
    } catch (e) { /* no tags */ }
    return out;
  }

  // Keep only the tags that belong to one platform. This is what stops a gclid and an fbclid travelling together.
  function onlyChannel(tags, channel) {
    var out = {}, i, k;
    for (k in CLICK_IDS) { if (tags[k] && CLICK_IDS[k] === channel) out[k] = tags[k]; }
    if (channel === 'google') {
      for (i = 0; i < GOOGLE_EXTRAS.length; i++) { if (tags[GOOGLE_EXTRAS[i]]) out[GOOGLE_EXTRAS[i]] = tags[GOOGLE_EXTRAS[i]]; }
    }
    var src = sourceChannel(tags);
    if (!src || src === channel) {
      for (i = 0; i < UTMS.length; i++) { if (tags[UTMS[i]]) out[UTMS[i]] = tags[UTMS[i]]; }
    }
    return out;
  }

  // Which platform a set of tags belongs to. Each platform appends its ID to the end of the link,
  // so when a shared link carries two, the last one is the newest click.
  function channelOf(tags, order) {
    if (order && order.length) return CLICK_IDS[order[order.length - 1]];
    if (tags.oppref) return 'openai';
    if (tags.gclid || tags.gbraid || tags.wbraid) return 'google';
    if (tags.fbclid) return 'meta';
    if (tags.gad_source || tags.gad_campaignid) return 'google';
    return sourceChannel(tags) || 'other';
  }

  // Take tags that belong to other platforms out of an address (all of them when channel is '').
  // The CRM also reads the tags inside landing_page, so a leftover there would mix two clicks again.
  function cleanUrl(url, channel) {
    try {
      var s = String(url || '');
      var hashAt = s.indexOf('#');
      var hash = hashAt === -1 ? '' : s.slice(hashAt);
      if (hashAt !== -1) s = s.slice(0, hashAt);
      var at = s.indexOf('?');
      if (at === -1) return s + hash;
      var read = readUrl(s);
      var keep = channel ? onlyChannel(read.tags, channel) : {};
      var parts = s.slice(at + 1).split('&').filter(function (p) {
        var name = p.split('=')[0];
        try { name = decodeURIComponent(name); } catch (e) { /* use it as it is */ }
        return PARAMS.indexOf(name) === -1 || !read.tags[name] || !!keep[name];
      });
      return s.slice(0, at) + (parts.length ? '?' + parts.join('&') : '') + hash;
    } catch (e) { return String(url || '').split('?')[0]; }
  }

  function makeTouch(tags, channel, page, referrer, when) {
    var t = onlyChannel(tags, channel);
    if (page) t.landing_page = cleanUrl(page, channel);
    t.referrer = typeof referrer === 'string' ? referrer.slice(0, 1000) : '';
    t.channel = channel;
    t.captured_at = when;
    t.v = 2;
    return t;
  }

  // The same click seen again (reload, back button, bookmark), not a new one.
  function sameClick(a, b) {
    if (!a || !b) return false;
    var k, i;
    if (hasClickId(a) || hasClickId(b)) {
      for (k in CLICK_IDS) { if (a[k] && a[k] === b[k]) return true; }
      return false;
    }
    for (i = 0; i < PARAMS.length; i++) { if ((a[PARAMS[i]] || '') !== (b[PARAMS[i]] || '')) return false; }
    return true;
  }

  // ---- cookies ----
  function readCookie(name) {
    try {
      var all = document.cookie.split(';');
      for (var i = 0; i < all.length; i++) {
        var c = all[i].trim();
        if (c.indexOf(name + '=') === 0) {
          var v = c.slice(name.length + 1);
          try { return decodeURIComponent(v); } catch (e) { return v; }
        }
      }
    } catch (e) { /* cookies blocked */ }
    return '';
  }
  // Google's own cookie: GCL.<unix seconds>.<gclid>
  function googleCookie() {
    var m = /^GCL\.(\d{9,11})\.(.+)$/.exec(readCookie('_gcl_aw'));
    return m ? { id: clean(m[2]), at: Number(m[1]) * 1000 } : null;
  }
  // Meta's own cookie: fb.<n>.<unix ms>.<fbclid>
  function metaCookie() {
    var m = /^fb\.\d+\.(\d{12,14})\.(.+)$/.exec(readCookie('_fbc'));
    return m ? { id: clean(m[2]), at: Number(m[1]) } : null;
  }

  // ---- reading what was saved ----
  // Turns saved data into one clean touch. Data from the old inline scripts (no `v`) can hold two platforms,
  // and its captured_at may be a later page view instead of the click.
  function normalize(raw, now) {
    if (!raw || typeof raw !== 'object') return null;
    var at = Number(raw.captured_at);
    if (!isFinite(at) || at <= 0) return null;
    if (at > now) at = now; // the device clock was changed
    var tags = {}, any = false, i, v;
    for (i = 0; i < PARAMS.length; i++) {
      v = clean(raw[PARAMS[i]]);
      if (v) { tags[PARAMS[i]] = v; any = true; }
    }
    var page = typeof raw.landing_page === 'string' ? raw.landing_page : '';
    if (raw.v === 2) {
      return any ? makeTouch(tags, clean(raw.channel) || channelOf(tags), page, raw.referrer, at) : null;
    }

    var g = googleCookie(), m = metaCookie();
    // Ad tags in the saved landing address are the click itself, so they settle which platform came last.
    var fromUrl = readUrl(page);
    var channel;
    if (fromUrl.any && isAd(fromUrl.tags)) {
      channel = channelOf(fromUrl.tags, fromUrl.order);
      // Tagged Google link whose gclid came from Google's cookie at the same moment: still one click.
      if (channel === 'google' && !hasClickId(fromUrl.tags) && g && g.id === tags.gclid && Math.abs(at - g.at) < 3600000) fromUrl.tags.gclid = tags.gclid;
      tags = fromUrl.tags;
    } else {
      if (!any) return null;
      channel = channelOf(tags);
      // Google and Meta mixed together: each platform's own cookie says when its click happened.
      if (channel === 'google' && tags.fbclid && g && g.id === tags.gclid && m && m.id === tags.fbclid && m.at > g.at) channel = 'meta';
    }
    var t = makeTouch(tags, channel, page, raw.referrer, at);
    if (g && t.gclid === g.id && g.at < t.captured_at) t.captured_at = g.at;
    if (m && t.fbclid === m.id && m.at < t.captured_at) t.captured_at = m.at;
    return t;
  }
  function readSaved(key, now) {
    try { return normalize(JSON.parse(window.localStorage.getItem(key) || 'null'), now); } catch (e) { return null; }
  }
  function readSavedCookie(name, now) {
    try { return normalize(JSON.parse(readCookie(name) || 'null'), now); } catch (e) { return null; }
  }
  // js/analytics-config.js saves the first page of the visit. If its address has tags, a page without a capture
  // script (as Service Areas was) recorded a click that nothing else kept.
  function readFirstPage(now) {
    try {
      var p = JSON.parse(window.localStorage.getItem('ccb_first_page') || 'null');
      var read = readUrl(p && p.landing_page);
      if (!read.any || !(p.captured_at > 0)) return null;
      return makeTouch(read.tags, channelOf(read.tags, read.order), p.landing_page, p.referrer, Math.min(p.captured_at, now));
    } catch (e) { return null; }
  }

  // ---- saving ----
  function writeCookie(name, touch, now) {
    try {
      var small = copy(touch);
      // The tags are already separate fields, so the cookie keeps only the page's path (it travels with every request).
      if (small.landing_page) small.landing_page = small.landing_page.split('?')[0].split('#')[0];
      if (small.referrer) small.referrer = small.referrer.split('?')[0].slice(0, 200);
      var value = encodeURIComponent(JSON.stringify(small));
      if (value.length > MAX_COOKIE) { delete small.referrer; delete small.utm_term; delete small.utm_content; value = encodeURIComponent(JSON.stringify(small)); }
      var tooBig = value.length > MAX_COOKIE; // then remove it, so an older click can't come back from it
      var left = Math.floor((touch.captured_at + MAX_AGE - now) / 1000);
      document.cookie = name + '=' + (tooBig ? '' : value) + '; Max-Age=' + (tooBig ? 0 : Math.max(left, 0)) + '; Path=/; SameSite=Lax' +
        (window.location.protocol === 'https:' ? '; Secure' : '');
    } catch (e) { /* cookies blocked */ }
  }
  function save(key, cookie, touch, now) {
    try { window.localStorage.setItem(key, JSON.stringify(touch)); } catch (e) { /* storage blocked */ }
    writeCookie(cookie, touch, now);
  }

  // ---- the decision ----
  // How complete a record is: 2 = has the tagged landing address, 1 = has a page, 0 = only an ID from a cookie.
  function detail(t) { return t.landing_page ? (readUrl(t.landing_page).any ? 2 : 1) : 0; }
  // Adds a touch to the list; the same click seen twice keeps its earliest time and its fullest record.
  function add(list, t) {
    if (!t) return;
    for (var i = 0; i < list.length; i++) {
      if (sameClick(list[i], t)) {
        var at = Math.min(t.captured_at, list[i].captured_at);
        if (detail(t) > detail(list[i])) list[i] = t;
        list[i].captured_at = at;
        return;
      }
    }
    list.push(t);
  }
  function newest(list) {
    var best = null;
    for (var i = 0; i < list.length; i++) { if (!best || list[i].captured_at > best.captured_at) best = list[i]; }
    return best;
  }

  // Reads everything known, picks the winner, saves it. Returns the live last touch or null.
  function capture() {
    var now = Date.now();
    var last = memory.last;
    var first = memory.first || readSaved(FIRST_KEY, now) || readSavedCookie(FIRST_COOKIE, now);
    var list = [];
    if (last) add(list, copy(last));
    // Another tab, or an old cached page, may have saved a newer click since.
    add(list, readSaved(LAST_KEY, now));
    add(list, readSavedCookie(LAST_COOKIE, now));
    if (first) add(list, copy(first));
    add(list, readFirstPage(now));

    var g = googleCookie();
    if (g && g.id) add(list, makeTouch({ gclid: g.id }, 'google', '', '', Math.min(g.at, now)));

    // This page's own address: a new click, unless we have seen the same click before.
    var url = readUrl(window.location.href);
    if (url.any) {
      var here = makeTouch(url.tags, channelOf(url.tags, url.order), window.location.href, document.referrer, now);
      // An expired click ID stays expired. Expired plain tags can be a real new visit from the same campaign.
      if (!hasClickId(here)) list = list.filter(function (t) { return isLive(t, now) || !sameClick(t, here); });
      add(list, here);
    }

    // OpenAI's cookie has no date in it, so it is only used when nothing else is known.
    var live = list.filter(function (t) { return isLive(t, now); });
    if (!live.length) {
      var op = clean(readCookie('__oppref'));
      if (op) {
        add(list, makeTouch({ oppref: op }, 'openai', '', '', now));
        live = list.filter(function (t) { return isLive(t, now); });
      }
    }

    var chosen = newest(live.filter(isAd)) || newest(live);
    if (!chosen) return null; // expired records stay saved, so an old click is still recognised if it is opened again

    if (!isLive(first, now)) {
      first = null;
      for (var i = 0; i < live.length; i++) { if (!first || live[i].captured_at < first.captured_at) first = live[i]; }
    }
    memory.last = chosen;
    memory.first = first;
    save(LAST_KEY, LAST_COOKIE, chosen, now);
    save(FIRST_KEY, FIRST_COOKIE, first, now);
    return chosen;
  }

  function publicFields(t) {
    var out = copy(t);
    delete out.v;
    return out;
  }

  // ---- used by the forms ----
  // The nested `attribution` object for js/quote-form.js. Always has landing_page and referrer.
  function forForm() {
    var out = {}, failed = false;
    try {
      var t = capture();
      if (t) {
        out = publicFields(t);
        if (memory.first) out.first_touch = publicFields(memory.first);
      }
    } catch (e) { out = {}; failed = true; }
    try {
      if (!out.landing_page) {
        // No ad, or a click known only from a cookie: send the first page of the visit.
        var p = {};
        try { p = JSON.parse(window.localStorage.getItem('ccb_first_page') || '{}') || {}; } catch (e2) { /* storage blocked */ }
        var page = p.landing_page || window.location.href.split('#')[0];
        // Tags still in this address belong to an expired click or another platform, so take them out,
        // unless the capture itself broke: then the CRM reading them from here is the only chance left.
        out.landing_page = failed ? page : cleanUrl(page, out.channel || '');
        out.referrer = out.referrer || p.referrer || (p.landing_page ? '' : document.referrer) || '';
      }
    } catch (e3) { /* the CRM accepts a lead with no landing page */ }
    return out;
  }

  // The flat hidden inputs on the lp/ forms. Empties the ones this click does not have, so an old value can't stay behind.
  function fillInputs() {
    try {
      var t = capture() || {};
      for (var i = 0; i < FORM_INPUTS.length; i++) {
        var el = document.getElementById(FORM_INPUTS[i]);
        if (el) el.value = t[FORM_INPUTS[i]] || '';
      }
      var lp = document.getElementById('landing_page');
      if (lp) lp.value = t.landing_page || cleanUrl(window.location.href, t.channel || '');
    } catch (e) { /* never block the form */ }
  }

  try { window.ccbAttribution = { forForm: forForm, fillInputs: fillInputs }; } catch (e) { /* nothing to do */ }
  try { capture(); } catch (e) { /* never break the page */ }
  // Only the lp/ forms have these inputs (the shared form has none).
  try { if (document.getElementById('landing_page')) fillInputs(); } catch (e) { /* never break the page */ }
})();
