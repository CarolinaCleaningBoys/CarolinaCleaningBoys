/*
 * Phone-only bar pinned to the bottom of the screen: Call / Text / Free Quote.
 * One file, loaded with defer by every normal page (NOT the lp/ ad pages, which have their own bar,
 * and not what-to-expect.html, which has its own "Text us" button). Styles: end of style.css.
 * It slides away while the quote form is on screen (body.ccb-form-in-view, set by quote-form.js)
 * so it never covers the form's Next/Submit buttons.
 */
(function () {
    'use strict';
    if (document.querySelector('.ccb-mobile-bar')) return;
    var quote = document.getElementById('estimate-form') ? '#estimate-form'
        : document.getElementById('hero-quote-form') ? '#hero-quote-form' : '/#estimate-form';
    var bar = document.createElement('nav');
    bar.className = 'ccb-mobile-bar';
    bar.setAttribute('aria-label', 'Contact us');
    bar.innerHTML = '<a href="tel:252-359-0002">Call</a><a href="sms:252-359-0002">Text</a>' +
        '<a class="is-quote" href="' + quote + '">Free Quote</a>';
    document.body.appendChild(bar);
    document.body.classList.add('ccb-has-bar');
})();
