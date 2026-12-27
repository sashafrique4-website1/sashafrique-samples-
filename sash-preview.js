/* Sash Afrique sash preview, shared by the order page's Finance tools (finance.sashafrique.com).
   SashPreview.render(order, base) -> Promise of an SVG string drawing the sash in the order's pattern.
   order uses the Sheet's field names: pattern_id, mode, name_on_sash, course, institution, institution2,
   logo_choice, logo_both_sides, extra_type, extra_text. */
(function(){
  const BASE = 'https://samples.sashafrique.com/';
  const INK_OVERRIDE = { 'unimac-kente': 'gold' };   // keep in step with order.html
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
  const stripeCache = {};
function readStripes(src){
    if (stripeCache[src]) return Promise.resolve(stripeCache[src]);
    return new Promise(resolve => {
      const fallback = { body:'#0d0d0d', bands:[['#FAB202',.3],['#0d0d0d',.2],['#ffffff',.2],['#0d0d0d',.2],['#FAB202',.3]].map(([c,h])=>({c,h})), ratio:.45 };
      const im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = () => {
        try {
          const W = 200, H = Math.round(im.naturalHeight * W / im.naturalWidth);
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
          const rowInfo = [];
          for (let y = y0; y < y1; y++){
            const hits = []; for (let x = ia; x <= ib; x++){ const c = px(x,y); if (isStripe(c)) hits.push(c); }
            const frac = hits.length / (ib - ia + 1);
            let col = null;
            if (frac > .5){ const med = k => hits.map(h => h[k]).sort((p,q)=>p-q)[hits.length >> 1]; col = [med(0), med(1), med(2)]; }
            rowInfo.push(col);
          }
          const first = rowInfo.findIndex(Boolean); if (first < 0) return resolve(fallback);
          const gapMax = Math.max(3, Math.round(w * .35));
          let end = first, gap = 0;
          for (let i = first + 1; i < rowInfo.length; i++){ if (rowInfo[i]){ end = i; gap = 0; } else if (++gap > gapMax) break; }
          const hex = c => '#' + c.map(v => Math.min(255, Math.round(v / 24) * 24).toString(16).padStart(2,'0')).join('');
          const segs = [];
          for (let i = first; i <= end; i++){
            const c = rowInfo[i] ? hex(rowInfo[i]) : 'body';
            if (segs.length && segs[segs.length-1].c === c) segs[segs.length-1].n++; else segs.push({ c, n:1 });
          }
          const total = end - first + 1;
          const out = { body:'#0d0d0d', bands: segs.filter(s => s.n / total > .03).map(s => ({ c: s.c === 'body' ? '#0d0d0d' : s.c, h: s.n / total })), ratio: Math.min(1.4, Math.max(.25, total / w)) };
          stripeCache[src] = out; resolve(out);
        } catch(e){ resolve(fallback); }
      };
      im.onerror = () => resolve(fallback);
      im.src = src;
    });
  }
  
  function hasWhite(st, id){
    if (INK_OVERRIDE[id]) return INK_OVERRIDE[id] === 'white';
    return (st.bands || []).some(b => {
      const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(b.c || ''); if (!m) return false;
      const [r, g, bl] = [m[1], m[2], m[3]].map(x => parseInt(x, 16));
      return Math.min(r, g, bl) >= 185 && Math.max(r, g, bl) - Math.min(r, g, bl) <= 45 && b.h >= .04;
    });
  }
  function svg(st, o){
    const id = 'shade' + (++uid);
    const SW = 66, LX = 62, RX = 172, TOP = 70, BOT = 500;
    const bandH = Math.round(SW * st.ratio);
    const band = (x, y) => { let yy = y; return st.bands.map(b => { const h = Math.max(1, b.h * bandH); const r = `<rect x="${x}" y="${yy.toFixed(1)}" width="${SW}" height="${h.toFixed(1)}" fill="${b.c}"/>`; yy += h; return r; }).join(''); };
    const positions = [TOP + 22, 272, BOT - bandH - 18];
    const white = hasWhite(st, o.pattern_id), ink = white ? '#ffffff' : '#FAB202';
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
        ${Array.from({length:12}, (_, i) => `<line x1="${x + 3 + i*5.5}" y1="${BOT}" x2="${x + 3 + i*5.5}" y2="${BOT+14}" stroke="${st.bands[0] ? st.bands[0].c : '#FAB202'}" stroke-width="1.6"/>`).join('')}`).join('')}
      ${fo(LX, upperTop, SW, upperH, logo2 || extra)}
      ${fo(RX, upperTop, SW, upperH, logo)}
      ${fo(LX, lowerTop, SW, lowerH, `<div class="sv-name">${words(o.name_on_sash)}</div>`)}
      ${fo(RX, lowerTop, SW, lowerH, `<div class="sv-small">${words(o.course)}</div>`)}
    </svg>`;
  }
  async function render(o){
    injectStyle();
    const list = await patterns();
    const p = list.find(x => x.id === o.pattern_id);
    const img = p && p.images && p.images[0] ? (/^https?:/.test(p.images[0]) ? p.images[0] : BASE + p.images[0]) : '';
    const st = img ? await readStripes(img) : await readStripes('');
    return svg(st, o);
  }
  window.SashPreview = { render };
})();
