/*
 * Google Analytics 4 (GA4), ready to switch on.
 *
 * To turn it on: replace the placeholder below with the real Measurement ID
 * from analytics.google.com (Admin > Data streams > the website stream), e.g.
 *   const GA4_ID = 'G-AB12CD34EF';
 * Until then this file does nothing at all.
 *
 * gtag.js is already loaded on every page for Google Ads; this only adds the
 * these events (GA4 only, sent to BOTH properties in GA4_IDS; every event also carries page_path):
 *   form_step_view       { step: 1|2|3, page_type }  step 1 when the form scrolls into view,
 *                                                   2 and 3 when js/quote-form.js shows them
 *   form_submit_success  { page_type }                when the CRM confirms the lead
 *   generate_lead        { service, town, form_id, page_type }  same moment, once per page load; mark this one as a key event in GA4
 *   phone_click          { location, page_type }      any tel: link; location = phone_bar, menu, header, footer, form, hero or page
 *   text_click           { location, page_type }      any sms: link, same locations
 *   email_click          { page_type }                any mailto: link
 *   quote_cta_click      { page_type }                "Get a FREE Quote" style buttons
 * It never touches the Google Ads conversion or the Meta Pixel.
 */
/*
 * Microsoft Clarity (heatmaps + anonymous session replays), project "Carolina Cleaning Boys website".
 * Added 2026-11-29. Masking = Balanced (form typing is hidden). Loads 1.5 s after the first scroll/tap/keypress
 * or 3 s after page load, whichever comes first, so it never slows the first paint. Off on localhost.
 */
(function () {
  try {
    if (/^(localhost|127\.0\.0\.1|\[::1\])?$/.test(location.hostname)) return;
    var CLARITY_ID = 'zlifrawjen';
    window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
    var done = false;
    function go() {
      if (done) return; done = true;
      var t = document.createElement('script'); t.async = true; t.src = 'https://www.clarity.ms/tag/' + CLARITY_ID;
      var y = document.getElementsByTagName('script')[0]; y.parentNode.insertBefore(t, y);
    }
    // 1.5 s after the first tap/scroll, not on it: loading during the tap made the form feel slow (INP, 2026-12-15).
    ['scroll', 'touchstart', 'pointerdown', 'keydown'].forEach(function (x) { window.addEventListener(x, function () { setTimeout(go, 1500); }, { once: true, passive: true }); });
    if (document.readyState === 'complete') { setTimeout(go, 3000); } else { window.addEventListener('load', function () { setTimeout(go, 3000); }); }
  } catch (e) { /* analytics must never break the page */ }
})();

/*
 * First page of the visit, for visitors who did NOT come from an ad (2026-12-15).
 * ccb_attribution (the script in each page's <head>) is only saved when the address has an ad click ID or utm_,
 * so free Google visitors reached the CRM with no landing page. js/quote-form.js uses this as the fallback.
 * Kept 30 days; the first page wins. It never overrides an ad click.
 */
(function () {
  try {
    var KEY = 'ccb_first_page', old = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (old && old.landing_page && (Date.now() - old.captured_at) < 2592000000) return;
    localStorage.setItem(KEY, JSON.stringify({ landing_page: location.href.split('#')[0], referrer: document.referrer, captured_at: Date.now() }));
  } catch (e) { /* private mode: the form falls back to its own page */ }
})();

const GA4_ID = 'G-WTNJTD8VC9';
// Both GA4 properties hang off the site's Google tag, so both get page views. Until 2026-12-19 our own events
// went only to the older one, so the newer one looked like it had no leads. Once G-DZ9MM0LCKZ is detached in
// the Google tag settings, take it out of this list.
const GA4_IDS = [GA4_ID, 'G-DZ9MM0LCKZ'];

(function () {
  if (!/^G-[A-Z0-9]+$/.test(GA4_ID) || GA4_ID === 'G-XXXXXXXXXX') return;

  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function () { window.dataLayer.push(arguments); };
  }
  // No gtag('config', GA4_ID) here on purpose: GA4 is attached to the site's existing Google tag
  // (AW-17822819353 / GT-MBNRHLTD), which already sends page views. G-WTNJTD8VC9 is the older property
  // with the history (Zach, 2026-10-17); G-DZ9MM0LCKZ was created 2026-10-17 and can be detached.
  // A config call here would count every visit twice. This file only adds the events below.

  var path = location.pathname;
  var pageType = (path === '/' || path === '/index.html') ? 'home'
    : path.indexOf('/services/') === 0 ? 'service'
    : path.indexOf('/locations/') === 0 ? 'city'
    : path.indexOf('/commercial/') === 0 ? 'commercial'
    : path.indexOf('/lp/') === 0 ? 'landing'
    : 'other';

  function send(name, params) {
    params = params || {};
    params.page_type = pageType;
    params.page_path = path;
    params.send_to = GA4_IDS;
    try { window.gtag('event', name, params); } catch (e) { /* never break the page */ }
  }

  // ---- form steps ---------------------------------------------------------
  var sentSteps = {};
  function stepView(n) {
    if (sentSteps[n]) return;
    sentSteps[n] = true;
    send('form_step_view', { step: n });
  }

  function watchForm() {
    // Step 1: when the form itself scrolls into view (the homepage form sits in the hero).
    var form = document.getElementById('leadForm');
    if (form && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { stepView(1); io.disconnect(); } });
      }, { threshold: 0.25 });
      io.observe(form);
    }
    // Steps 2 and 3: js/quote-form.js announces each step as it shows it.
    document.addEventListener('ccb:form-step', function (e) {
      var n = e && e.detail && e.detail.step;
      if (n > 1) stepView(n);
    });
  }

  // ---- which service and town the lead is for ------------------------------
  // Read just before the success message, because the lp/ pages replace the whole form.
  // Only the service names and a town go to Google: never a name, phone, email or street.
  function leadDetails() {
    var form = document.getElementById('leadForm') || document.getElementById('quoteForm');
    var out = { service: 'not set', town: 'not set', form_id: 'not set' };
    if (!form) return out;
    out.form_id = form.getAttribute('data-form-source') || form.id;
    var picked = [];
    form.querySelectorAll('input[name="services"]:checked').forEach(function (c) { picked.push(c.value); });
    var one = form.querySelector('[name="service_type"]');
    if (!picked.length && one && one.value) picked.push(one.value);
    if (!picked.length && typeof window.ccbComposeServiceType === 'function') picked.push(window.ccbComposeServiceType()); // lp/window-cleaning
    if (picked.length) out.service = picked.sort().join(', ').slice(0, 100);
    var cityEl = form.querySelector('[name="city"], #city');
    var town = ((cityEl && cityEl.value) || '').split(',')[0].replace(/\s+/g, ' ').trim().replace(/ N\.?C\.?$/i, '');
    if (town) {
      out.town = /^[A-Za-z][A-Za-z .'-]{1,28}$/.test(town)
        ? town.toLowerCase().replace(/(^|[ '-])[a-z]/g, function (m) { return m.toUpperCase(); })
        : 'other'; // digits or anything odd: could be an address typed in the wrong box
    }
    return out;
  }

  // ---- successful submission ---------------------------------------------
  // ccbShowSuccess is the page's own success handler (runs only after the CRM
  // confirms the lead). Wrap it so the original still runs exactly as before.
  var leadSent = false; // one lead per page load, even if the success handler ever runs twice
  function watchSuccess() {
    if (typeof window.ccbShowSuccess !== 'function' || window.ccbShowSuccess.__ga4) return;
    var original = window.ccbShowSuccess;
    var wrapped = function () {
      if (!leadSent) {
        leadSent = true;
        try { send('form_submit_success'); } catch (e) { /* ignore */ }
        try { send('generate_lead', leadDetails()); } catch (e) { /* ignore */ }
      }
      return original.apply(this, arguments);
    };
    wrapped.__ga4 = true;
    window.ccbShowSuccess = wrapped;
  }

  // ---- clicks ---------------------------------------------------------------
  // Where on the page a phone or text link sits. First match wins.
  function linkLocation(a) {
    var spots = [
      ['phone_bar', '.ccb-mobile-bar, .lp-sticky, .q-sticky'],
      ['menu', '.sidebar'],
      ['header', 'header'],
      ['footer', 'footer'],
      ['form', '#leadForm, #quoteFormWrap'],
      ['hero', '.hero, .service-hero, .lp-hero, .q-hero']
    ];
    for (var i = 0; i < spots.length; i++) { if (a.closest(spots[i][1])) return spots[i][0]; }
    return 'page';
  }

  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a') : null;
    if (!a) return;
    var href = (a.getAttribute('href') || '').toLowerCase();
    if (href.indexOf('tel:') === 0) return send('phone_click', { location: linkLocation(a) });
    if (href.indexOf('sms:') === 0) return send('text_click', { location: linkLocation(a) });
    if (href.indexOf('mailto:') === 0) return send('email_click');
    var text = (a.textContent || '').toLowerCase();
    if (text.indexOf('free quote') !== -1 || text.indexOf('free estimate') !== -1 || href === '#estimate-form') {
      send('quote_cta_click');
    }
  }, true);

  function init() { watchForm(); watchSuccess(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
