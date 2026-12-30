/*
 * Shared quote form: every page with the lead form (#leadForm) loads this file.
 * One copy, so a fix here fixes all 29 forms. Added 2026-10-14 (was copied
 * inline into each page before).
 *
 * The page's <form> carries data-form-source="full_form" (homepage),
 * "service_page" or "location_hub" - sent to the CRM as form_source.
 *
 * Steps (same order on every page):
 *   1 contact: property type, name, email, phone, SMS consent
 *   2 property + service: street, city, state, services, window questions
 *   3 details: how did you hear about us, notes, submit
 *
 * The lead is POSTed to the CRM (/api/leads/web). The success message and the
 * Meta Lead + Google Ads conversion fire ONLY after the CRM confirms receipt.
 * After editing: node scripts/check-form-scripts.js  (a syntax error here
 * silently stops every lead on the site).
 */

// ---- step navigation (works with the homepage card and the section layout) ----
function ccbFormSections() {
    var form = document.getElementById('leadForm');
    return form ? form.querySelectorAll('.form-section') : [];
}
function ccbPhoneOk(raw) {
    var d = String(raw || '').replace(/\D/g, '');
    if (d.length === 11 && d.charAt(0) === '1') d = d.slice(1);
    if (d.length !== 10) return false;
    if (/^(\d)\1{9}$/.test(d)) return false;
    if (d === '1234567890' || d === '0123456789' || d === '9876543210') return false;
    if (d.charAt(0) === '0' || d.charAt(0) === '1') return false;
    return true;
}
// ---- step errors: ALL of them at once, each one under its own box (2026-12-15, Clarity: people tapped Next
// several times because the form only ever named one problem at a time, and most pages used a pop-up alert) ----
function ccbClearFieldError(el) {
    if (!el) return;
    el.classList.remove('ccb-bad');
    el.removeAttribute('aria-invalid');
    var msg = document.getElementById('ccbErr_' + (el.id || 'x'));
    if (msg) { msg.parentNode.removeChild(msg); el.removeAttribute('aria-describedby'); }
}
function ccbFieldError(el, text) {
    ccbClearFieldError(el);
    var p = document.createElement('p');
    p.className = 'ccb-field-error';
    p.id = 'ccbErr_' + el.id;
    p.textContent = text;
    el.classList.add('ccb-bad');
    el.setAttribute('aria-invalid', 'true');
    el.setAttribute('aria-describedby', p.id);
    el.insertAdjacentElement('afterend', p);
    var clear = function () { ccbClearFieldError(el); el.removeEventListener('input', clear); el.removeEventListener('change', clear); };
    el.addEventListener('input', clear);
    el.addEventListener('change', clear);
}
// The one-line summary just above the Next button (made here on pages whose HTML doesn't have it).
function ccbErrorLine(section) {
    var el = section.querySelector('.hero-form-error');
    if (!el) {
        el = document.createElement('div');
        el.className = 'hero-form-error';
        el.setAttribute('aria-live', 'polite');
        var nav = section.querySelector('.form-nav-buttons');
        if (nav) { nav.parentNode.insertBefore(el, nav); } else { section.appendChild(el); }
    }
    return el;
}
function ccbValidateSection(section) {
    var line = ccbErrorLine(section);
    line.textContent = '';
    var bad = [];
    var need = function (id, text, ok) {
        var el = section.querySelector('#' + id);
        if (!el) return;
        ccbClearFieldError(el);
        var v = String(el.value || '').trim();
        if (ok ? ok(v) : v) return;
        ccbFieldError(el, typeof text === 'function' ? text(v) : text);
        bad.push(el);
    };
    var pt = section.querySelector('input[name="property_type"]');
    var noType = pt && !document.querySelector('input[name="property_type"]:checked');
    need('first_name', 'Please add your first name.');
    need('last_name', 'Please add your last name.');
    need('email', 'Please add your email.');
    need('phone', function (v) {
        return v ? "Please double-check this number. We'll text your quote to it." : 'Please add your phone number.';
    }, ccbPhoneOk);
    need('street_address', 'Please add your street address.');
    need('city', 'Please add your city.');
    var group = section.querySelector('#ccbServices') || section.querySelector('.checkbox-grid');
    var noSvc = section.querySelector('input[name="services"]') && !document.querySelectorAll('input[name="services"]:checked').length;
    if (group) group.classList.toggle('ccb-bad-group', !!noSvc);
    if (!bad.length && !noType && !noSvc) return true;

    var parts = [];
    if (noType) parts.push('Pick Residential or Commercial.');
    if (bad.length === 1) parts.push('One box above still needs a look.');
    if (bad.length > 1) parts.push(bad.length + ' boxes above still need a look.');
    if (noSvc) parts.push('Pick at least one service.');
    line.textContent = parts.join(' ');

    var touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    var first = bad[0] || (noSvc ? group : line);
    // One problem (or a mouse): put the cursor there. Several on a phone: just show them, because opening the
    // keyboard would cover the other red boxes.
    if (bad.length && (bad.length === 1 || !touch)) {
        bad[0].focus();
    } else if (first && first.scrollIntoView) {
        try { first.scrollIntoView({ block: 'center' }); } catch (e) { /* never block the form */ }
    }
    return false;
}
// Picking a service clears the red outline around the service list.
document.addEventListener('change', function (e) {
    if (!e.target || e.target.name !== 'services') return;
    var g = e.target.closest ? e.target.closest('.ccb-bad-group') : null;
    if (g) { g.classList.remove('ccb-bad-group'); }
});
// After Next/Back, bring the top of the form card back on screen (just under the sticky header,
// if the page has one). Without this, on a phone the new step opened below the visitor and they had
// to scroll up (ticket 1edc2058, 2026-11-22). 2026-11-30 (Clarity): targets the whole card (not just
// the progress bar) and scrolls whenever its top is above the header or in the lower part of the
// screen. Only called from Next/Back, never on page load. Never blocks.
function ccbScrollFormIntoView() {
    try {
        var top = document.getElementById('hero-quote-form') ||
            document.querySelector('#leadForm .form-progress') ||
            document.querySelector('.form-progress') ||
            document.getElementById('leadForm');
        if (!top || !top.getBoundingClientRect) return;
        var header = document.querySelector('.header');
        var headerH = header ? header.getBoundingClientRect().height : 0;
        var gap = 12;
        var rectTop = top.getBoundingClientRect().top;
        // Top already sitting near the top of the screen, under the header: leave the page where it is.
        if (rectTop >= headerH && rectTop <= window.innerHeight * 0.35) return;
        var y = window.pageYOffset + rectTop - headerH - gap;
        if (y < 0) y = 0;
        var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        try {
            window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
        } catch (e2) {
            window.scrollTo(0, y);
        }
    } catch (e) { /* never block the form */ }
}
// Move keyboard/screen-reader focus into the new step without opening the phone keyboard.
// Radios, checkboxes and dropdowns get focus on any device. A text box gets focus only with a
// mouse/trackpad; on a touch screen focusing it would pop the keyboard up over the step, so the
// step container is focused instead (no keyboard, and screen readers still announce the change).
function ccbFocusStep(section) {
    try {
        if (!section) return;
        // First control that is actually on screen (the radio/checkbox inputs themselves are display:none
        // behind their styled labels and cannot take focus).
        var first = null;
        var all = section.querySelectorAll('input:not([type="hidden"]), select, textarea');
        for (var k = 0; k < all.length; k++) {
            if (all[k].getClientRects().length) { first = all[k]; break; }
        }
        var touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
        var type = first ? (first.type || '') : '';
        var textLike = first && !(type === 'radio' || type === 'checkbox' || first.tagName === 'SELECT');
        if (first && !(textLike && touch)) {
            first.focus({ preventScroll: true });
        } else {
            if (!section.hasAttribute('tabindex')) section.setAttribute('tabindex', '-1');
            section.focus({ preventScroll: true });
        }
    } catch (e) { /* never block the form */ }
}
function ccbShowStep(target) {
    var sections = ccbFormSections();
    var steps = document.querySelectorAll('.form-progress-step');
    var connectors = document.querySelectorAll('.form-progress-connector');
    for (var i = 0; i < sections.length; i++) {
        var n = i + 1;
        sections[i].classList.toggle('active', n === target);
        if (steps[i]) {
            steps[i].classList.toggle('active', n === target);
            steps[i].classList.toggle('completed', n < target);
        }
        if (connectors[i]) connectors[i].classList.toggle('active', n < target);
    }
    var card = document.getElementById('hero-quote-form');
    if (card) card.scrollTop = 0;
    // Tell analytics (js/analytics-config.js) which step is showing.
    try { document.dispatchEvent(new CustomEvent('ccb:form-step', { detail: { step: target } })); } catch (e) { /* never block the form */ }
    // The scroll + focus (and the map script, see nextFormStep) run just AFTER the browser has painted
    // the new step, so the tap feels instant (INP). A later Next/Back cancels an earlier pending one.
    window.ccbStepToken = (window.ccbStepToken || 0) + 1;
    var token = window.ccbStepToken;
    var after = function () {
        if (token !== window.ccbStepToken) return;
        ccbScrollFormIntoView();
        ccbFocusStep(sections[target - 1]);
        if (target === 2) ccbLoadMaps();
    };
    if (window.requestAnimationFrame) {
        window.requestAnimationFrame(function () { setTimeout(after, 0); });
    } else {
        setTimeout(after, 0);
    }
}
function ccbLoadMaps() {
    if (window._mapsLoaded || typeof window.initAutocomplete !== 'function') return;
    window._mapsLoaded = true;
    if ((window.google && window.google.maps) || document.querySelector('script[src*="maps.googleapis.com"]')) return;
    var s = document.createElement('script');
    s.src = 'https://maps.googleapis.com/maps/api/js?key=AIzaSyBMgQPLJlz8BrHJ7T6WJuJf54KU2JcwqN8&libraries=places&callback=initAutocomplete&loading=async';
    s.async = true;
    document.head.appendChild(s);
    ccbKeepAddressAutofill();
}
// Google's address box switches the browser's own autofill OFF on the street field. On phones the two don't
// clash (autofill sits on the keyboard), so switch it back on there. Computers keep only Google's list.
function ccbKeepAddressAutofill() {
    try {
        var el = document.getElementById('street_address');
        if (!el || !('MutationObserver' in window)) return;
        if (!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches)) return;
        new MutationObserver(function () {
            if (el.getAttribute('autocomplete') !== 'address-line1') el.setAttribute('autocomplete', 'address-line1');
        }).observe(el, { attributes: true, attributeFilter: ['autocomplete'] });
    } catch (e) { /* never block the form */ }
}
function nextFormStep(target) {
    var sections = ccbFormSections();
    var current = sections[target - 2];
    if (current && !ccbValidateSection(current)) return;
    ccbShowStep(target);
    // (the Google Maps address script is loaded by ccbShowStep, right after the step is painted)
}
function prevFormStep(target) { ccbShowStep(target); }
// Old names, in case any page still calls them.
var nextStep = nextFormStep;
var prevStep = prevFormStep;

// While the form is on screen, phones/short windows show a sticky Back/Next/Submit bar at the bottom
// edge. This flags <body class="ccb-form-in-view"> so style.css can tuck the floating quote button and
// the back-to-top button out of its way. Purely cosmetic; if it fails nothing else changes.
(function () {
    try {
        var f = document.getElementById('leadForm');
        if (!f || !('IntersectionObserver' in window)) return;
        new IntersectionObserver(function (en) {
            document.body.classList.toggle('ccb-form-in-view', en[0].isIntersecting);
        }).observe(f);
    } catch (e) { /* cosmetic only */ }
})();

// ---- window questions, sending, tracking, submit ----
function ccbRadioVal(name) {
    var el = document.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : '';
}

function ccbCountLine(checkboxId, countId, label, unit, suffix) {
    var cb = document.getElementById(checkboxId);
    if (!cb || !cb.checked) return '';
    var countEl = document.getElementById(countId);
    var count = countEl ? (countEl.value || '').trim() : '';
    var unitPart = unit ? (' ' + unit) : '';
    var suffixPart = suffix || '';
    if (count) return label + ': ' + count + unitPart + suffixPart;
    return label + ': yes' + suffixPart;
}

// Screens (Zach 2026-12-30): how many they have, then whether to clean none, all or some. Every part is optional.
// The CRM's window draft reads this line, so change the wording there first (CRM src/lib/quote-drafts/windows-draft.ts).
function ccbWholeNumber(id) {
    var el = document.getElementById(id);
    var raw = el ? (el.value || '').trim() : '';
    var n = raw === '' ? NaN : Math.floor(Number(raw));
    return n >= 0 ? n : null;
}

function ccbScreensLine() {
    var have = ccbWholeNumber('win_screens_have');
    if (have === null) return '';
    if (have === 0) return 'Screens: none';
    var line = 'Screens: ' + have;
    var cleanEl = document.getElementById('win_screens_clean');
    var want = cleanEl ? cleanEl.value : 'no';
    if (want === 'all') return line + ' - clean them';
    if (want !== 'some') return line;
    var some = ccbWholeNumber('win_screens_some');
    if (some === null) return line + ' - clean some';
    if (some === 0) return line;
    return line + (some >= have ? ' - clean them' : ' - clean ' + some);
}

function ccbComposeWindowDetails() {
    var panel = document.getElementById('windowDetailsPanel');
    if (panel && panel.style.display === 'none') return ''; // Windows was unticked: don't send its old answers

    var lines = [];

    var winCountEl = document.getElementById('win_count');
    var windowsCount = winCountEl ? (winCountEl.value || '').trim() : '';
    var inout = ccbRadioVal('win_inout');
    var inoutLabel = { outside: 'outside only', both: 'inside + outside', unsure: 'not sure' }[inout] || '';
    if (windowsCount && inoutLabel) {
        lines.push('Windows: ' + windowsCount + ' (' + inoutLabel + ')');
    } else if (windowsCount) {
        lines.push('Windows: ' + windowsCount);
    } else if (inoutLabel) {
        lines.push('Windows: ' + inoutLabel);
    }

    var screens = ccbScreensLine();
    if (screens) lines.push(screens);

    var stormEl = document.getElementById('win_storm');
    var storm = stormEl ? (stormEl.value || '').trim() : '';
    if (storm) lines.push('Storm panes: ' + storm);

    var slidingEl = document.getElementById('win_sliding');
    var sliding = slidingEl ? (slidingEl.value || '').trim() : '';
    if (sliding) lines.push('Sliding doors: ' + sliding);

    var skylightsEl = document.getElementById('win_skylights');
    var skylights = skylightsEl ? (skylightsEl.value || '').trim() : '';
    if (skylights) lines.push('Skylights: ' + skylights);

    var deepTrack = ccbCountLine('win_deep_track', 'win_deep_track_count', 'Deep track & sill detail', 'windows');
    if (deepTrack) lines.push(deepTrack);

    var hardWater = ccbCountLine('win_hard_water', 'win_hard_water_count', 'Hard water spots', 'windows');
    if (hardWater) lines.push(hardWater);

    var overspray = ccbCountLine('win_overspray', 'win_overspray_count', 'Paint / overspray', 'windows');
    if (overspray) lines.push(overspray);

    var hardReach = ccbCountLine('win_hard_reach', 'win_hard_reach_count', 'Hard to reach', 'windows');
    if (hardReach) lines.push(hardReach);

    return lines.length ? ('WINDOW CLEANING DETAILS\n' + lines.join('\n')) : '';
}

function ccbCapMessage(str) {
    if (str.length <= 2000) return str;
    var truncated = str.slice(0, 2000);
    var lastSpace = truncated.lastIndexOf(' ');
    if (lastSpace > 0) truncated = truncated.slice(0, lastSpace);
    return truncated;
}

function ccbComposeAdditionalInfo(typedValue) {
    var detailBlock = ccbComposeWindowDetails();
    var typed = (typedValue || '').trim();
    var combined = detailBlock
        ? (typed ? detailBlock + '\n\n' + typed : detailBlock)
        : typed;
    return ccbCapMessage(combined);
}

(function () {
    var windowCheckbox = document.querySelector('input[name="services"][value="Windows"]');
    var panel = document.getElementById('windowDetailsPanel');
    function ccbSyncWindowPanel() {
        if (windowCheckbox && panel) {
            panel.style.display = windowCheckbox.checked ? 'block' : 'none';
        }
    }
    if (windowCheckbox) { windowCheckbox.addEventListener('change', ccbSyncWindowPanel); }
    ccbSyncWindowPanel();
})();

(function () {
    function wireCount(checkboxId, wrapId) {
        var cb = document.getElementById(checkboxId);
        var wrap = document.getElementById(wrapId);
        if (!cb || !wrap) return;
        function sync() { wrap.classList.toggle('show', cb.checked); }
        cb.addEventListener('change', sync);
        sync();
    }
    wireCount('win_deep_track', 'win_deep_track_wrap');
    wireCount('win_hard_water', 'win_hard_water_wrap');
    wireCount('win_overspray', 'win_overspray_wrap');
    wireCount('win_hard_reach', 'win_hard_reach_wrap');
})();

// Show each screens question only when it applies. A hidden one is emptied, so an old answer is never sent.
(function () {
    var have = document.getElementById('win_screens_have');
    var clean = document.getElementById('win_screens_clean');
    var some = document.getElementById('win_screens_some');
    var cleanWrap = document.getElementById('win_screens_clean_wrap');
    var someWrap = document.getElementById('win_screens_some_wrap');
    var note = document.getElementById('win_screens_note');
    if (!have || !clean || !some || !cleanWrap || !someWrap || !note) return;
    function sync() {
        var count = ccbWholeNumber('win_screens_have');
        var hasScreens = count > 0;
        // Wait until they leave the box before emptying: retyping 12 as 15 passes through blank.
        if (!hasScreens && document.activeElement !== have) clean.value = 'no';
        var wantsSome = hasScreens && clean.value === 'some';
        if (clean.value !== 'some') some.value = '';
        cleanWrap.style.display = hasScreens ? '' : 'none';
        someWrap.style.display = wantsSome ? '' : 'none';
        var tooMany = wantsSome && ccbWholeNumber('win_screens_some') > count;
        note.textContent = tooMany ? 'You have ' + count + ', so we\'ll put down all of them.' : '';
    }
    have.addEventListener('input', sync);
    have.addEventListener('blur', sync);
    clean.addEventListener('change', sync);
    some.addEventListener('input', sync);
    sync();
})();

function ccbNewEventId() {
    // Shared between the browser pixel and the server-side Conversions API so
    // OpenAI dedupes the two into one conversion instead of counting both.
    try {
        if (window.crypto && window.crypto.randomUUID) { return window.crypto.randomUUID(); }
    } catch (e) {}
    return 'lead_' + Date.now() + '_' + Math.random().toString(36).slice(2);
}

function ccbFireTracking(phone, email, openaiEventId) {
    // Meta Lead. Isolated: a tracking failure must NEVER block lead capture.
    try {
        var raw = ((email || '').trim().toLowerCase()) || ((phone || '').replace(/\D/g, '')) || '';
        function fireLead(eid) {
            if (typeof fbq === 'function') {
                fbq('track', 'Lead', { value: 150.00, currency: 'USD' }, eid ? { eventID: eid } : {});
            } else {
                console.warn('[CCB] Meta pixel (fbq) unavailable - Lead event NOT sent. Likely blocked by an ad blocker or tracking protection.');
            }
        }
        if (raw && window.crypto && window.crypto.subtle) {
            window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw)).then(function(buf) {
                var hex = Array.prototype.map.call(new Uint8Array(buf), function(b) { return ('0' + b.toString(16)).slice(-2); }).join('');
                fireLead(hex);
            }).catch(function() { fireLead(''); });
        } else { fireLead(''); }
    } catch (err) { console.error('[CCB] Meta Lead tracking failed:', err); }

    // Google Ads conversion. Also isolated.
    try {
        if (typeof gtag === 'function') {
            gtag('event', 'conversion', Object.assign({ 'send_to': 'AW-17822819353/JIJRCJvpxuwbEJnIyrJC', 'value': 150.0, 'currency': 'USD' }, openaiEventId ? { transaction_id: openaiEventId } : {}));
        } else {
            console.warn('[CCB] gtag unavailable - Google Ads conversion NOT sent.');
        }
    } catch (err) { console.error('[CCB] Google Ads conversion failed:', err); }

    // OpenAI Ads lead_created. Also isolated.
    try {
        if (typeof window.oaiq === 'function') {
            window.oaiq('measure', 'lead_created', { type: 'customer_action' }, openaiEventId ? { event_id: openaiEventId } : {});
        } else {
            console.warn('[CCB] oaiq unavailable - OpenAI lead_created NOT sent.');
        }
    } catch (err) { console.error('[CCB] OpenAI lead_created failed:', err); }
}

function ccbSendLead(data, form, btn, originalBtnLabel) {
    ccbClearSubmitError(); // a retry starts clean
    fetch('https://pressure-wash-crm.vercel.app/api/leads/web', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    }).then(function(res) {
        if (!res.ok) { throw new Error('Request failed with status ' + res.status); }
        return res.json();
    }).then(function(d) {
        if (d && d.success === false) { throw new Error(d.error || 'Submission failed'); }
        ccbShowSuccess(form, btn);
        ccbFireTracking(data.phone, data.email, data.openai_event_id);
    }).catch(function(err) {
        console.error('[CCB] Lead submit failed:', err);
        ccbShowError(form, btn, originalBtnLabel);
    });
}

// "Sent" and "didn't send" messages go inside the open step, right above its buttons. They used to be added after the
// whole form, which on a phone is below the sticky button bar: a failed send looked like nothing happened (2026-12-19).
function ccbPlaceMessage(form, el) {
    var step = form.querySelector('.form-section.active') || form;
    var nav = step.querySelector('.form-nav-buttons');
    if (nav) { nav.parentNode.insertBefore(el, nav); } else { step.appendChild(el); }
    try {
        var header = document.querySelector('.header, .q-header');
        var top = header ? header.getBoundingClientRect().bottom : 0;
        var r = el.getBoundingClientRect();
        // 120px = room for the sticky buttons. Already on screen: leave the page where it is.
        if (r.top >= top && r.bottom <= window.innerHeight - 120) return;
        el.scrollIntoView({ block: 'center' });
    } catch (e) { /* never block the form */ }
}
function ccbClearSubmitError() {
    var old = document.getElementById('leadFormSubmitError');
    if (old) { old.parentNode.removeChild(old); }
}

function ccbShowSuccess(form, btn) {
    ccbClearSubmitError();
    btn.textContent = 'Request Sent!';
    btn.disabled = true;
    var successMsg = document.createElement('p');
    successMsg.setAttribute('role', 'status');
    successMsg.style.cssText = 'margin:12px 0;padding:12px;border-radius:10px;background:#e8f7ee;font-size:1.1rem;color:#166534;font-weight:600;text-align:center;';
    successMsg.textContent = 'Thanks! We\u2019ll be in touch within 12 hours.';
    ccbPlaceMessage(form, successMsg);

    // 10-second fallback notice
    setTimeout(function() {
        var fallback = document.createElement('p');
        fallback.style.cssText = 'margin-top:8px;font-size:0.95rem;color:#555;text-align:center;';
        fallback.innerHTML = 'If you don\u2019t hear from us within 12 hours, call <a href="tel:252-359-0002" style="color:#3F647F;font-weight:700;">252-359-0002</a>.';
        successMsg.insertAdjacentElement('afterend', fallback);
    }, 10000);
}

function ccbShowError(form, btn, originalBtnLabel) {
    btn.disabled = false;
    btn.textContent = originalBtnLabel || 'Submit Request';
    ccbClearSubmitError();
    var errorMsg = document.createElement('p');
    errorMsg.id = 'leadFormSubmitError';
    errorMsg.setAttribute('role', 'alert');
    errorMsg.style.cssText = 'margin:12px 0;padding:12px;border-radius:10px;background:#fdecec;font-size:1rem;color:#b91c1c;font-weight:600;text-align:center;';
    errorMsg.innerHTML = 'Something went wrong sending your request \u2014 please try again, or call <a href="tel:252-359-0002" style="color:#b91c1c;text-decoration:underline;">252-359-0002</a>.';
    ccbPlaceMessage(form, errorMsg);
}

function ccbGetAttribution() {
    // js/attribution.js re-reads the address and returns the newest ad click. The line below it is the
    // fallback for a page where that file did not load.
    try { if (window.ccbAttribution) { var _t = window.ccbAttribution.forForm(); if (_t && _t.landing_page) return _t; } } catch (_e0) {}
    try { return (function(){try{var _a=JSON.parse(localStorage.getItem('ccb_attribution'))||{};if(!_a.captured_at||(Date.now()-_a.captured_at)>7776000000){return {};}return _a;}catch(_e){return {};}})() || {}; } catch(e) { return {}; }
}

function submitForm(e) {
    e.preventDefault();
    var form = document.getElementById('leadForm');

    // Enter / Go on the keyboard in step 1 or 2 submits the whole form. Treat it as a tap on Next.
    var steps = ccbFormSections();
    for (var i = 0; i < steps.length - 1; i++) {
        if (steps[i].classList.contains('active')) { nextFormStep(i + 2); return; }
    }

    // Honeypot: a real visitor never fills this in. Silently drop bot submissions.
    var hp = form.querySelector('#company_website');
    if (hp && hp.value) { return; }

    // Phone validation
    var phoneVal = form.querySelector('#phone').value.replace(/\D/g, '');
    if (!ccbPhoneOk(phoneVal)) {
        alert("Please double-check your phone number. We'll text your quote to it.");
        form.querySelector('#phone').focus();
        return;
    }

    // Service checkbox validation
    var checkedServices = form.querySelectorAll('input[name="services"]:checked');
    if (checkedServices.length === 0) {
        alert('Please select at least one service.');
        return;
    }

    var btn = document.getElementById('submitBtn');
    var originalBtnLabel = btn.textContent;
    btn.textContent = 'Sending...';
    btn.disabled = true;

    var services = [];
    checkedServices.forEach(function(cb) { services.push(cb.value); });

    var propertyType = form.querySelector('input[name="property_type"]:checked');
    var smsConsentEl = form.querySelector('#sms_consent');

    var ccbAttr = ccbGetAttribution();
    // No ad click on record: send the first page of the visit instead (saved by js/analytics-config.js).
    if (!ccbAttr.landing_page) {
        var ccbFirst = {};
        try { ccbFirst = JSON.parse(localStorage.getItem('ccb_first_page') || '{}') || {}; } catch (e5) {}
        ccbAttr.landing_page = ccbFirst.landing_page || window.location.href.split('#')[0];
        if (!ccbAttr.referrer) { ccbAttr.referrer = ccbFirst.referrer || ''; }
    }
    var data = {
        property_type: propertyType ? propertyType.value : '',
        first_name: form.querySelector('#first_name').value,
        last_name: form.querySelector('#last_name').value,
        email: form.querySelector('#email').value,
        phone: form.querySelector('#phone').value,
        street_address: form.querySelector('#street_address').value,
        city: form.querySelector('#city').value,
        state: form.querySelector('#state').value,
        services: services.join(', '),
        referral_source: form.querySelector('#referral_source').value,
        additional_info: ccbComposeAdditionalInfo(form.querySelector('#additional_info').value),
        sms_consent: smsConsentEl ? smsConsentEl.checked : false,
        consent_evidence: { form_url: window.location.href, user_agent: navigator.userAgent, submitted_at: new Date().toISOString() },
        form_source: form.getAttribute('data-form-source') || 'full_form',
        attribution: ccbAttr,
        oppref: ccbAttr.oppref || '',
        openai_event_id: ccbNewEventId(),
        company_website: hp ? hp.value : ''
    };

    // Meta cookies for CAPI matching (never blocks the submit)
    try {
      var ccbCk = function (nm) { var m = document.cookie.match(new RegExp('(?:^|;\\s*)' + nm + '=([^;]+)')); return m ? decodeURIComponent(m[1]) : ''; };
      var ccbFbc = ccbCk('_fbc'), ccbFbp = ccbCk('_fbp');
      if (!ccbFbc) {
        var ccbSt = {}; try { ccbSt = JSON.parse(localStorage.getItem('ccb_attribution') || '{}') || {}; } catch (e3) {}
        var ccbFbclid = new URLSearchParams(window.location.search).get('fbclid') || ccbAttr.fbclid || ccbSt.fbclid || '';
        if (ccbFbclid) ccbFbc = 'fb.1.' + (ccbSt.captured_at || Date.now()) + '.' + ccbFbclid;
      }
      if (ccbFbc) data.fbc = ccbFbc;
      if (ccbFbp) data.fbp = ccbFbp;
    } catch (e4) {}

    // Send the lead. Success message + tracking only fire once the CRM
    // confirms it actually received the lead (see ccbSendLead).
    ccbSendLead(data, form, btn, originalBtnLabel);
}

// ---- "How do we count windows?" link under the window count box (Zach 2026-11-03) ----
// The code lives in js/window-guide.js (shared with lp/window-cleaning, which has its own
// form script). Loaded only on pages that have the window count box.
(function () {
    try {
        if (!document.getElementById('win_count')) return;
        var s = document.createElement('script');
        s.src = '/js/window-guide.js';
        s.defer = true;
        document.body.appendChild(s);
    } catch (e) {}
})();
