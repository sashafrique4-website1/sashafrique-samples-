/* Sash Afrique — anonymous visitor stats for samples.sashafrique.com.
   Sends small events to the orders backend: which page was opened, how far someone got in an order,
   how long they stayed, WhatsApp taps and payment submissions. No names, phone numbers or emails.
   A random id per browser lets us count people instead of page loads. */
(function () {
  var API = 'https://script.google.com/macros/s/AKfycbwf_Ft1mT9Ozfp2WODcYMuYhxblZpTmOHmyixR5fOFpDgpyrbkwkdpsL4bY4tAcVODOnQ/exec';
  var path = location.pathname;
  var page = /\/r\/?$|\/r\/index\.html$/.test(path) ? 'receipt'
    : /\/(t|d|p)\/(index\.html)?$/.test(path) ? 'other'          // tracking, delivery and production pages are not the gallery
    : /pattern\.html$/.test(path) ? 'pattern'
    : /group\.html$/.test(path) ? 'group'
    : /order\.html$/.test(path) ? 'order'
    : /(\/|index\.html)$/.test(path) ? 'gallery' : 'other';
  var params = new URLSearchParams(location.search);
  var pattern = (page === 'pattern' || page === 'order' || page === 'group') ? (params.get('id') || '') : '';

  function rid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
  function store(kind, key, make) {
    try { var s = window[kind]; var v = s.getItem(key); if (!v) { v = make(); s.setItem(key, v); } return v; } catch (e) { return make(); }
  }
  var vid = store('localStorage', 'sa_vid', rid);
  var sid = store('sessionStorage', 'sa_sid', rid);

  function sourceNow() {
    var u = (params.get('utm_source') || params.get('src') || '').toLowerCase();
    var r = ''; try { r = document.referrer ? new URL(document.referrer).hostname.toLowerCase() : ''; } catch (e) {}
    var t = u || r;
    if (!t) return 'direct';
    if (/samples\.sashafrique\.com$/.test(r) && !u) return '';            // moving around this site: keep the session's source
    if (/instagram|^ig$/.test(t)) return 'instagram';
    if (/facebook|^fb$|fb\.me/.test(t)) return 'facebook';
    if (/tiktok/.test(t)) return 'tiktok';
    if (/whatsapp|wa\.me|^wa$/.test(t)) return 'whatsapp';
    if (/google/.test(t)) return 'google';
    if (/linkedin|lnkd\.in/.test(t)) return 'linkedin';
    if (/youtube|youtu\.be/.test(t)) return 'youtube';
    if (/^t\.co$|twitter|^x\.com$|^x$/.test(t)) return 'x';
    if (/sashafrique/.test(t)) return 'sashafrique';
    return 'other';
  }
  var src = (function () {
    var now = sourceNow();
    try {
      var had = sessionStorage.getItem('sa_src');
      // A page opened with no link information later in the same visit keeps the visit's first source.
      if (now && !(now === 'direct' && had)) { sessionStorage.setItem('sa_src', now); return now; }
      return had || 'direct';
    } catch (e) { return now || 'direct'; }
  })();
  var w = Math.min(screen.width || 0, window.innerWidth || 9999);
  var dev = w < 700 ? 'mobile' : w < 1100 ? 'tablet' : 'desktop';

  var queue = [];
  function push(ev, extra) {
    var e = { ts: Date.now(), vid: vid, sid: sid, page: page, ev: ev, pattern: pattern, src: src, dev: dev };
    for (var k in (extra || {})) e[k] = extra[k];
    queue.push(e);
    if (queue.length >= 30) flush(false);
  }
  function flush(leaving) {
    if (!queue.length) return;
    var body = JSON.stringify({ action: 'track', events: queue.splice(0, 40) });
    try {
      if (leaving && navigator.sendBeacon) { navigator.sendBeacon(API, new Blob([body], { type: 'text/plain;charset=utf-8' })); return; }
      fetch(API, { method: 'POST', body: body, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, keepalive: true, mode: 'no-cors' }).catch(function () {});
    } catch (e) {}
  }

  // Time spent: counted only while the page is on screen, and per order step.
  var seg = { start: Date.now(), step: '', flow: '' };
  function closeSeg() {
    if (seg.start) { var ms = Date.now() - seg.start; if (ms > 1500) push('time', { val: ms, step: seg.step, flow: seg.flow }); }
    seg.start = 0;
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { closeSeg(); flush(true); }
    else seg.start = Date.now();
  });
  window.addEventListener('pagehide', function () { closeSeg(); flush(true); });
  setInterval(function () { flush(false); }, 10000);

  // WhatsApp taps anywhere on the page
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href*="wa.me"]');
    if (a) { push('wa'); flush(true); }
  }, true);

  window.saTrack = {
    step: function (flow, step, pat) {
      if (pat) pattern = pat;
      if (seg.step === step && seg.flow === flow) return;
      closeSeg(); seg = { start: Date.now(), step: step, flow: flow };
      push('step', { step: step, flow: flow });
    },
    event: function (ev, extra) { if (extra && extra.pattern) pattern = extra.pattern; push(ev, extra); flush(false); }
  };
  push('view');
})();
