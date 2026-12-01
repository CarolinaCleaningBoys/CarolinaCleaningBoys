/*
 * "How do we count windows?" (Zach 2026-11-03). Loaded by js/quote-form.js (the 29 form
 * pages, only when the page has the window count box) and directly by
 * lp/window-cleaning/index.html (which has its own form script).
 *
 * Most clients don't know how we count windows (a double casement is 2, a triple picture
 * unit is 3), and the quote is built on that count. Two parts under the window count box:
 *   1. A short hint line that is always visible (so most people don't need the picture).
 *   2. A 44px-tall "How do we count windows?" button that opens a panel with the picture.
 *      Tapping ANYWHERE on the open panel closes it (there is also a "Got it" button, and
 *      Escape works). 2026-11-30: this replaced a nested <details> where only the small
 *      summary line toggled it, and Microsoft Clarity recorded a visitor dead-clicking the
 *      open picture about 10 times in 20 seconds.
 * The picture only downloads the first time the panel is opened. The CRM also texts this
 * same picture to every window lead, so the website is a bonus, not the only place they
 * see it. Self-contained styles (inline) so it works on any page.
 */
function ccbAddWindowGuide(countInput, imgSrc) {
    if (!countInput || !countInput.parentNode || document.getElementById('ccbWindowGuide')) return;
    var box = document.createElement('div');
    box.id = 'ccbWindowGuide';
    box.style.margin = '6px 0 0';

    var hint = document.createElement('p');
    hint.textContent = 'Most windows count as 1. A double casement counts as 2, and a triple picture unit counts as 3.';
    hint.style.margin = '0';
    hint.style.fontSize = '0.85em';
    hint.style.lineHeight = '1.4';
    box.appendChild(hint);

    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.textContent = 'How do we count windows?';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', 'ccbWindowGuidePanel');
    toggle.style.display = 'inline-flex';
    toggle.style.alignItems = 'center';
    toggle.style.minHeight = '44px';
    toggle.style.padding = '0 2px';
    toggle.style.margin = '0';
    toggle.style.border = '0';
    toggle.style.background = 'none';
    toggle.style.font = 'inherit';
    toggle.style.fontSize = '0.9em';
    toggle.style.textDecoration = 'underline';
    toggle.style.color = 'inherit';
    toggle.style.cursor = 'pointer';
    box.appendChild(toggle);

    var panel = document.createElement('div');
    panel.id = 'ccbWindowGuidePanel';
    panel.hidden = true;
    panel.style.cursor = 'pointer';
    var img = document.createElement('img');
    img.alt = 'How we count windows: double hung, single hung and casement windows count as 1; a double casement counts as 2; a triple picture unit counts as 3; picture windows, patio doors, round and shaped windows and each screen count as 1. French windows, patio doors and oversized windows have additional charges.';
    img.width = 746;
    img.height = 594;
    img.style.display = 'block';
    img.style.width = '100%';
    img.style.maxWidth = '480px';
    img.style.height = 'auto';
    img.style.borderRadius = '6px';
    panel.appendChild(img);
    var gotIt = document.createElement('button');
    gotIt.type = 'button';
    gotIt.textContent = 'Got it';
    gotIt.style.display = 'block';
    gotIt.style.width = '100%';
    gotIt.style.maxWidth = '480px';
    gotIt.style.minHeight = '44px';
    gotIt.style.marginTop = '8px';
    gotIt.style.border = '2px solid currentColor';
    gotIt.style.borderRadius = '50px';
    gotIt.style.background = 'none';
    gotIt.style.font = 'inherit';
    gotIt.style.fontWeight = '700';
    gotIt.style.color = 'inherit';
    gotIt.style.cursor = 'pointer';
    panel.appendChild(gotIt);
    box.appendChild(panel);

    function open() {
        if (!img.getAttribute('src')) img.setAttribute('src', imgSrc);
        panel.hidden = false;
        toggle.setAttribute('aria-expanded', 'true');
    }
    function close() {
        panel.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
    }
    toggle.addEventListener('click', function () { if (panel.hidden) { open(); } else { close(); } });
    // Tapping anywhere on the open panel (picture, blank space, or the Got it button) closes it.
    panel.addEventListener('click', function () { close(); toggle.focus(); });
    box.addEventListener('keydown', function (e) {
        if ((e.key === 'Escape' || e.key === 'Esc') && !panel.hidden) { close(); toggle.focus(); }
    });
    countInput.parentNode.insertBefore(box, countInput.nextSibling);
}
(function () {
    try {
        // window.CCB_WINDOW_GUIDE_SRC lets a local preview point at the file; the live site uses the root path.
        ccbAddWindowGuide(document.getElementById('win_count'), window.CCB_WINDOW_GUIDE_SRC || '/images/how-to-count-windows.webp');
    } catch (e) {}
})();
