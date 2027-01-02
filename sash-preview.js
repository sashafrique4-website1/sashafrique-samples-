/* Sash Afrique sash preview, shared by the order page's Finance tools (finance.sashafrique.com).
   SashPreview.render(order, base) -> Promise of an SVG string drawing the sash in the order's pattern.
   order uses the Sheet's field names: pattern_id, mode, name_on_sash, course, institution, institution2,
   logo_choice, logo_both_sides, extra_type, extra_text. */
(function(){
  const BASE = 'https://samples.sashafrique.com/';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const slug = n => String(n).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  let pats = null, uid = 0;
  function patterns(){ return pats || (pats = fetch(BASE + 'patterns.json').then(r => r.json()).then(d => d.patterns || []).catch(() => [])); }
  function injectStyle(){
    if (document.getElementById('sash-preview-css')) return;
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Bebas+Neue&display=swap'; document.head.appendChild(l);
    const s = document.createElement('style'); s.id = 'sash-preview-css';
    s.textContent = `.sash-svg{width:100%;height:auto;display:block}
.sv-box{width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;text-align:center;overflow:hidden;font-family:'Bebas Neue',Inter,sans-serif;font-weight:400}
.sv-name{font-size:14px;line-height:1.5;letter-spacing:.06em;text-transform:uppercase;overflow-wrap:anywhere}
.sv-small{font-size:11px;line-height:1.55;text-transform:uppercase;letter-spacing:.07em;overflow-wrap:anywhere}
.sv-words{font-size:10.5px;line-height:1.6;letter-spacing:.05em;text-transform:uppercase;overflow-wrap:anywhere}
.sv-logo{width:38px;height:38px;border-radius:50%;background:#fff;color:#333;font:700 7px Inter,sans-serif;display:flex;align-items:center;justify-content:center}
.sv-adinkra{display:flex;flex-direction:column;align-items:center;gap:6px;font-size:10px;letter-spacing:.06em;line-height:1.4}
.sv-adinkra img{width:36px;height:36px;object-fit:contain;filter:invert(1)}
.gold-ink .sv-adinkra img{filter:invert(72%) sepia(91%) saturate(1200%) hue-rotate(2deg) brightness(102%)}`;
    document.head.appendChild(s);
  }
  /* From here to hasWhiteStripes: the same code as order.html, so Finance sees the sash the achiever saw. */
const stripeCache = {};
// Patterns whose thin stripes the photo reader can't pick out cleanly: their stripes, drawn by hand.
const Y = '#F2D27A', B = '#1F2FA8', K = '#0d0d0d', Wh = '#f4f4f4';
const STRIPE_OVERRIDE = {
  'jomo-kenyatta': { body:K, ratio:.62, bands:[Y,B,Y,B,Y,B,Y].map(c => ({ c, h:1/7 })) },
  'icag': { body:K, ratio:.55, bands:[['#D8232A',.28],[K,.14],[Wh,.16],[K,.14],['#D8232A',.28]].map(([c,h]) => ({ c, h })) },
  'citg': { body:K, ratio:.55, bands:[['#1F5FD8',.28],[K,.14],[Wh,.16],[K,.14],['#1F5FD8',.28]].map(([c,h]) => ({ c, h })) }
};
function readStripes(src, P){
  if (STRIPE_OVERRIDE[P.id]) return Promise.resolve(STRIPE_OVERRIDE[P.id]);
  if (stripeCache[src]) return Promise.resolve(stripeCache[src]);
  return new Promise(resolve => {
    const fallback = { body:'#0d0d0d', bands:[['#FAB202',.3],['#0d0d0d',.2],['#ffffff',.2],['#0d0d0d',.2],['#FAB202',.3]].map(([c,h])=>({c,h})), ratio:.45 };
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => {
      try {
        const W = Math.min(480, im.naturalWidth), H = Math.round(im.naturalHeight * W / im.naturalWidth);
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        const cx = cv.getContext('2d', { willReadFrequently:true }); cx.drawImage(im, 0, 0, W, H);
        const d = cx.getImageData(0, 0, W, H).data;
        const px = (x, y) => { const i = (y * W + x) * 4; return [d[i], d[i+1], d[i+2]]; };
        const isStripe = ([r,g,b]) => { const mx = Math.max(r,g,b), mn = Math.min(r,g,b); return (mx - mn > 55 && mx > 70) || mx > 175; };
        const y0 = Math.round(H * .06), y1 = Math.round(H * .96);
        const cols = []; for (let x = 0; x < W / 2; x++){ let n = 0; for (let y = y0; y < y1; y++) if (isStripe(px(x,y))) n++; cols.push(n); }
        const peak = Math.max(...cols); if (peak < 5) return resolve(fallback);
        let best = null, run = null;
        cols.forEach((n, x) => { if (n >= peak * .35){ run = run || { a:x, sum:0 }; run.b = x; run.sum += n; } else if (run){ if (!best || run.sum > best.sum) best = run; run = null; } });
        if (run && (!best || run.sum > best.sum)) best = run;
        const w = best.b - best.a + 1; if (w < 6) return resolve(fallback);
        const ia = best.a + Math.round(w * .2), ib = best.b - Math.round(w * .2);
        // The colour of one row of the stripe band. Shiny highlights and dark folds are left out, so the colour stays true and rich.
        const sat = c => { const mx = Math.max(...c), mn = Math.min(...c); return mx ? (mx - mn) / mx : 0; };
        const rowColour = hits => {
          const sats = hits.map(sat).sort((p, q) => p - q), ms = sats[sats.length >> 1];
          if (ms > .22){
            const keep = hits.filter(h => sat(h) >= ms);
            const avg = [0,1,2].map(k => keep.reduce((a, h) => a + h[k], 0) / keep.length);
            return { c: avg, chroma: true };
          }
          const br = hits.map(h => Math.max(...h)).sort((p, q) => p - q)[hits.length >> 1];
          return { c: [br, br, br], chroma: false };
        };
        const rowInfo = [];
        for (let y = y0; y < y1; y++){
          const hits = []; for (let x = ia; x <= ib; x++){ const c = px(x,y); if (isStripe(c)) hits.push(c); }
          rowInfo.push(hits.length / (ib - ia + 1) > .5 ? rowColour(hits) : null);
        }
        if (!rowInfo.some(Boolean)) return resolve(fallback);
        // Find every stripe band down the sash. Use one in the middle of the photo: there the sash hangs straight,
        // so each thread row is level and thin stripes stay sharp (the band at the neck is often on a slant).
        const gapMax = Math.max(3, Math.round(w * .35));
        const bandsFound = []; let cur = null, gap = 0;
        rowInfo.forEach((r, i) => {
          if (r){ if (!cur) cur = { a:i, b:i, n:0 }; cur.b = i; cur.n++; gap = 0; }
          else if (cur && ++gap > gapMax){ bandsFound.push(cur); cur = null; gap = 0; }
        });
        if (cur) bandsFound.push(cur);
        const yOf = i => (i + y0) / H;
        const mid = bandsFound.filter(b => yOf(b.a) > .3 && yOf(b.b) < .85 && b.n >= 4).sort((p, q) => q.n - p.n)[0];
        const pick = mid || bandsFound.sort((p, q) => q.n - p.n)[0];
        const first = pick.a, end = pick.b;
        // Group similar rows into a few colours, so blended edges don't create pale in-between stripes.
        const dist = (p, q) => Math.hypot(p[0]-q[0], p[1]-q[1], p[2]-q[2]);
        const groups = [];
        for (let i = first; i <= end; i++){
          const r = rowInfo[i]; if (!r) continue;
          let g = groups.find(g => g.chroma === r.chroma && dist(g.c, r.c) < 70);
          if (!g){ g = { c: r.c.slice(), n: 0, sum: [0,0,0], chroma: r.chroma }; groups.push(g); }
          g.n++; [0,1,2].forEach(k => g.sum[k] += r.c[k]); g.c = g.sum.map(v => v / g.n); r.g = g;
        }
        // Make each colour look like the woven thread: rich colours, clean whites.
        const finish = g => {
          if (!g.chroma){ const v = g.c[0]; return v > 205 ? '#f4f4f4' : v > 120 ? '#bdbdbd' : '#0d0d0d'; }
          let [r, gg, b] = g.c.map(v => v / 255);
          const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), l = (mx + mn) / 2, dd = mx - mn;
          let h = 0, s2 = dd ? dd / (1 - Math.abs(2 * l - 1)) : 0;
          if (dd){ h = mx === r ? ((gg - b) / dd) % 6 : mx === gg ? (b - r) / dd + 2 : (r - gg) / dd + 4; h *= 60; if (h < 0) h += 360; }
          const isYellow = h >= 38 && h <= 70;
          s2 = Math.min(1, Math.max(s2 * 1.25, .55));
          const L = Math.min(Math.max(l, .3), isYellow ? .62 : .55);
          const C = (1 - Math.abs(2 * L - 1)) * s2, X = C * (1 - Math.abs((h / 60) % 2 - 1)), m = L - C / 2;
          const [r1, g1, b1] = h < 60 ? [C,X,0] : h < 120 ? [X,C,0] : h < 180 ? [0,C,X] : h < 240 ? [0,X,C] : h < 300 ? [X,0,C] : [C,0,X];
          return '#' + [r1, g1, b1].map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
        };
        groups.forEach(g => g.hex = finish(g));
        const segs = [];
        for (let i = first; i <= end; i++){
          const c = rowInfo[i] ? rowInfo[i].g.hex : 'body';
          if (segs.length && segs[segs.length-1].c === c) segs[segs.length-1].n++; else segs.push({ c, n:1 });
        }
        const total = end - first + 1;
        const out = { body:'#0d0d0d', bands: segs.filter(s => s.n / total > .008).map(s => ({ c: s.c === 'body' ? '#0d0d0d' : s.c, h: s.n / total })), ratio: Math.min(1.4, Math.max(.25, total / w)) };
        // Premium weaves have shapes (zigzags, arrows) that stripes can't show, so cut the real woven band out of the photo instead.
        if (P.tier === 'premium' || /^premium-/.test(P.id)){
          try {
            const sc = im.naturalWidth / W, pad = Math.max(1, Math.round(w * .06));
            const sx = (best.a + pad) * sc, sw = (w - 2 * pad) * sc, sy = (first + y0) * sc, sh = (total) * sc;
            const oc = document.createElement('canvas'); oc.width = 240; oc.height = Math.round(240 * sh / sw);
            const ox = oc.getContext('2d'); ox.imageSmoothingQuality = 'high';
            ox.filter = 'brightness(1.12) saturate(1.2) contrast(1.05)';
            ox.drawImage(im, sx, sy, sw, sh, 0, 0, oc.width, oc.height);
            out.img = oc.toDataURL('image/jpeg', .9); out.ratio = sh / sw;
          } catch(e){}
        }
        stripeCache[src] = out; resolve(out);
      } catch(e){ resolve(fallback); }
    };
    im.onerror = () => resolve(fallback);
    im.src = src;
  });
}

// Text colour on the preview is worked out from the pattern photo. To fix a pattern by hand, add it here:
// 'pattern-id': 'white' or 'gold'.
const INK_OVERRIDE = { 'unimac-kente': 'gold', 'jomo-kenyatta': 'gold', 'premium-malcolm-x': 'gold', 'azumah-nelson': 'gold' };
function hasWhiteStripes(st, P){
  if (INK_OVERRIDE[P.id]) return INK_OVERRIDE[P.id] === 'white';
  return (st.bands || []).some(b => {
    const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(b.c || ''); if (!m) return false;
    const [r, g, bl] = [m[1], m[2], m[3]].map(x => parseInt(x, 16));
    return Math.min(r, g, bl) >= 185 && Math.max(r, g, bl) - Math.min(r, g, bl) <= 45 && b.h >= .04;
  });
}
  function svg(st, o, p){
    const id = 'shade' + (++uid);
    const SW = 66, LX = 62, RX = 172, TOP = 70, BOT = 500;
    const bandH = Math.round(SW * st.ratio);
    const band = (x, y) => { if (st.img) return `<image href="${st.img}" x="${x}" y="${y}" width="${SW}" height="${bandH}" preserveAspectRatio="none"/>`; let yy = y; return st.bands.map(b => { const h = Math.max(1, b.h * bandH); const r = `<rect x="${x}" y="${yy.toFixed(1)}" width="${SW}" height="${h.toFixed(1)}" fill="${b.c}"/>`; yy += h; return r; }).join(''); };
    const positions = [TOP + 22, 272, BOT - bandH - 18];
    const white = hasWhiteStripes(st, p), ink = white ? '#ffffff' : '#FAB202';
    const fo = (x, y, w, h, html) => `<foreignObject x="${x}" y="${y}" width="${w}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" class="sv-box${white ? '' : ' gold-ink'}" style="color:${ink}">${html}</div></foreignObject>`;
    const words = t => esc(t).split(/\s+/).join('<br>');
    const upperTop = positions[0] + bandH + 8, upperH = positions[1] - upperTop - 8;
    const lowerTop = positions[1] + bandH + 8, lowerH = positions[2] - lowerTop - 8;
    const extra = o.extra_type === 'adinkra' ? `<div class="sv-adinkra"><img src="${BASE}adinkra/${slug(o.extra_text)}.svg" alt=""><span>${esc(o.extra_text)}</span></div>`
                : (o.extra_type === 'verse' || o.extra_type === 'quote') ? `<div class="sv-words">${esc(o.extra_text)}</div>` : '';
    const hasLogo = o.logo_choice === 'find', both = hasLogo && o.logo_both_sides === 'Yes';
    const logo = hasLogo ? `<div class="sv-logo">LOGO</div><div class="sv-small">${esc(o.institution || '')}</div>` : '';
    const logo2 = both ? (o.institution2 ? `<div class="sv-logo">LOGO</div><div class="sv-small">${esc(o.institution2)}</div>` : logo) : '';
    return `<svg viewBox="0 0 300 540" class="sash-svg" role="img" aria-label="Sash preview">
      <defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient></defs>
      <path d="M${LX},${TOP+10} C${LX},${TOP-50} ${RX+SW},${TOP-50} ${RX+SW},${TOP+10} L${RX},${TOP+10} C${RX},${TOP-22} ${LX+SW},${TOP-22} ${LX+SW},${TOP+10} Z" fill="${st.body}" stroke="#2a2a2a"/>
      ${[LX, RX].map(x => `<rect x="${x}" y="${TOP}" width="${SW}" height="${BOT-TOP}" fill="${st.body}"/>${positions.map(y => band(x, y)).join('')}
        <rect x="${x}" y="${TOP}" width="${SW}" height="${BOT-TOP}" fill="url(#${id})"/>
        ${[['#484848', 4.7], ['#000', 3.9]].map(([c, w]) => Array.from({length:12}, (_, i) => `<line class="tassel" x1="${x + 3 + i*5.5}" y1="${BOT}" x2="${x + 3 + i*5.5}" y2="${BOT+14}" stroke="${c}" stroke-width="${w}"/>`).join('')).join('')}`).join('')}
      ${fo(LX, upperTop, SW, upperH, logo2 || extra)}
      ${fo(RX, upperTop, SW, upperH, logo)}
      ${fo(LX, lowerTop, SW, lowerH, `<div class="sv-name">${words(o.name_on_sash)}</div>`)}
      ${fo(RX, lowerTop, SW, lowerH, `<div class="sv-small">${words(o.course)}</div>`)}
    </svg>`;
  }
// Long names and verses: shrink the words until every one shows in full, and never split a name in two.
async function fitText(svgText){
  try { await document.fonts.load('14px "Bebas Neue"'); } catch(e){}
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:-9999px;top:0;width:300px;visibility:hidden';
  box.innerHTML = svgText; document.body.appendChild(box);
  try {
    box.querySelectorAll('.sv-box').forEach(b => {
      const words = [...b.querySelectorAll('.sv-name,.sv-small,.sv-words,.sv-adinkra span')];
      if (!words.length) return;
      const base = words.map(w => parseFloat(getComputedStyle(w).fontSize));
      const fits = () => { const k = [...b.children]; return k.reduce((a, c) => a + c.offsetHeight, 0) + (k.length - 1) * 9 <= b.clientHeight && words.every(w => w.offsetWidth <= b.clientWidth && w.scrollWidth <= b.clientWidth); };
      words.forEach(w => w.style.overflowWrap = 'normal');
      let k = 1;
      while (!fits() && k > .4){ k -= .05; words.forEach((w, i) => w.style.fontSize = (base[i] * k).toFixed(2) + 'px'); }
      if (!fits()) words.forEach(w => w.style.overflowWrap = '');
    });
    return box.innerHTML;
  } finally { box.remove(); }
}
  async function render(o){
    injectStyle();
    const list = await patterns();
    const p = list.find(x => x.id === o.pattern_id) || { id: o.pattern_id || '' };
    const img = p.images && p.images[0] ? (/^https?:/.test(p.images[0]) ? p.images[0] : BASE + p.images[0]) : '';
    const st = await readStripes(img, p);
    return fitText(svg(st, o, p));
  }
  window.SashPreview = { render };
})();
