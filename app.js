/* Evrima Database: static site, hash routing, data from data/*.json */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const app = $('#app');
  const cache = {};
  // concept art: GitHub Pages / local use the image files; the Claude copy has a file limit, so there the images come packed in one JSON file
  // bump this key to lock the AE interface again for everyone (old unlocks stay in the browser but are no longer read)
  const AEK = 'ae-unlocked-2';
  const CPACK = /github\.io$|^localhost$|^127\./.test(location.hostname) ? null : true;
  let cpackP = null;
  const ASSET = (p) => p;
  const CMAP = { compsognathus: 'troodon' };
  const cid = (id) => CMAP[id] || id;
  const CONCEPT = new Set('compsognathus troodon allosaurus austroraptor baryonyx beipiaosaurus carnotaurus ceratosaurus deinosuchus diabloceratops dilophosaurus gallimimus herrerasaurus hypsilophodon kentrosaurus maiasaura omniraptor oviraptor pachycephalosaurus pteranodon pterodactylus stegosaurus tenontosaurus triceratops tyrannosaurus'.split(' '));
  function fillConcept(root) {
    const imgs = root.querySelectorAll('img[data-concept]'); if (!imgs.length) return;
    if (!CPACK) return;
    cpackP = cpackP || fetch('data/concept-img.json?v=' + DATA_V).then(r => r.json());
    cpackP.then(m => imgs.forEach(im => { const d = m.t[im.dataset.concept]; if (d) im.src = d; }));
  }
  function lightbox(src, alt) {
    const o = document.createElement('div'); o.className = 'lbox';
    o.innerHTML = `<img src="${src}" alt="${alt || ''}"><button class="lbox-x" aria-label="Close">✕</button>`;
    const close = () => { o.remove(); document.removeEventListener('keydown', key); };
    const key = (e) => { if (e.key === 'Escape') close(); };
    o.addEventListener('click', close); document.addEventListener('keydown', key);
    document.body.appendChild(o);
  }

  // ---- in-site document reader (community docs shared with permission) ----
  const DOCS = {}; const TOOLQ = [];
  function mdRender(src, media) {
    const E = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const ph = [];
    let t = src.replace(/\r/g, '').replace(/\\([\\`*_{}\[\]()#+\-.!|>$&~"':])/g, (m, c) => { ph.push(c); return '\u0001' + (ph.length - 1) + '\u0002'; });
    const notes = {};
    t = t.replace(/^\[\^(\d+)\]:\s*(.*)$/gm, (m, n, x) => { notes[n] = x; return ''; });
    const used = {};
    const dcMedia = (u) => {
      const id = (u.match(/(\d{15,})\/?$/) || [])[1]; const list = media && media[id];
      if (list && list.length) { const k = used[id] = (used[id] || 0); used[id]++; const it = list[k % list.length];
        return `<a class="md-media" href="${it.img}" data-lbox><img src="${it.img}" alt="${E(it.cap)}" loading="lazy"><span>${E(it.cap)}</span></a>`; }
      return '<span class="md-dc" title="Only opens for members of The Isle Discord server">🔒 Discord message (members only, not public)</span>';
    };
    const inline = (x) => {
      x = E(x);
      x = x.replace(/!\[[^\]]*\]\[[^\]]*\]/g, '<i class="md-img">[picture in the original document]</i>');
      x = x.replace(/\[\^(\d+)\]/g, (m, n) => `<sup class="md-fn"><a href="javascript:void 0" data-fn="${n}">${n}</a></sup>`);
      x = x.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, a, u) => /discord(app)?\.com\/channels\//i.test(u) ? dcMedia(u) : /^https?:/i.test(u) ? `<a href="${u}" target="_blank" rel="noopener">${a}</a>` : `<span class="md-bm">${a}</span>`);
      x = x.replace(/\*\*\*([^*]+)\*\*\*/g, '<b><i>$1</i></b>').replace(/\*\*([^*]+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*\w])\*([^*\n]+?)\*(?!\w)/g, '$1<i>$2</i>').replace(/~~([^~]+)~~/g, '<s>$1</s>');
      x = x.replace(/\*/g, '');
      return x;
    };
    const secs = [{ t: null, h: '' }]; let para = [], list = [];
    const out = (x) => { secs[secs.length - 1].h += x; };
    const line1 = (x) => {
      const t0 = x.trim();
      let m;
      if (/^\*{2,3}[^*]+\*{2,3}:?$/.test(t0)) return `<h4>${inline(t0.replace(/\*/g, '').replace(/:$/, ''))}</h4>`;
      if (/^\*[^*]+\*\s*$/.test(t0) && !/^\*\*/.test(t0)) return `<p class="dv-note">${inline(t0)}</p>`;
      if (!/^[\[!]/.test(t0) && !/\]\(/.test(t0.split(':')[0] + ':') && (m = t0.match(/^([^:]{1,72}?):\s*(.*)$/)) && !/https?$/i.test(m[1]) && m[1].split(/\s+/).length <= 9 && /^[\u0001\[A-Za-z0-9█“"(*]/.test(m[1]) && !/[.!?]\s/.test(m[1]))
        return `<div class="dv-def"><b class="dv-term">${inline(m[1].replace(/\*/g, ''))}</b>${m[2] ? `<span>${inline(m[2])}</span>` : ''}</div>`;
      return `<p>${inline(x)}</p>`;
    };
    const flushP = () => { if (para.length) { out(para.map(line1).join('')); para = []; } };
    const flushL = () => { if (list.length) { out('<ul class="md-ul">' + list.map(([lv, x]) => `<li class="lv${lv}">${inline(x)}</li>`).join('') + '</ul>'); list = []; } };
    t.split('\n').forEach(line => {
      const raw = line.replace(/\s+$/, ''); let m;
      if (!raw.trim()) { flushP(); flushL(); return; }
      if ((m = raw.match(/^(#{1,4})\s*(.*)$/))) {
        flushP(); flushL();
        const txt = m[2].replace(/\*\*/g, '').replace(/:\s*$/, '').trim(); if (!txt) return;
        if (m[1].length === 1) secs.push({ t: txt, h: '' }); else out(`<h4>${inline(txt)}</h4>`);
        return;
      }
      if ((m = raw.match(/^(\s*)\u0001(\d+)\u0002\s+(.*)$/)) && ph[+m[2]] === '-') { flushP(); const lv = Math.min(3, Math.floor(m[1].replace(/\t/g, '  ').length / 2)); if (m[3].trim()) list.push([lv, m[3]]); return; }
      if ((m = raw.match(/^(\s*)[*-]\s+(.*)$/))) { flushP(); const lv = Math.min(3, Math.floor(m[1].replace(/\t/g, '  ').length / 2)); if (m[2].trim()) list.push([lv, m[2]]); return; }
      flushL(); para.push(raw.replace(/^\t+/, ''));
    });
    flushP(); flushL();
    const all = Object.keys(notes).sort((a, b) => a - b);
    if (all.length) secs.push({ t: 'Footnotes', fn: true, h: '<ol class="md-notes">' + all.map(n => `<li id="mdfn-${n}" value="${n}">${inline(notes[n])}</li>`).join('') + '</ol>' });
    const R = (x) => x.replace(/\u0001(\d+)\u0002/g, (m, i) => E(ph[+i]));
    const named = secs.filter(x => x.t);
    let h = secs[0].h ? `<details class="dv-sec" open><summary><b>00</b>Start</summary><div class="dv-c">${secs[0].h}</div></details>` : '';
    if (named.length > 2) h += `<div class="dv-idx"><span>INDEX</span>${named.map((x, i) => `<a href="javascript:void 0" data-dvsec="${i}">${String(i + 1).padStart(2, '0')} ${inline(x.t)}</a>`).join('')}</div>`;
    h += named.map((x, i) => `<details class="dv-sec${x.fn ? ' dv-fn' : ''}" data-i="${i}"><summary><b>${String(i + 1).padStart(2, '0')}</b>${inline(x.t)}</summary><div class="dv-c">${x.h}</div></details>`).join('');
    return R(h);
  }
  function toggleDoc(btn) {
    const card = btn.closest('.docread'); const d = DOCS[btn.dataset.docread]; if (!card || !d) return;
    let v = card.nextElementSibling;
    if (v && v.classList.contains('docview')) { const open = v.hidden; v.hidden = !open; btn.textContent = open ? 'Close' : (d.btn || 'Read here'); if (!open) card.scrollIntoView({ block: 'nearest' }); return; }
    v = document.createElement('div'); v.className = 'docview';
    v.innerHTML = `<div class="dv-bar"><b>AE</b><span>DOCUMENT VIEWER // ${esc(d.title.toUpperCase())}</span><button class="dv-x" aria-label="Close">✕</button></div>${d.warn ? `<div class="dv-warn">! ${esc(d.warn)}</div>` : ''}<div class="dv-meta"><span>${esc(d.by || '')}</span>${d.src ? `<a href="${esc(d.src)}" target="_blank" rel="noopener">Open original ↗</a>` : ''}</div><div class="dv-body">${mdRender(d.text, d.media)}</div><button class="dv-end">▲ Close document</button>`;
    card.after(v); btn.textContent = 'Close';
    if (app._glMark) v.querySelectorAll('.dv-sec .dv-c').forEach(c => app._glMark(c));
    // hiding place for the guess list: an AE note under the Archive 7 references (clearly marked as not part of the document)
    if (btn.dataset.docread === 'theory') {
      const li = [...v.querySelectorAll('li')].find(x => x.textContent.includes('49-92-05 OL-GH 028-163'));
      const list = li && li.closest('ul, ol');
      if (list && !v.querySelector('.dv-ae')) { const n = document.createElement('div'); n.className = 'dv-ae'; n.innerHTML = '<b>AE ARCHIVE INDEX</b> <i>(added by the database, not part of the original document)</i>: one more Archive 7 entry, damaged: <button type="button" class="find" data-find="list" aria-label="Damaged entry">▒▒-▒▒-▒▒ ▒▒-▒▒ ▒▒▒-▒▒▒</button>'; list.after(n); }
    }
    const close = () => { v.hidden = true; btn.textContent = d.btn || 'Read here'; card.scrollIntoView({ block: 'nearest' }); };
    v.addEventListener('click', (e) => {
      if (e.target.closest('.dv-x, .dv-end')) { close(); return; }
      const s = e.target.closest('[data-dvsec]');
      if (s) { e.preventDefault(); const el = v.querySelector(`.dv-sec[data-i="${s.dataset.dvsec}"]`); el.open = true; el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); return; }
      const f = e.target.closest('[data-fn]');
      if (f) { e.preventDefault(); const fs = v.querySelector('.dv-fn'); if (fs) fs.open = true; const n = v.querySelector('#mdfn-' + f.dataset.fn); if (n) { n.scrollIntoView({ block: 'center' }); n.classList.add('hit'); setTimeout(() => n.classList.remove('hit'), 1800); } }
    });
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-docread]'); if (b) { e.preventDefault(); toggleDoc(b); } });

  // ---- lore glossary: clickable terms, popover, jumps between our lore and the Theory Document ----
  let GL = null;
  function glossInit(list, root) {
    GL = list.map(g => ({ ...g, rx: new RegExp('(?<![\\w-])(?:' + g.re + ')(?![\\w-])', g.cs ? '' : 'i') }));
    const all = new RegExp('(?<![\\w-])(?:' + list.map(g => g.re).join('|') + ')(?![\\w-])', 'g');
    let seen = new Set();
    const SKIP = 'h1,h2,h3,h4,a,button,summary,sup,.gl,.dv-term,.aebox-bar,.ae-head,.uv-lock,.docread,.dv-bar,.dv-meta,.dv-idx,.dv-warn,td:first-child,dt,.aehint-k,.wswitch,script,style,.glpop';
    const mark = (scope) => {
      const w = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT, { acceptNode: n => (!n.nodeValue.trim() || n.parentElement.closest(SKIP)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
      const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
      nodes.forEach(n => {
        const t = n.nodeValue; all.lastIndex = 0; let m, last = 0, frag = null;
        while ((m = all.exec(t))) {
          const g = GL.find(x => { x.rx.lastIndex = 0; const mm = m[0].match(new RegExp('^(?:' + x.re + ')$', x.cs ? '' : 'i')); return !!mm; });
          if (!g || seen.has(g.k)) continue;
          seen.add(g.k); frag = frag || document.createDocumentFragment();
          frag.appendChild(document.createTextNode(t.slice(last, m.index)));
          const b = document.createElement('span'); b.className = 'gl'; b.tabIndex = 0; b.dataset.gl = g.k; b.textContent = m[0]; frag.appendChild(b);
          last = m.index + m[0].length;
        }
        if (frag) { frag.appendChild(document.createTextNode(t.slice(last))); n.parentNode.replaceChild(frag, n); }
      });
    };
    // our lore page: one mark per term per section (reset at every h2)
    let buf = [];
    const flush = () => { buf.forEach(mark); buf = []; seen = new Set(); };
    [...root.children].forEach(el => { if (el.tagName === 'H2') flush(); else buf.push(el); });
    flush();
    root._glMark = (scope) => { seen = new Set(); mark(scope); }; window.__glMark = root._glMark;
  }
  function glossFind(k) { return GL && GL.find(g => g.k === k); }
  function flashEl(el) { if (!el) return; el.scrollIntoView({ block: 'center' }); el.classList.add('gl-hit'); setTimeout(() => el.classList.remove('gl-hit'), 1800); }
  function loreJump(g) {
    const hd = document.querySelector(`#app h2[data-slug="${slugify(g.h)}"], #app h3[data-slug="${slugify(g.h)}"]`);
    if (!hd) return;
    if (g.row) {
      let el = hd.nextElementSibling;
      while (el && el.tagName !== 'H2') {
        const td = [...el.querySelectorAll('tr td:first-child')].find(td => td.textContent.trim() === g.row);
        if (td) { flashEl(td.parentElement); return; }
        el = el.nextElementSibling;
      }
    }
    flashEl(hd);
  }
  function docJump(title, key = 'theory') {
    const btn = document.querySelector(`[data-docread="${key}"]`); if (!btn) return;
    const card = btn.closest('.docread'); let v = card.nextElementSibling;
    if (!v || !v.classList.contains('docview') || v.hidden) { toggleDoc(btn); v = card.nextElementSibling; }
    const secs = [...v.querySelectorAll('.dv-sec')];
    const want = slugify(title);
    const sec = secs.find(x => slugify(x.querySelector('summary').textContent.replace(/^\d+/, '')).startsWith(want)) || secs.find(x => slugify(x.querySelector('summary').textContent).includes(want));
    if (sec) { sec.open = true; flashEl(sec.querySelector('summary')); }
    else flashEl(card);
  }
  function glossPop(el) {
    document.querySelectorAll('.glpop').forEach(x => x.remove());
    const g = glossFind(el.dataset.gl); if (!g) return;
    const inDoc = !!el.closest('.docview');
    const p = document.createElement('div'); p.className = 'glpop'; p.setAttribute('role', 'dialog');
    p.innerHTML = `<div class="glpop-bar"><b>AE</b><span>// ${esc(g.k.toUpperCase())}</span><button class="glpop-x" aria-label="Close">✕</button></div><div class="glpop-d">${esc(g.d)}</div><div class="glpop-a">${g.h ? `<button data-gljump="lore">${inDoc ? '→ Show in our Lore' : '→ Go to: ' + esc(g.row || g.h)}</button>` : ''}${g.doc ? `<button data-gljump="doc">📄 Theory Document: ${esc(g.doc)}</button>` : ''}</div>`;
    document.body.appendChild(p);
    const r = el.getBoundingClientRect(); const pw = Math.min(360, window.innerWidth - 16);
    p.style.width = pw + 'px';
    if (window.innerWidth < 640) { p.classList.add('glpop-sheet'); }
    else {
      let x = r.left + window.scrollX; x = Math.max(8, Math.min(x, window.scrollX + window.innerWidth - pw - 8));
      let y = r.bottom + window.scrollY + 6; p.style.left = x + 'px'; p.style.top = y + 'px';
      const ph = p.offsetHeight; if (r.bottom + ph + 12 > window.innerHeight && r.top > ph + 70) p.style.top = (r.top + window.scrollY - ph - 6) + 'px';
    }
    p.addEventListener('click', (e) => {
      if (e.target.closest('.glpop-x')) { p.remove(); return; }
      const j = e.target.closest('[data-gljump]'); if (!j) return;
      p.remove();
      if (j.dataset.gljump === 'lore') loreJump(g); else docJump(g.doc);
    });
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest('.gl'); if (t) { e.preventDefault(); glossPop(t); return; }
    const dj = e.target.closest('[data-docjump]'); if (dj) { e.preventDefault(); docJump(dj.dataset.docjump); return; }
    if (!e.target.closest('.glpop')) document.querySelectorAll('.glpop').forEach(x => x.remove());
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelectorAll('.glpop').forEach(x => x.remove()); if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('gl')) glossPop(e.target); });
  const fullP = {};
  function openConcept(n, alt, thumb) {
    if (!CPACK) { lightbox(`img/concept/${n}.webp`, alt); return; }
    cpackP = cpackP || fetch('data/concept-img.json?v=' + DATA_V).then(r => r.json());
    if (thumb) lightbox(thumb, alt); // thumbnail first, swapped for the full sheet when it arrives
    cpackP.then(m => { if (!thumb) lightbox(m.t[n], alt); const k = m.f[n]; fullP[k] = fullP[k] || fetch(`data/concept-full-${k}.json?v=` + DATA_V).then(r => r.json()); return fullP[k]; })
      .then(f => { const big = document.querySelector('.lbox img'); if (big && f[n]) big.src = f[n]; });
  }
  // warm up a species page before it is opened: data first, then its adult photo
  const warmed = {};
  function warm(id) {
    if (!id || warmed[id]) return; warmed[id] = 1;
    load('species-' + id + '.json', 1).then(s => { if (s && s.img) { const im = new Image(); im.decoding = 'async'; im.src = s.img.replace('.webp', '-adult.webp'); } }).catch(() => {});
  }
  const warmFrom = (e) => { const a = e.target.closest && e.target.closest('a[href^="#/dino/"]'); if (a) warm(a.getAttribute('href').split('/')[2]); };
  ['mouseover', 'touchstart', 'focusin'].forEach(ev => document.addEventListener(ev, warmFrom, { passive: true }));
  // after the first page is shown, quietly fetch every species file one by one so later pages open at once
  function warmAll() {
    load('species.json', 1).then(list => {
      const ids = (Array.isArray(list) ? list : list.species || []).map(s => s.id);
      const idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
      const next = () => { const id = ids.shift(); if (!id) return; const had = warmed[id]; warm(id); if (had) return next(); load('species-' + id + '.json', 1).catch(() => {}).then(() => idle(next)); };
      idle(next);
    }).catch(() => {});
  }
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-copen]');
    if (btn) { e.preventDefault(); openConcept(btn.dataset.copen, btn.dataset.alt || 'Concept art'); return; }
    const a = e.target.closest('a[data-lbox]'); if (!a) return;
    e.preventDefault(); const im = a.querySelector('img');
    const n = im.dataset.concept;
    if (!n) { lightbox(a.getAttribute('href'), im.alt); return; }
    openConcept(n, im.alt, CPACK ? im.src : null);
  });
  const DATA_V = '202612281803'; // bumped on every update so browsers don't show old data
  // every file reports how much of it has really arrived, the AE loading screen shows it (bg = quiet background loading, not listed)
  const LD = { st: {}, list: null, raf: 0 };
  const load = (f, bg) => {
    if (LD.list && !bg && !LD.list.includes(f)) { LD.list.push(f); ldDraw(); }
    if (cache[f]) return cache[f];
    const s = LD.st[f] = { n: 0, ok: 0 };
    return (cache[f] = fetch('data/' + f + '?v=' + DATA_V).then(r => {
      if (!r.ok) throw new Error(f + ' ' + r.status);
      if (!r.body || !r.body.getReader) return r.json();
      const rd = r.body.getReader(), parts = [];
      const pump = () => rd.read().then(x => {
        if (x.done) return new Response(new Blob(parts)).json();
        parts.push(x.value); s.n += x.value.length; ldDraw(); return pump();
      });
      return pump();
    }).then(d => { s.ok = 1; ldDraw(); return d; }));
  };
  const LDN = { 'species.json': 'Species index', 'controls.json': 'Control profiles', 'diet.json': 'Diet records', 'map.json': 'Gateway survey', 'map-tiles.json': 'Map imagery',
    'page-lore.json': 'Recovered lore files', 'page-concept.json': 'Concept archive', 'page-upcoming.json': 'Upcoming specimens', 'page-animals.json': 'AI animal records' };
  const ldName = f => LDN[f] || f.replace('.json', '').replace(/^species-/, 'Specimen file: ').replace(/^page-/, 'Data file: ').replace(/-/g, ' ');
  const ldSize = n => n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  function ldDraw() {
    if (LD.raf) return;
    LD.raf = requestAnimationFrame(() => {
      LD.raf = 0;
      const box = app.querySelector('.aeload-files'); if (!box || !LD.list) return;
      box.innerHTML = LD.list.map(f => { const s = LD.st[f] || { n: 0, ok: 1 };
        return `<div><span>${esc(ldName(f))}</span><i></i>${s.n ? `<small>${ldSize(s.n)}</small>` : ''}<b class="${s.ok ? 'ok' : ''}">${s.ok ? '[OK]' : s.n ? '[RECEIVING]' : '[WAITING]'}</b></div>`; }).join('');
    });
  }
  const LDHTML = '<div class="aeload"><div class="aeload-globe" aria-hidden="true"></div><div class="aeload-t" role="status">APOLLO ENGINEERING<span>Retrieving data from the archive</span></div><div class="aeload-bar" aria-hidden="true"><i></i></div><div class="aeload-files" aria-hidden="true"></div></div>';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = (s) => { if (s == null) return NaN; const t = String(s).replace(/,/g, '').replace(/%/g, '').trim(); return t === '' ? NaN : Number(t); };
  const isNum = (s) => /^-?[\d,]+(\.\d+)?( ?%)?$/.test(String(s).trim());
  const dietClass = (d) => { d = (d || '').toLowerCase(); return d.startsWith('carn') ? 'carnivore' : d.startsWith('herb') ? 'herbivore' : d.startsWith('omni') ? 'omnivore' : 'ai'; };
  const dietColor = (d) => ({ carnivore: 'var(--carn)', herbivore: 'var(--herb)', omnivore: 'var(--omni)', ai: 'var(--ai)' }[dietClass(d)]);
  const hm = (min) => { min = Math.round(min); const h = Math.floor(min / 60), m = min % 60; return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`; };
  const fmt = (n, d = 1) => isFinite(n) ? n.toLocaleString('en-US', { maximumFractionDigits: d }) : '–';

  // ------------------------------------------------------------------ status icons / cell rendering
  function cell(v, head) {
    const s = String(v || '');
    let cls = '';
    if (isNum(s)) cls = 'num';
    else if (s.length > 90) cls = 'long';
    else if (s.length > 28) cls = 'mid';
    else if (s.length < 45) cls = 'nw';
    let html = esc(s);
    if (!isNum(s) && s.length > 14 && /[A-Za-z][_.][A-Za-z]|[a-z][A-Z]/.test(s)) html = html.replace(/([_.])(?=[A-Za-z])/g, '$1<wbr>').replace(/([a-z])(?=[A-Z][a-z])/g, '$1<wbr>');
    html = html.replace(/(✅[^|;]*)/g, '<span class="st-ok">$1</span>')
               .replace(/(⚠️[^|;]*)/g, '<span class="st-warn">$1</span>')
               .replace(/(❓[^|;]*|🚫[^|;]*)/g, '<span class="st-bad">$1</span>')
               .replace(/(🧪[^|;]*|🔍[^|;]*|🟡[^|;]*)/g, '<span class="st-info">$1</span>');
    return `<td class="${cls}">${html}</td>`;
  }

  let tblId = 0;
  function table(b, opts = {}) {
    const id = 't' + (++tblId);
    const head = b.head || null;
    const rows = b.rows;
    const numCol = head ? head.map((_, i) => { const v = rows.map(r => r[i]).filter(x => x); return v.length && v.filter(isNum).length >= v.length * 0.6; }) : [];
    // tables of numbers (growth tables): text filter makes no sense there, columns can be hidden instead
    const numTable = head && head.length >= 6 && numCol.filter(Boolean).length >= head.length * 0.7;
    const filter = !numTable && (rows.length > 10 || opts.filter);
    const colTools = head && head.length >= 6;
    let h = '';
    if (filter || colTools) h += `<div class="tbl-tools">${filter ? `<input type="search" placeholder="Filter rows…" data-filter="${id}">` : ''}${numTable ? `<span class="presets" data-pre="${id}"><button data-p="basic">Basic</button><button data-p="mid">More</button><button data-p="all" class="on">All</button></span>` : ''}${colTools ? `<span class="hid-hint">Right click a column header to hide it</span><span class="hid-cols" data-hid="${id}"></span>` : ''}<span data-count="${id}">${rows.length} rows</span></div>`;
    const shortT = head && head.length >= 3 && head.length <= 5 && (b.rows || []).length && (b.rows || []).every(r => r.every(c => String(c == null ? '' : c).length <= 32));
    h += `<div class="tbl"><table id="${id}"${head && head.length > 12 ? ' class="dense"' : head && head.length === 2 ? ' class="kv"' : shortT ? ' class="narrow"' : ''}>`;
    if (head) h += '<thead><tr>' + head.map((c, i) => `<th data-col="${i}"${numCol[i] ? ' class="num"' : ''}>${esc(c)}</th>`).join('') + '</tr></thead>';
    const rowHtml = (r, cls) => `<tr${cls ? ` class="${cls}"` : ''}>` + r.map((c, i) => opts.link && i === 0 && opts.link(c) ? `<td><a href="${opts.link(c)}">${esc(c)}</a></td>` : cell(c, head && head[i])).join('') + '</tr>';
    const SP = window.SPDIET || {};
    const spRows = rows.filter(r => SP[r[0]]).length;
    if (head && spRows >= 6 && spRows >= rows.length * 0.6) {
      // species table: split by diet, small gap between species
      const order = ['carnivore', 'herbivore', 'omnivore', 'ai'];
      const names = { carnivore: 'Carnivores', herbivore: 'Herbivores', omnivore: 'Omnivores', ai: 'AI only' };
      let body = '';
      order.forEach(k => {
        const l = rows.filter(r => SP[r[0]] === k);
        if (!l.length) return;
        body += `<tr class="grp" style="--c:${dietColor(k)}"><td colspan="${head.length}">${names[k]}</td></tr>`;
        let prev = null;
        l.forEach(r => { body += rowHtml(r, prev !== null && r[0] !== prev ? 'sp-start' : (prev === r[0] ? 'rep' : '')); prev = r[0]; });
      });
      const rest = rows.filter(r => !SP[r[0]]);
      if (rest.length) body += `<tr class="grp"><td colspan="${head.length}">Other</td></tr>` + rest.map(r => rowHtml(r)).join('');
      h += '<tbody>' + body + '</tbody>';
    } else {
      h += '<tbody>' + rows.map(r => rowHtml(r)).join('') + '</tbody>';
    }
    h += '</table></div>';
    return h;
  }

  function wireTables(root) {
    root.querySelectorAll('input[data-filter]').forEach(inp => {
      inp.addEventListener('input', () => {
        const t = document.getElementById(inp.dataset.filter);
        const q = inp.value.toLowerCase().trim();
        let n = 0;
        t.querySelectorAll('tbody tr').forEach(tr => {
          const show = !q || tr.textContent.toLowerCase().includes(q);
          tr.style.display = show ? '' : 'none';
          if (show) n++;
        });
        root.querySelector(`[data-count="${inp.dataset.filter}"]`).textContent = n + ' rows';
      });
    });
    // right click (long press on phones) on a header hides that column; chips bring it back
    const hidden = {};
    const applyHidden = (t) => {
      const set = hidden[t.id] || new Set();
      let st = document.getElementById('hc-' + t.id);
      if (!st) { st = document.createElement('style'); st.id = 'hc-' + t.id; document.head.appendChild(st); }
      st.textContent = [...set].map(c => `#${t.id} th[data-col="${c}"], #${t.id} tbody tr:not(.grp) > td:nth-child(${c + 1}) { display: none; }`).join('\n');
      const box = root.querySelector(`[data-hid="${t.id}"]`); if (!box) return;
      const names = [...set].sort((a, b) => a - b).map(c => [c, t.querySelector(`th[data-col="${c}"]`).textContent]);
      box.innerHTML = t._preset && names.length ? `<span class="hid-sum">${names.length} columns hidden</span><button class="hid-chip all" data-c="all">Show all</button>`
        : names.map(([c, n]) => `<button class="hid-chip" data-c="${c}" title="Show this column again">+ ${esc(n)}</button>`).join('') + (names.length > 1 ? '<button class="hid-chip all" data-c="all">Show all</button>' : '');
      const hint = box.previousElementSibling; if (hint && hint.classList.contains('hid-hint')) hint.hidden = names.length > 0;
      t.classList.toggle('fitw', set.size > 0);
    };
    // column presets for number tables: Basic / More / All
    const PRE = {
      basic: /^(growth|stage)|\bhp\b|weight|attack power|^sprint(?! \(holding)|bite|^regen (standing|resting)/i,
      mid: /^(growth|stage)|\bhp\b|weight|attack power|^sprint(?! \(holding)|bite|stamina|^walk|^trot|fast swim|oxygen|night vision|body scale|^regen (standing|walking|trotting|resting)|^jump$/i,
    };
    // the presets only know dinosaur stat columns: on other tables (slipstreams, water, ...) they would hide every column, so they are left out there
    root.querySelectorAll('[data-pre]').forEach(box => { const t = document.getElementById(box.dataset.pre); const ths = t ? [...t.querySelectorAll('th[data-col]')].filter(th => +th.dataset.col > 0) : []; const n = ths.filter(th => PRE.basic.test(th.textContent.trim())).length; const hid = ths.length - n; if (n < 2 || hid < 1 || ths.length <= 8) box.remove(); });
    root.querySelectorAll('[data-pre]').forEach(box => box.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const t = document.getElementById(box.dataset.pre), set = new Set();
      if (PRE[b.dataset.p]) t.querySelectorAll('th[data-col]').forEach(th => { if (+th.dataset.col > 0 && !PRE[b.dataset.p].test(th.textContent.trim())) set.add(+th.dataset.col); });
      hidden[t.id] = set; t._preset = b.dataset.p !== 'all'; applyHidden(t);
      box.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    }));
    const clearPreset = (t) => { if (!(hidden[t.id] || new Set()).size) t._preset = false; applyHidden(t); const p = root.querySelector(`[data-pre="${t.id}"]`); if (p) p.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.p === 'all' && !(hidden[t.id] || new Set()).size)); };
    root.querySelectorAll('[data-hid]').forEach(box => box.addEventListener('click', e => {
      const b = e.target.closest('.hid-chip'); if (!b) return;
      const t = document.getElementById(box.dataset.hid), set = hidden[t.id] || new Set();
      if (b.dataset.c === 'all') { set.clear(); t._preset = false; } else set.delete(+b.dataset.c);
      hidden[t.id] = set; applyHidden(t); clearPreset(t);
    }));
    root.querySelectorAll('th[data-col]').forEach(th => {
      th.addEventListener('contextmenu', e => {
        const t = th.closest('table'); if (!root.querySelector(`[data-hid="${t.id}"]`)) return;
        e.preventDefault();
        const set = hidden[t.id] || (hidden[t.id] = new Set());
        if (set.size >= t.querySelectorAll('th[data-col]').length - 1) return;
        set.add(+th.dataset.col); applyHidden(t); clearPreset(t);
      });
    });
    root.querySelectorAll('th[data-col]').forEach(th => {
      th.addEventListener('click', () => {
        const t = th.closest('table');
        const col = +th.dataset.col;
        const tb = t.tBodies[0];
        if (t._orig == null) t._orig = tb.innerHTML;
        // 3 clicks: ascending -> descending -> back to the original order
        const state = th.classList.contains('sorted-asc') ? 'asc' : th.classList.contains('sorted-desc') ? 'desc' : 'none';
        t.querySelectorAll('th').forEach(x => x.classList.remove('sorted-asc', 'sorted-desc'));
        const refilter = () => { const f = root.querySelector(`input[data-filter="${t.id}"]`); if (f && f.value) f.dispatchEvent(new Event('input')); };
        if (state === 'desc') { tb.innerHTML = t._orig; refilter(); return; }
        const asc = state === 'none';
        th.classList.add(asc ? 'sorted-asc' : 'sorted-desc');
        [...tb.rows].filter(r => r.classList.contains('grp')).forEach(r => r.remove());
        const rows = [...tb.rows];
        rows.forEach(r => r.classList.remove('sp-start', 'rep'));
        rows.sort((a, b) => {
          const x = a.cells[col] ? a.cells[col].textContent : '', y = b.cells[col] ? b.cells[col].textContent : '';
          const nx = num(x), ny = num(y);
          let c;
          if (!isNaN(nx) && !isNaN(ny)) c = nx - ny; else c = x.localeCompare(y);
          return asc ? c : -c;
        });
        rows.forEach(r => tb.appendChild(r));
        refilter();
      });
    });
  }


  // ------------------------------------------------------------------ hover explanations
  // hold the mouse on a column name or stat label to see what it means
  const GLOSS = [
    [/^growth$/i, 'How grown the dinosaur is. Adult at 75 %. From 76 % to 100 % it is an elder (Prime or Frail).'],
    [/^stage$/i, 'Life stage: hatchling, juvenile, sub adult, adult and elder.'],
    [/hp at birth/i, 'Health of a newborn.'], [/^hp lowest/i, 'Health after elder aging has fully kicked in.'], [/^hp at 100/i, 'Health at 100 % growth.'],
    [/^(hp|weight)\b|blood pool/i, 'Health in kg. HP, weight and blood pool use the same curve in the files, so they are always equal. Meat on the body = this value.'],
    [/^attack power/i, 'Damage multiplier for all attacks at this growth. 1.0 = full adult damage, 0.5 = half. Prime elders go up to 1.15.'],
    [/^attack lowest/i, 'Attack power after elder aging has fully kicked in.'],
    [/max stamina/i, 'Size of the stamina bar. Sprinting and attacks use it up.'],
    [/^walk/i, 'Walking speed.'], [/^trot/i, 'Trotting speed (the middle speed).'],
    [/^sprint lowest/i, 'Sprint speed after elder aging has fully kicked in.'],
    [/^sprint/i, 'Top running speed while holding sprint.'],
    [/^crouch sprint/i, 'Fastest speed while crouched.'], [/^crouch/i, 'Speed while crouched (sneaking).'],
    [/^slow swim/i, 'Normal swimming speed.'], [/^fast swim/i, 'Fast swimming speed.'], [/^water sprint/i, 'Sprint speed in shallow water.'],
    [/oxygen/i, 'Oxygen bar: how long you can stay underwater before you start drowning.'],
    [/^body scale/i, 'Model size compared to the adult (1.0 = adult size).'],
    [/night vision/i, 'How far you can see in the dark (100 units = 1 m).'],
    [/^pack range/i, 'Distance at which group members count as near each other (100 units = 1 m).'],
    [/^pack value/i, 'Group value stored in the files. How the game uses it is set in code (not fully known).'],
    [/latch carry/i, 'How much weight this dinosaur can carry or drag while latched onto prey.'],
    [/pounce latch/i, 'How hard this dinosaur holds on when it pounces and latches.'],
    [/^bite force/i, 'Damage of the main bite at this growth (base damage x attack power).'],
    [/^bite$/i, 'Damage of the bite.'], [/^alt bite/i, 'Damage of the alternative (strong) bite.'],
    [/^damage$/i, 'Base damage of the attack at full adult growth (before attack power changes it).'],
    [/stamina cost|^stamina$|^cost$/i, 'Stamina used by the action.'],
    [/^can bleed/i, 'Whether this attack can make the target bleed.'],
    [/bleed multiplier/i, 'How strong the bleeding from this attack is. 0 = no bleeding.'],
    [/bleed estimate/i, 'Our estimate: damage x bleed multiplier. The exact blood loss is worked out by game code.'],
    [/bleed chance/i, 'Chance (0 to 1) that the hit causes bleeding.'],
    [/^can fracture/i, 'Whether this attack can break bones.'],
    [/fracture multiplier|fracture damage/i, 'How much fracture damage the hit adds to the bone pools.'],
    [/fracture pool/i, 'How much fracture damage this body part takes before the bone breaks.'],
    [/knockdown weight|^knockdown x/i, 'The attack can knock down targets up to this many times the attacker\'s weight.'],
    [/stagger weight|^stagger x/i, 'The attack can stagger targets up to this many times the attacker\'s weight.'],
    [/^balance row/i, 'Name of the row in the species balance table in the game files.'],
    [/^ability file/i, 'Game file that defines this attack.'],
    [/^in game/i, 'Whether the attack is actually used by the dinosaur in the current game.'],
    [/cooldown/i, 'Time before the attack can be used again.'],
    [/health regen/i, 'Health regained per second.'], [/hunger decay/i, 'Food lost per second.'], [/thirst decay/i, 'Water lost per second.'],
    [/flees below/i, 'The animal runs away when its health drops below this.'],
    [/sight radius|^sight$/i, 'How far the animal can see you.'], [/hearing range/i, 'How far the animal can hear you.'],
    [/hp at birth/i, 'Health of a newborn.'],
    [/^entomb 1/i, 'Mutation value after one entombed life.'], [/^entomb 2/i, 'Mutation value after two entombed lives.'], [/^base$/i, 'Mutation value in the first life.'],
    [/total growth time/i, 'Real time to grow from hatchling to 100 % at default server settings.'],
    [/full stats until/i, 'Elder keeps full stats until this time after 100 %.'], [/lowest from/i, 'From this time after 100 % the stats are at their lowest.'],
    [/group size/i, 'Maximum group size for this species.'], [/clutch size/i, 'Number of eggs in a nest.'],
    [/gestation/i, 'Time from mating to laying eggs.'], [/incubation/i, 'Time the eggs need to hatch.'],
    [/max pouncers/i, 'How many attackers can be latched on at the same time.'],
    [/stagger (front|side|back)/i, 'How long you are staggered when hit from that side.'], [/get up/i, 'Time to stand up after a knockdown.'],
    [/stun protection/i, 'Time after a stun or knockdown when you cannot be stunned again.'],
    [/regen (standing|walking|trotting|resting)/i, 'Stamina regained per second in that state.'],
    [/^zone/i, 'Migration zone letter or name as on our Gateway map.'],
  ];
  const glossFor = (t) => { t = (t || '').replace(/[⚠️✅❓🟡]/g, '').trim(); if (!t || t.length > 60) return null; const g = GLOSS.find(([r]) => r.test(t)); return g ? g[1] : null; };
  const tip = document.createElement('div'); tip.className = 'gtip'; tip.hidden = true; document.body.appendChild(tip);
  let tipT = null, tipEl = null;
  const TIP_SEL = 'th, .gstats > div > span, .tile > span, .fc-stat > span, .ac-r > span';
  document.addEventListener('mouseover', e => {
    const el = e.target.closest && e.target.closest(TIP_SEL);
    if (el === tipEl) return;
    tipEl = el; clearTimeout(tipT); tip.hidden = true;
    if (!el) return;
    const g = glossFor(el.textContent); if (!g) return;
    el.classList.add('has-tip');
    tipT = setTimeout(() => {
      tip.textContent = g; tip.hidden = false;
      const r = el.getBoundingClientRect(), w = Math.min(300, window.innerWidth - 20);
      tip.style.maxWidth = w + 'px';
      const x = Math.max(10, Math.min(window.innerWidth - tip.offsetWidth - 10, r.left + r.width / 2 - tip.offsetWidth / 2));
      const y = r.top - tip.offsetHeight - 8 < 8 ? r.bottom + 8 : r.top - tip.offsetHeight - 8;
      tip.style.left = x + 'px'; tip.style.top = y + 'px';
    }, 550);
  });
  document.addEventListener('scroll', () => { clearTimeout(tipT); tip.hidden = true; tipEl = null; }, true);

  // ------------------------------------------------------------------ blocks
  const slugify = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const FINDS = { hint: '▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒', list: '▒▒-▒▒-▒▒ ▒▒-▒▒ ▒▒▒-▒▒▒' };
  // hidden UV text is not in the page as plain text (so Ctrl+F can't find it); it is decoded only when the AE interface shows it
  const uvEnc = h => btoa(unescape(encodeURIComponent(h)));
  const uvDec = e => { try { return decodeURIComponent(escape(atob(e))); } catch (er) { return ''; } };
  const uvFill = h => h.replace(/<[^>]*>/g, '').replace(/&[a-z#0-9]+;/gi, 'x').split(/\s+/).filter(Boolean).map(w => '\u2007'.repeat(Math.min(w.length, 24))).join(' ');
  const uvOn = () => document.body.classList.contains('ae-theme') && !document.body.classList.contains('uv-hide');
  function uvSync() {
    const on = uvOn();
    document.querySelectorAll('.uv-t[data-uv]').forEach(el => {
      if (on && !el.dataset.open) { el.innerHTML = uvDec(el.dataset.uv); el.dataset.open = '1'; if (window.__glMark) window.__glMark(el); }
      else if (!on && el.dataset.open) { el.innerHTML = uvFill(uvDec(el.dataset.uv)); delete el.dataset.open; }
    });
  }
  let uvT = 0; const uvLater = () => { clearTimeout(uvT); uvT = setTimeout(uvSync, 0); };
  new MutationObserver(uvLater).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(muts => { if (muts.some(m => [...m.addedNodes].some(n => n.nodeType === 1 && (n.matches('.uv-t') || n.querySelector('.uv-t'))))) uvLater(); }).observe(document.body, { childList: true, subtree: true });
  const uvText = (h) => h.replace(/\{\{uv:([\s\S]*?)\}\}/g, (m, t) => `<span class="uv-t" title="Classified: visible with the AE interface" data-uv="${uvEnc(t)}">${uvFill(t)}</span>`)
    .replace(/\{\{find:(\w+)\}\}/g, (m, k) => `<button type="button" class="find" data-find="${k}" aria-label="Damaged entry">${FINDS[k] || '▒▒▒▒▒▒'}</button>`);
  // hidden entries on the lore page: they only show what they are after someone clicks them
  document.addEventListener('click', (e) => {
    const f = e.target.closest('.find'); if (!f) return; e.preventDefault();
    if (f.dataset.find === 'hint') {
      const sp = document.createElement('span'); sp.className = 'find-open';
      sp.innerHTML = 'Like in the game: you have to know the word. Join a server and type the word while the globe spins on the loading screen.<a class="find-vid" href="https://www.youtube.com/watch?v=cejR71BAY3Q&amp;t=157s" target="_blank" rel="noopener" hidden> Stuck? This video shows the trick ↗</a>';
      f.replaceWith(sp);
      // the video only shows up for people who stay stuck for a while
      setTimeout(() => { const v = sp.querySelector('.find-vid'); if (v && sp.isConnected) v.hidden = false; }, 120000);
    } else if (f.dataset.find === 'list') {
      f.textContent = '72-00-01 OL-CG 000-001 · COMMUNITY_GUESSES.DOC'; f.classList.add('found');
      if (window.__aeSheet) window.__aeSheet();
    }
  });
  // big sections can be folded: click the heading, the arrow shows the state (not on the lore page, which jumps between headings)
  function secFold(root) {
    root.querySelectorAll('h2').forEach(h => {
      if (h.closest('.uvbox, .aebox') || h.dataset.fold) return;
      const sib = []; let n = h.nextElementSibling;
      while (n && n.tagName !== 'H2' && !n.classList.contains('mgrp')) { sib.push(n); n = n.nextElementSibling; }
      const tall = sib.reduce((a, e) => a + e.offsetHeight, 0);
      const closed = h.dataset.closed === '1', force = closed || h.dataset.foldable === '1';
      if (!sib.length || (!force && tall < 520 && !sib.some(e => e.querySelector && e.querySelector('table tbody tr:nth-child(15)')))) return;
      h.dataset.fold = '1'; h.classList.add('fold'); h.setAttribute('role', 'button'); h.tabIndex = 0; h.setAttribute('aria-expanded', 'true'); h.title = 'Click to fold or unfold this section';
      const tog = () => { const open = h.getAttribute('aria-expanded') !== 'true'; h.setAttribute('aria-expanded', String(open)); sib.forEach(e => e.classList.toggle('fold-hide', !open)); };
      h.addEventListener('click', e => { if (e.target.closest('a, button')) return; tog(); });
      h.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tog(); } });
      if (closed) tog();
    });
  }
  function blocks(list, opts = {}) {
    let h = '';
    let inList = false;
    const closeList = () => { if (inList) { h += '</ul>'; inList = false; } };
    list.forEach((b, i) => {
      const anchor = `id="b${i}"`;
      if (b.type === 'h') {
        closeList();
        const sl = ` data-slug="${esc(slugify(b.text))}"`;
        h += b.level === 3 ? `<h3 ${anchor}${sl}>${esc(b.text)}</h3>` : `<h2 ${anchor}${sl}>${esc(b.text)}</h2>`;
        if (b.doc) h += `<button class="docref" type="button" data-docjump="${esc(b.doc)}"><span>📄</span>Original text in the Lore Theory Document: <b>${esc(b.doc)}</b></button>`;
      } else if (b.type === 'p') {
        const t = b.text;
        if (/^\s*•/.test(t)) {
          if (!inList) { h += '<ul class="bul">'; inList = true; }
          const sub = /^\s{2,}•/.test(t);
          h += `<li ${anchor}${sub ? ' style="margin-left:18px;list-style:circle"' : ''}>${esc(t.replace(/^\s*•\s*/, ''))}</li>`;
          return;
        }
        closeList();
        if (!t.trim()) { h += `<span ${anchor}></span>`; return; }
        if (b.go) { h += `<p ${anchor} class="golink"><a href="${esc(b.go)}">${esc(t)}</a></p>`; return; }
        if (t.startsWith('Made by')) return;
        const short = t.length < 60 && !/[.:]$/.test(t) && !/^\d/.test(t.trim()) ? true : /^\d+(\.\d+)*\.? [A-Z]/.test(t) && t.length < 80;
        if (short) h += `<h3 ${anchor}>${esc(t.replace(/^📖\s*/, ''))}</h3>`;
        else h += `<p ${anchor} class="${opts.noteClass || ''}">${esc(t)}</p>`;
      } else if (b.type === 'grp') {
        closeList();
        h += `<div ${anchor} class="mgrp"><b>${esc(b.text)}</b>${b.sub ? `<span>${esc(b.sub)}</span>` : ''}</div>`;
      } else if (b.type === 'table') {
        closeList();
        h += `<div ${anchor}>${table(b, opts)}</div>`;
      } else if (b.type === 'links') {
        closeList();
        h += `<div ${anchor} class="lk">${b.items.map(it => `<a class="lk-i" href="${esc(it.u)}" target="_blank" rel="noopener"><b>${esc(it.t)}</b>${it.d ? `<span>${esc(it.d)}</span>` : ''}</a>`).join('')}</div>`;
      } else if (b.type === 'cards') {
        closeList();
        h += `<div ${anchor} class="acards">${b.items.map(it => `<${it.href ? `a href="${esc(it.href)}"` : 'div'} class="ac">${it.img ? (it.bg ? `<div class="ac-pic" style="background-image:url(img/bg-${esc(it.bg)}.webp)"><img src="${esc(it.img)}" alt="${esc(it.name)}" loading="lazy"></div>` : `<img src="${esc(it.img)}" alt="${esc(it.name)}" loading="lazy">`) : `<div class="ac-noimg">No photo yet</div>`}<div class="ac-b"><div class="ac-h"><b>${esc(it.name)}</b><span class="ac-t">${esc(it.tag || '')}</span></div>${(it.stats || []).map(s => `<div class="ac-r"><span>${esc(s[0])}</span><b>${esc(s[1])}</b></div>`).join('')}${it.note ? `<div class="ac-n">${esc(it.note)}</div>` : ''}</div></${it.href ? 'a' : 'div'}>`).join('')}</div>${b.note ? `<p class="note">${esc(b.note)}</p>` : ''}`;
      } else if (b.type === 'uv') { closeList(); h += `<div class="uvbox"><div class="uv-lock"><b>▒▒ CLASSIFIED ▒▒</b><span>Something is written here in a layer you can't see. Some interfaces can read it.</span></div><div class="uv-in"><div class="uv-tag">UV LAYER // DECRYPTED BY AE INTERFACE</div>${blocks(b.blocks.filter(x => x.type !== 'infobox'), opts)}<div class="uv-grid">${blocks(b.blocks.filter(x => x.type === 'infobox'), opts)}</div></div></div>`;
      } else if (b.type === 'docread') { closeList(); DOCS[b.key] = b; h += `<div ${anchor} class="docread"><div class="docread-row"><div class="docread-i">📄</div><div class="docread-t"><b>${esc(b.title)}</b><span>${esc(b.by || '')}</span>${b.note ? `<em>${esc(b.note)}</em>` : ''}</div></div><button class="docread-b" data-docread="${esc(b.key)}">${esc(b.btn || 'Read here')}</button>${b.desc ? `<div class="docread-d">${esc(b.desc)}</div>` : ''}</div>`;
      } else if (b.type === 'aehint') { closeList(); h += `<div class="aehint"><div class="aehint-k">${esc(b.label)}</div><div class="aehint-t">${esc(b.text)}${b.link ? `<a class="aehint-l" href="${esc(b.link.u)}" target="_blank" rel="noopener">▶ ${esc(b.link.t)}</a>` : ''}</div><div class="aehint-s">${iconize(esc(b.status))}</div></div>`;
      } else if (b.type === 'infobox') {
        closeList();
        h += `<aside ${anchor} class="aebox${b.wide ? ' aebox-wide' : ''}"><div class="aebox-bar"><b>AE</b><span>${esc(b.title)}</span>${b.code ? `<i>${esc(b.code)}</i>` : ''}</div>${b.wide ? '<div class="aebox-l">' : ''}<a href="${esc(b.img)}" data-lbox class="aebox-img"><img src="${esc(b.img)}" alt="${esc(b.cap)}" loading="lazy"></a><div class="aebox-cap">${esc(b.cap)}</div>${b.wide ? '</div>' : ''}<dl>${b.rows.map(r => `<dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl></aside>`;
      } else if (b.type === 'tool') {
        closeList(); if (b.tool !== 'pounce') { TOOLQ.push(b);
        h += `<div ${anchor}><div class="mutcalc pcalc panel" id="tool-${esc(b.tool)}"></div></div>`; }
      } else if (b.type === 'icons') { closeList(); h += `<div ${anchor} class="icgrid">${b.items.map(it => `<figure class="ic"><img src="${it.src}" alt="${esc(it.t)}" loading="lazy"><figcaption>${esc(it.t)}</figcaption></figure>`).join('')}</div>${b.note ? `<p class="note">${esc(b.note)}</p>` : ''}`;
      } else if (b.type === 'gallery') {
        closeList();
        h += `<div ${anchor} class="gal${b.items.some(it => it.href) ? ' wide' : ''}">${b.items.map(it => `<figure class="gal-i">${it.href ? `<a href="${esc(it.href === 'self' ? it.src : it.href)}" data-lbox>` : ''}<img src="${CPACK && it.src.startsWith('img/concept/') ? '' : esc(it.src)}"${it.src.startsWith('img/concept/') ? ` data-concept="${esc(it.src.split('/').pop().slice(0, -5))}"` : ''} alt="${esc(it.name)}" loading="lazy">${it.href ? '</a>' : ''}<figcaption>${esc(it.name)}</figcaption></figure>`).join('')}</div>${b.note ? `<p class="note">${esc(b.note)}</p>` : ''}`;
      }
    });
    closeList();
    return uvText(h);
  }

  // ------------------------------------------------------------------ nav
  function setActive() {
    const hash = location.hash || '#/';
    { const sa = [...document.querySelectorAll('.side a')], ex = sa.some(x => x.getAttribute('href') === hash); sa.forEach(a => a.classList.toggle('on', ex ? a.getAttribute('href') === hash : a.getAttribute('href') === hash.split('?')[0])); const on = document.querySelector('.side a.on'); let dd = on && on.closest('details'); while (dd) { if (!dd.open) dd.open = true; dd = dd.parentElement && dd.parentElement.closest('details'); } }
    const on = document.querySelector('.side a.on');
    if (on && on.closest('.nav-sub')) { on.closest('.nav-sub').open = true; $('#navDinoTree').open = true; }
    $('#side').classList.remove('open');
  }
  $('#menuBtn').addEventListener('click', () => $('#side').classList.toggle('open'));

  window.SPDIET = {};
  load('species.json', 1).then(d => {
    d.species.forEach(s => { window.SPDIET[s.name] = s.playable ? dietClass(s.diet) : 'ai'; });
    const groups = [['carnivore', 'Carnivores'], ['herbivore', 'Herbivores'], ['omnivore', 'Omnivores'], ['ai', 'AI only']];
    $('#navDinos').innerHTML = groups.map(([k, label]) => {
      const l = d.species.filter(s => (s.playable ? dietClass(s.diet) : 'ai') === k).sort((a, b) => a.name.localeCompare(b.name));
      return `<details class="nav-sub" data-diet="${k}"><summary><span class="dot" style="background:${dietColor(k)}"></span>${label} <small>${l.length}</small></summary>` +
        l.map(s => `<a href="#/dino/${s.id}">${esc(s.name)}</a>`).join('') + '</details>';
    }).join('');
    setActive();
  });

  // ------------------------------------------------------------------ search
  const q = $('#q'), res = $('#results');
  let sIndex = null, sel = -1;
  q.addEventListener('focus', () => { if (!sIndex) load('index.json').then(d => { sIndex = d.search; if (q.value) doSearch(); }); });
  q.addEventListener('input', () => doSearch());
  q.addEventListener('keydown', e => {
    const items = [...res.querySelectorAll('a')];
    if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, items.length - 1); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); e.preventDefault(); }
    else if (e.key === 'Enter') { const a = items[sel >= 0 ? sel : 0]; if (a) { location.hash = a.getAttribute('href'); res.hidden = true; q.blur(); } return; }
    else if (e.key === 'Escape') { res.hidden = true; q.blur(); return; }
    items.forEach((a, i) => a.classList.toggle('sel', i === sel));
  });
  document.addEventListener('click', e => { if (!e.target.closest('.search')) res.hidden = true; });
  res.addEventListener('click', e => { if (e.target.closest('a')) { res.hidden = true; q.value = ''; } });
  function doSearch() {
    const v = q.value.trim().toLowerCase();
    sel = -1;
    if (!v) { res.hidden = true; return; }
    if (!sIndex) { res.hidden = false; res.innerHTML = '<div class="none">Loading…</div>'; return; }
    const words = v.split(/\s+/);
    const scored = [];
    for (const it of sIndex) {
      const hay = (it.t + ' ' + (it.d || '') + ' ' + it.k).toLowerCase();
      if (!words.every(w => hay.includes(w))) continue;
      let s = 0;
      const t = it.t.toLowerCase();
      if (t === v) s += 100; if (t.startsWith(v)) s += 40; if (t.includes(v)) s += 20;
      if (it.k === 'Dinosaur') s += 30;
      scored.push([s, it]);
      if (scored.length > 400) break;
    }
    scored.sort((a, b) => b[0] - a[0]);
    const top = scored.slice(0, 25);
    res.hidden = false;
    res.innerHTML = top.length ? top.map(([, it]) => `<a href="${it.h}${it.a != null ? '?b=' + it.a : ''}"><div class="k">${esc(it.k)}</div><div>${esc(it.t)}</div>${it.d && it.d !== it.t ? `<div class="d">${esc(it.d)}</div>` : ''}</a>`).join('')
      : '<div class="none">Nothing found.</div>';
  }


  // Status marks in the game's HUD style (hex + glyph) instead of emoji
  const MARK = {
    '✅': ['ok', '#66dde5', '<path d="M7.6 12.4l3 3 5.8-6.4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>', 'Verified'],
    '⚠️': ['warn', '#e8b84a', '<path d="M12 7v6" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="16.6" r="1.5" fill="currentColor"/>', 'Not tested'],
    '❓': ['unk', '#9fb3bd', '<path d="M9.6 9.6a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.2 1-1.2 1.9v.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="17" r="1.4" fill="currentColor"/>', 'Unknown'],
    '⭐': ['star', '#e8b84a', '<path d="M12 6.6l1.7 3.5 3.8.5-2.8 2.6.7 3.8L12 15.2 8.6 17l.7-3.8-2.8-2.6 3.8-.5z" fill="currentColor"/>', 'Important'],
    '↪️': ['used', '#66dde5', '<path d="M8 8v3.2a3 3 0 0 0 3 3h5.2M13.6 11.6l2.8 2.6-2.8 2.6" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>', 'Used by another attack'],
    '🚫': ['off', '#d0614a', '<circle cx="12" cy="12" r="4.6" fill="none" stroke="currentColor" stroke-width="2.1"/><path d="M8.8 15.2l6.4-6.4" stroke="currentColor" stroke-width="2.1"/>', 'Disabled or leftover'],
    '📖': ['info', '#66dde5', '<path d="M12 10.6v6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="7.6" r="1.5" fill="currentColor"/>', 'How to read'],
    '🟡': ['part', '#e8b84a', '<circle cx="12" cy="12" r="3.6" fill="currentColor"/>', 'Partly confirmed'],
    '🔍': ['look', '#9fb3bd', '<circle cx="11" cy="11" r="3.6" fill="none" stroke="currentColor" stroke-width="2.1"/><path d="M13.7 13.7l3 3" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/>', 'Needs checking'],
    '🧪': ['test', '#66dde5', '<path d="M10.2 6.8h3.6M11 7v4l-3.4 5.6c-.4.7.1 1.4.9 1.4h7c.8 0 1.3-.7.9-1.4L13 11V7" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>', 'Tested'],
    '🛡️': ['shield', '#66dde5', '<path d="M12 6.4l4.6 1.8v3.6c0 2.9-2 5-4.6 5.9-2.6-.9-4.6-3-4.6-5.9V8.2z" fill="currentColor"/>', 'Defense'],
  };
  const MARK_RE = /(✅|⚠️?|❓|⭐|↪️?|🚫|📖|🟡|🔍|🧪|🛡️?)/g;
  const markSvg = (e) => {
    const k = MARK[e] || MARK[e + '\uFE0F']; if (!k) return e;
    return `<svg class="mk mk-${k[0]}" style="color:${k[1]}" viewBox="0 0 24 24" role="img" aria-label="${k[3]}"><title>${k[3]}</title><polygon points="12,1.8 21,7 21,17 12,22.2 3,17 3,7" fill="${k[1]}" fill-opacity=".12" stroke="${k[1]}" stroke-width="1.4"/>${k[2]}</svg>`;
  };
  const iconize = (html) => html.replace(/(<[^>]*>)|([^<]+)/g, (m, tag, text) => tag ? tag : text.replace(MARK_RE, markSvg));


  // ------------------------------------------------------------------ UV layer: lore notes that only show with the AE interface
  const UVNOTES = {
    'dino/tyrannosaurus': [['TREX.10-S.001 // INTRUDER', 'The first Rex AE recorded using infrasound. Its low calls sent Omniraptors into rally and panic calls and made a Kentrosaurus family abandon an injured member. A hidden frame in the INTRUDER report maps four candidate genes (HOXA11-AS, FOXP2, NOTCH1, TBX1) for a possible "atavistic reactivation".'], ['TYR.12 family // BARON, BOOG, PEEPS', 'A frame hidden inside the Triceratops file: adult 006 [BARON] brings back a crippled young Triceratops so that 004 [BOOG] and 001 [PEEPS] can practise hunting on it.']],
    'dino/triceratops': [['TRIKE.032 // ATLAS and DUKE', 'Triceratops 2.1.5. After an infant died, 032 [ATLAS] started standing between his young DUKE and the water. No other Trike copied it, and AE marked the behaviour for replication. When ATLAS died, DUKE slept beside the body and later guarded it from scavengers.']],
    'dino/kentrosaurus': [['MUT-01-733 // REABSORPTION', 'Kentrosaurus 0.2.2 was given the Reabsorption mutation: it takes up water by standing or lying in it. The same mutation is already a live Generic mutation in the game files.'], ['KENT.12 // the injected group', 'Five were injected near the Pit (grid O-03). 003 and 004 died, 004 in a broken cage while an EIP Quetzalcoatlus kept staff away. 001 and MAE had a young one, SOLO, which carries no chip because it was born on the island.']],
    'dino/herrerasaurus': [['HRS.12-S.174 // AUGUSTUS', 'Herrerasaurus 0.1.2. The first one seen climbing trees. Every later Herrerasaurus was based on him, and he was moved to OLYMPUS and entombed.']],
    'dino/stegosaurus': [['STEG.12-S.012 // SALT', 'Stegosaurus 3.1.1 that patrols between salt licks in the north. It travelled with ATLAS\'s Triceratops family, then with DUKE, and became the centre of a mixed group AE calls the M-PAK.']],
    'dino/diabloceratops': [['DBL // TC-1393/1462', 'A hidden slide says the footage of Diabloceratops 0.1.2 comes only from trail cameras TC-1393 and TC-1462, mixed with satellite images. The raw footage stays in the archive.']],
    'dino/omniraptor': [['OMNI.12-051.788.004 // DAKOTA', 'An Omniraptor that answered INTRUDER\'s infrasound with rally and panic calls. Its ID carries parent numbers, so it was probably born on the island, not in a lab.']],
    'dino/deinosuchus': [['TCAM1835 // audio check', 'AE ran a sound analysis on a trail camera to rule out an earthquake, weather, humans or local animals as the cause of something strange. The same file holds real infrasound under 20 Hz.']],
    'page/mutations': [['MUT-01-733', 'Reabsorption first appears in AE\'s own records: a memo for Kentrosaurus 0.2.2, file USGX-7574-C368. In the lore, mutations are injected, not random.', { mut: 'Reabsorption' }]],
    'page/migration-zones': [['GUTS // service tunnels', 'Monorail bases and GUTS tunnel ceilings are already placed in the Gateway map files. In the ERRANT-291 leak a worker dies after leaving "GUTS Access" towards OLYMPUS.']],
    'page/migration': [['L1 1575.42 MHz', 'AE\'s chip tracking screen runs on 1575.42 MHz, the real GPS L1 frequency. Every injected animal carries a chip, and the screen marks dead ones in red.']],
    'page/aging': [['ENTOMB // OLYMPUS', 'In the lore, AUGUSTUS was "moved to OLYMPUS and entombed". The game\'s Entomb system may be named after what AE does with its best specimens.']],
    'page/upcoming': [['EIP QUETZALCOATLUS', 'A site directive by J. Hughes: four Quetzalcoatlus, one of them an EIP, were released outside the dome. Staff stay indoors unless none is within 2 km. Their calls sound like creaking branches.']],
  };
  function uvLock() { return '<div class="uv-lock"><b>▒▒ CLASSIFIED ▒▒</b><span>Something is written here in a layer you can\'t see. Some interfaces can read it.</span></div>'; }
  try { if (localStorage.getItem('uv-lore') === 'off') document.body.classList.add('uv-hide'); } catch (e) {}
  document.addEventListener('click', e => {
    const t = e.target.closest('.uv-tgl'); if (!t) return;
    const off = document.body.classList.toggle('uv-hide');
    try { localStorage.setItem('uv-lore', off ? 'off' : 'on'); } catch (er) {}
  });
  function uvDrawer(list) {
    let d = document.getElementById('uvDrawer');
    if (!d) {
      d = document.createElement('aside'); d.id = 'uvDrawer'; d.className = 'uv-drawer'; d.setAttribute('aria-label', 'Decrypted UV records');
      document.body.appendChild(d);
      document.addEventListener('keydown', e => { if (e.key === 'Escape') d.classList.remove('open'); });
      document.addEventListener('click', e => { if (d.classList.contains('open') && !d.contains(e.target) && !e.target.closest('.uv-strip-on')) d.classList.remove('open'); });
    }
    d.innerHTML = `<button class="uv-x" type="button" aria-label="Close">×</button><div class="uv-tag">UV LAYER // DECRYPTED BY AE INTERFACE</div>${list.map(n => `<div class="uv-note"><b>${esc(n[0])}</b><p>${esc(n[1])}</p></div>`).join('')}`;
    d.querySelector('.uv-x').addEventListener('click', () => d.classList.remove('open'));
    requestAnimationFrame(() => d.classList.add('open'));
  }
  window.addEventListener('hashchange', () => { const d = document.getElementById('uvDrawer'); if (d) d.classList.remove('open'); });
  function placeUV(parts) {
    const key = parts.slice(0, 2).join('/');
    const list = UVNOTES[key]; if (!list) return;
    const box = document.createElement('div'); box.className = 'uv-spot';
    box.innerHTML = `<div class="uv-strip-off">▒▒ CLASSIFIED ▒▒</div><button class="uv-strip-on" type="button">◈ UV SIGNAL DETECTED <span>${list.length} record${list.length > 1 ? 's' : ''} · click to decrypt</span></button>`;
    box.querySelector('button').addEventListener('click', () => uvDrawer(list));
    const heads = [...app.querySelectorAll('h2')].filter(h => !h.closest('.uvbox') && h.offsetParent !== null);
    let seed = 0; for (const c of key) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
    const inMut = list[0][2] && list[0][2].mut ? [...app.querySelectorAll('.mut h4')].find(h => h.textContent.trim() === list[0][2].mut) : null;
    if (inMut) { box.classList.add('uv-mini'); box.querySelector('.uv-strip-off').textContent = '▒ CLASSIFIED ▒'; box.querySelector('button').innerHTML = '◈ UV SIGNAL <span>decrypt</span>'; { const card = inMut.closest('.mut'), v = card.querySelector('.mut-vals, .flag'); if (v) v.before(box); else card.appendChild(box); } return; }
    const hero = app.querySelector('.dhero');
    if (key.startsWith('dino/') && hero) { const after = hero.nextElementSibling && hero.nextElementSibling.matches('.dstats, .tiles, .dtiles') ? hero.nextElementSibling : hero; after.after(box); }
    else if (heads.length >= 2) { const i = 1 + seed % Math.max(1, heads.length - 1); const hd = heads[Math.min(i, heads.length - 1)]; const par = hd.parentElement; const tgt = par && par !== app && /flex|grid/.test(getComputedStyle(par).display) && par.children.length <= 4 ? par : hd; tgt.before(box); }
    else app.appendChild(box);
  }

  // ------------------------------------------------------------------ routes
  function route() {
    tblId = 0;
    document.querySelectorAll('style[id^="hc-"]').forEach(s => s.remove());
    const h = (location.hash || '#/').slice(1);
    const [path, query] = h.split('?');
    const parts = path.split('/').filter(Boolean);
    const params = new URLSearchParams(query || '');
    setActive();
    { const dk = document.getElementById('dock'); if (dk) dk.innerHTML = ''; }
    app.classList.remove('wide');
    window.scrollTo(0, 0);
    const run = route._run = (route._run || 0) + 1; // a slow page must not overwrite the one opened after it
    LD.list = [];
    let p;
    if (!parts.length) p = home();
    else if (parts[0] === 'dinos') p = dinos();
    else if (parts[0] === 'compare') p = compare();
    else if (parts[0] === 'dino') p = dino(parts[1]);
    else if (parts[0] === 'page' && parts[1] === 'map') p = mapPage();
    else if (parts[0] === 'page') p = page(parts[1]);
    else p = Promise.resolve('<h1>Not found</h1>');
    document.body.classList.toggle('mapmode', parts[0] === 'page' && parts[1] === 'map');
    document.body.classList.toggle('aelore', parts[0] === 'page' && parts[1] === 'lore');
    if (parts[0] === 'page' && parts[1] === 'lore' && window.__aeGlobe) window.__aeGlobe();
    clearTimeout(route._vt);
    if (parts[0] === 'page' && parts[1] === 'lore') route._vt = setTimeout(() => { const l = document.querySelector('.aehint-l'); if (l) l.classList.add('show'); }, 120000);
    // the loading screen only shows when the data is not here almost at once
    clearTimeout(route._lt);
    route._lt = setTimeout(() => { if (!app.querySelector('.aeload')) app.innerHTML = LDHTML; ldDraw(); }, 180);
    p.then(html => {
      if (run !== route._run) return;
      clearTimeout(route._lt); LD.list = null;
      app.innerHTML = iconize(html);
      wireTables(app);
      wireMapZoom(app);
      fillConcept(app);
      placeUV(parts);
      if (app._after) { const f = app._after; app._after = null; f(); }
      if (!(parts[0] === 'page' && parts[1] === 'lore')) secFold(app);
      if (!route._warm) { route._warm = 1; setTimeout(warmAll, 1500); }
      const b = params.get('b');
      if (b) { const el = document.getElementById('b' + b); if (el) { el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); el.classList.add('hl'); } }
    }).catch(err => { if (run !== route._run) return; clearTimeout(route._lt); LD.list = null; app.innerHTML = `<h1>Could not load</h1><p class="note">${esc(err.message)}</p>`; });
  }
  // own Back: the page runs inside a frame where the browser history is not reliable
  const navStack = [location.hash || '#/'];
  let goingBack = false;
  window.addEventListener('hashchange', () => {
    const h = location.hash || '#/';
    if (goingBack) goingBack = false;
    else if (navStack[navStack.length - 1] !== h) navStack.push(h);
    route();
  });
  $('#backBtn').addEventListener('click', () => {
    if (navStack.length > 1) { navStack.pop(); goingBack = true; location.hash = navStack[navStack.length - 1]; }
    else if ((location.hash || '#/') !== '#/') { location.hash = '#/'; }
  });


  // ------------------------------------------------------------------ AE notice: shown once per notice version, after the loading screen
  (() => {
    const KEY = 'aeNotice:2';
    try { if (localStorage.getItem(KEY)) return; } catch (e) {}
    const show = () => {
      const o = document.createElement('div'); o.className = 'aen'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
      o.innerHTML = `<div class="aen-box"><div class="aen-h">APOLLO ENGINEERING <span>// NOTICE</span></div><div class="aen-sub">THE ISLE DATABASE · DATA BUILD 0.22.198</div>
        <ul class="aen-l"><li>This is a <b>fan made</b> project, made for fun. It is not meant to replace or compete with other guides and wikis, go and use them too.</li>
        <li>It is mainly for me, my friends and anyone who wants to learn more about how the game really works.</li>
        <li>Please keep it a <b>small project</b>: share it with friends, but not widely. I run it for free and do not want to pay for a server.</li>
        <li>Please do not copy my code, data or other content to other sites or projects without asking me first.</li>
        <li>The archive is still being built, numbers and pages can change. Found a bug or something unclear? Tell <b>Sniex</b> on Discord (<b>sni.ex</b>).</li>
        <li>Values come from the game files and my own tests. Not affiliated with Afterthought.</li></ul>
        <button type="button" class="aen-ok">[ ACKNOWLEDGE ]</button></div>`;
      const close = () => { try { localStorage.setItem(KEY, '1'); } catch (e) {} o.classList.add('out'); setTimeout(() => o.remove(), 250); document.removeEventListener('keydown', esc2); };
      const esc2 = e => { if (e.key === 'Escape' || e.key === 'Enter') close(); };
      o.querySelector('.aen-ok').onclick = close; o.addEventListener('click', e => { if (e.target === o) close(); });
      document.addEventListener('keydown', esc2);
      document.body.appendChild(o); setTimeout(() => o.querySelector('.aen-ok').focus(), 50);
    };
    let n = 0; const wait = () => { if (document.querySelector('.aeload') && n++ < 60) return setTimeout(wait, 300); setTimeout(show, 400); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wait); else wait();
  })();
  // ------------------------------------------------------------------ cards
  const DIETS = [['carnivore', 'Carnivores'], ['herbivore', 'Herbivores'], ['omnivore', 'Omnivores'], ['ai', 'AI only']];
  const dietOf = (s) => s.playable ? dietClass(s.diet) : 'ai';
  let wMode = 'both';
  try { const m = localStorage.getItem('w-mode'); if (m === 'adult' || m === 'prime') wMode = m; } catch (e) {}
  const setW = () => { document.body.classList.toggle('w-adult', wMode === 'adult'); document.body.classList.toggle('w-prime', wMode === 'prime'); document.body.classList.toggle('w-both', wMode === 'both'); };
  setW();
  document.addEventListener('click', e => {
    const b = e.target.closest('.wswitch button[data-w]'); if (!b) return;
    wMode = b.dataset.w; try { localStorage.setItem('w-mode', wMode); } catch (er) {}
    setW();
    document.querySelectorAll('.wswitch button[data-w]').forEach(x => x.classList.toggle('on', x.dataset.w === wMode));
  });

  // card background by habitat first, then diet
  const bgFor = (name, terrain, diet, playable) => {
    if (terrain === 'volant' || name === 'Pterodactylus') return 'slate';
    if (name === 'Compsognathus') return 'red';
    if (name === 'Psittacosaurus') return 'green';
    if (terrain === 'amphibious') return 'teal';
    if (!playable) return 'blue';
    return { carnivore: 'red', herbivore: 'green', omnivore: 'sand' }[dietClass(diet)] || 'blue';
  };
  const dietLabel = (s) => s.playable ? s.diet : 'AI only';
  const flipIcon = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/></svg>';

  // ------------------------------------------------------------------ controls: which key does what (data/controls.json)
  let CTL = {};
  const loadCtl = () => load('species.json').then(d => { CTL = d.controls || {}; }).catch(() => {});
  const keycaps = t => esc(t).replace(/\[([^\]]+)\]/g, '<kbd>$1</kbd>');
  const cardCtl = id => { const l = (CTL[id] || []).filter(r => r[4]); return l.length ? `<div class="fc-ctl">${l.map(r => `<span>${keycaps(r[0].replace(/^Hold |, release$|, then.*$|hold | x3/gi, ''))} ${esc(r[4])}</span>`).join('')}</div>` : ''; };
  const ctlPanel = id => { const l = CTL[id]; return l ? `<div class="fsec fsec-ctl"><h2>Controls</h2><div class="panel scard ctl">${l.map(r => `<div class="ctl-r"><div class="ctl-k">${keycaps(r[0])}</div><div><b>${esc(r[2])}</b>${r[1] ? `<i>${esc(r[1])}</i>` : ''}${r[3] ? `<p>${keycaps(r[3])}</p>` : ''}</div></div>`).join('')}</div></div>` : ''; };

  function speciesCard(s) {
    const g = s.glance, a = s.aging;
    const c = dietColor(dietOf(s) === 'ai' ? 'ai' : s.diet);
    const top = `<div class="fc-top"><h4 style="--n:${s.name.length}">${esc(s.name)}</h4><small>${esc(dietLabel(s))}${s.group ? ' · group of ' + esc(s.group) : ''}</small></div>`;
    const flipBtn = (back) => `<button class="fc-flip" data-flip aria-label="${back ? 'Show picture' : 'Show stats'}">${flipIcon}</button>`;
    const growth = s.growthTime ? hm(num(s.growthTime) * 60) : '–';
    const pic = s.img ? `<img class="cut" src="${esc(s.img.replace('.webp', '-adult.webp'))}" alt="${esc(s.name)}" loading="lazy" onerror="this.onerror=null;this.src='${esc(s.img)}';this.className=''">` : '<span class="ph">Photo coming soon</span>';
    const front = `<div class="fc-face fc-front" data-go="${s.id}">${top}${flipBtn(false)}
      <div class="fc-pic" style="background-image:url(img/bg-${bgFor(s.name, s.terrain, s.diet, s.playable)}.webp)">${pic}</div>
      <div class="fc-basic">
        ${g['HP Prime 100 %'] ? `<div class="wv-both"><span>Weight <em class="wl-n">kg</em></span><b class="gold">${esc(g['HP Prime 100 %'])} <small><em class="wl-l">kg Prime</em><em class="wl-s">P</em></small></b><b>${esc(g['HP / Weight / Blood adult'] || '–')} <small><em class="wl-l">kg Adult</em><em class="wl-s">A</em></small></b></div><div class="wv-prime"><span class="gold">Prime weight</span><b class="gold">${esc(g['HP Prime 100 %'])} kg</b></div>` : ''}<div class="${g['HP Prime 100 %'] ? 'wv-adult' : ''}"><span>Adult weight</span><b>${esc(g['HP / Weight / Blood adult'] || '–')} kg</b></div>
        <div><span>Full growth</span><b>${growth}</b></div>
        <div><span>Sprint</span><b>${esc(g['Sprint'] || '–')} km/h</b></div>
        <div><span>${s.ability ? 'Ability' : 'Habitat'}</span><b class="cap">${esc(s.ability || s.terrain || '–')}</b></div>
        <div><span>Bite</span><b>${esc(g['Bite'] || '–')}</b></div>
        <div><span>Trot</span><b>${esc(g['Trot'] || '–')} km/h</b></div>
      </div>${cardCtl(s.id)}</div>`;
    const mins = t => { const m = /(\d+)h\s*(\d+)m/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; };
    const dur = m => m == null ? '–' : (Math.floor(m / 60) ? Math.floor(m / 60) + 'h ' : '') + String(m % 60).padStart(2, '0') + 'm';
    const n0 = v => num(v), f = (v, d) => isFinite(v) ? fmt(v, d) : '–';
    const bite = n0(g['Bite']);
    const rows = [];
    if (a) {
      const P = a.prime, F = a.frail;
      rows.push(['Bite', g['Bite'] || '–', '', isFinite(bite) ? [f(bite * n0(P.attack[0]), 0), f(bite * n0(P.attack[1]), 0)] : null, isFinite(bite) ? [f(bite * n0(F.attack[0]), 0), f(bite * n0(F.attack[1]), 0)] : null]);
      rows.push(['Sprint', g['Sprint'] || '–', 'km/h', P.sprint, F.sprint]);
      rows.push(['HP / weight', g['HP / Weight / Blood adult'] || '–', 'kg', P.hp, F.hp]);
    } else {
      rows.push(['Bite', g['Bite'] || '–', '', null, null], ['Sprint', g['Sprint'] || '–', 'km/h', null, null], ['HP / weight', g['HP / Weight / Blood adult'] || '–', 'kg', null, null]);
    }
    const srow = ([lab, val, unit, p, fr]) => `<div class="bk-s"><div class="bk-h"><span>${lab}</span><b>${esc(val)}${unit ? ` <small>${unit}</small>` : ''}</b></div>${p ? `<i class="bk-p">Prime <b>${esc(p[0])}</b> → ${esc(p[1])}</i>` : ''}${fr ? `<i class="bk-f">Frail <b>${esc(fr[0])}</b> → ${esc(fr[1])}</i>` : ''}</div>`;
    const elder = (k, lab) => { const e = a && a[k]; if (!e) return ''; const h = mins(e.hold), l = mins(e.lowest); return `<div class="bk-e bk-e-${k}"><span>${lab}</span><b>Holds ${esc(e.hold)}</b><i title="Lowest point ${esc(e.lowest)} after 100 %">decays ${dur(l != null && h != null ? l - h : null)}</i></div>`; };
    const back = `<div class="fc-face fc-back" data-go="${s.id}">${top}${flipBtn(true)}
      <div class="bk">
        ${rows.map(srow).join('')}
        ${a ? `<div class="bk-el">${elder('prime', 'Elder Prime')}${elder('frail', 'Elder Frail')}</div>` : ''}
        <div class="bk-ch"><span>Starves in <b>${esc(s.food || '–')}${s.food ? ' min' : ''}</b></span><span>Thirsty in <b>${esc(s.water || '–')}${s.water ? ' min' : ''}</b></span></div>
      </div>
      <div class="fc-foot"><span>Growth <b>${growth}</b></span><span>Eggs <b>${esc(s.eggs || '–')}</b></span><span>Group <b>${esc(s.group || '–')}</b></span></div></div>`;
    return `<div class="fc" style="--c:${c}"><div class="fc-in">${front}${back}</div></div>`;
  }

  function wireCards(root) {
    root.querySelectorAll('.fc').forEach(card => {
      card.addEventListener('click', e => {
        if (e.target.closest('[data-flip]')) { e.stopPropagation(); card.classList.toggle('flip'); if (innerWidth <= 640) setTimeout(() => card.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 80); return; }
        const go = e.target.closest('[data-go]');
        if (go) location.hash = '#/dino/' + go.dataset.go;
      });
      card.addEventListener('contextmenu', e => { e.preventDefault(); card.classList.toggle('flip'); });
    });
  }

  const WSWITCH = () => `<div class="wswitch"><span>Weight on the cards</span><div class="seg"><button data-w="both" class="${wMode === 'both' ? 'on' : ''}">Both</button><button data-w="prime" class="${wMode === 'prime' ? 'on' : ''}">Prime</button><button data-w="adult" class="${wMode === 'adult' ? 'on' : ''}">Adult</button></div><small>Prime is the strongest elder at 100 %. Adult is the weight when growth reaches 100 %.</small></div>`;
  function dietSections(list) {
    let gm = 'diet'; try { gm = localStorage.getItem('cardGroup') || 'diet'; } catch (e) {}
    const wOf = s => num(s.glance && s.glance['HP / Weight / Blood adult']) || 0;
    const TIERS = [['apex', 'Apex', '#e0a84a', 'Adults of 5,000 kg or more'], ['mid', 'Mid tier', '#7fd6e0', 'Adults from 500 to 5,000 kg'], ['small', 'Small', '#9fb4bd', 'Adults under 500 kg'], ['ai', 'AI animals', '#888', 'Not playable']];
    const tierOf = s => !s.playable ? 'ai' : wOf(s) >= 5000 ? 'apex' : wOf(s) >= 500 ? 'mid' : 'small';
    const sw = `<div class="gsw" id="gsw"><span>Group by</span><div class="seg"><button data-g="diet" class="${gm === 'diet' ? 'on' : ''}">Diet</button><button data-g="size" class="${gm === 'size' ? 'on' : ''}">Size</button></div></div>`;
    const byDiet = DIETS.map(([k, label]) => {
      const l = list.filter(s => dietOf(s) === k);
      if (!l.length) return '';
      return `<div class="diet-head" style="--c:${dietColor(k)}"><h2>${label}</h2><span>${l.length} species</span></div><div class="grid">${l.map(speciesCard).join('')}</div>`;
    }).join('');
    const bySize = TIERS.map(([k, label, c, sub]) => {
      const l = list.filter(s => tierOf(s) === k).sort((a, b) => wOf(b) - wOf(a));
      if (!l.length) return '';
      return `<div class="diet-head" style="--c:${c}"><h2>${label}</h2><span>${l.length} species · ${sub}</span></div><div class="grid">${l.map(speciesCard).join('')}</div>`;
    }).join('');
    setTimeout(() => { const g = document.getElementById('gsw'); if (!g || g.dataset.w) return; g.dataset.w = 1; g.querySelectorAll('button').forEach(b => b.onclick = () => { try { localStorage.setItem('cardGroup', b.dataset.g); } catch (e) {} g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); document.querySelectorAll('[data-grp]').forEach(x => { x.hidden = x.dataset.grp !== b.dataset.g; }); }); }, 0);
    return WSWITCH() + sw + `<div data-grp="diet"${gm === 'diet' ? '' : ' hidden'}>${byDiet}</div><div data-grp="size"${gm === 'size' ? '' : ' hidden'}>${bySize}</div>`;
  }

  // ------------------------------------------------------------------ home
  function home() {
    return loadCtl().then(() => load('species.json')).then(d => {
      const n = d.species.length, pl = d.species.filter(s => s.playable).length;
      let mode = 'starter'; try { mode = localStorage.getItem('homeMode') || 'starter'; } catch (e) {}
      app._after = () => {
        wireCards(app);
        // "What do you like?" quiz: our own scoring from diet, group size, sprint speed, play role and how easy the species is (not from the game)
        const QD = { tenontosaurus: ['h', 8, 40.7, 'defend', 0], maiasaura: ['h', 10, 42.3, 'defend', 1], gallimimus: ['o', 10, 46.8, 'explore', 0], austroraptor: ['c', 8, 48.1, 'explore', 0], beipiaosaurus: ['o', 10, 32, 'explore', 0], hypsilophodon: ['h', 10, 39.6, 'explore', 0],
          triceratops: ['h', 4, 23.4, 'defend', 2], stegosaurus: ['h', 5, 29.1, 'defend', 2], diabloceratops: ['h', 6, 34.2, 'defend', 1], kentrosaurus: ['h', 5, 35.1, 'defend', 1], pachycephalosaurus: ['h', 8, 44.7, 'defend', 1], dryosaurus: ['h', 10, 45, 'explore', 0], oviraptor: ['o', 10, 44.6, 'explore', 1], pteranodon: ['c', 6, 37.8, 'explore', 1], baryonyx: ['c', 4, 35, 'hunt', 1], omniraptor: ['c', 8, 46.8, 'hunt', 1], carnotaurus: ['c', 3, 49.5, 'hunt', 1], ceratosaurus: ['c', 5, 40.3, 'hunt', 0],
          tyrannosaurus: ['c', 2, 31.5, 'hunt', 2], allosaurus: ['c', 3, 39.8, 'hunt', 2], dilophosaurus: ['c', 4, 47.5, 'hunt', 2], herrerasaurus: ['c', 10, 45, 'hunt', 1], troodon: ['c', 10, 45, 'hunt', 2], deinosuchus: ['c', 2, 18, 'hunt', 2] };
        const QA = {}; try { Object.assign(QA, JSON.parse(localStorage.getItem('quizA') || '{}')); } catch (e) {}
        const qbox = app.querySelector('#hquiz');
        const qrun = () => {
          if (!qbox) return;
          qbox.querySelectorAll('[data-q]').forEach(g => g.querySelectorAll('button').forEach(b => b.classList.toggle('on', QA[g.dataset.q] === b.dataset.v)));
          const out = qbox.querySelector('#hqout'), done = Object.keys(QA).length;
          if (done < 2) { out.innerHTML = `<p class="note">Answer at least two questions and we suggest three dinosaurs.</p>`; return; }
          const res = Object.entries(QD).map(([id, [di, gr, sp, role, tier]]) => {
            let sc = 0; const why = [];
            if (QA.who === 'solo') { if (gr <= 4) { sc += 1; why.push('fine on its own'); } }
            if (QA.who === 'few') { if (gr >= 3 && gr <= 6) { sc += 2; why.push('groups of ' + gr); } else if (gr > 6) sc += 1; }
            if (QA.who === 'many') { if (gr >= 8) { sc += 2; why.push('groups up to ' + gr); } else if (gr < 4) sc -= 2; }
            if (QA.want) { if (role === QA.want) { sc += 3; why.push(role === 'explore' ? 'made for exploring' : role === 'defend' ? 'can fight back' : 'a hunter'); } else if (QA.want === 'defend' && role === 'hunt' && di !== 'h') sc += 0; else sc -= 1; }
            if (QA.pace === 'fast') { if (sp >= 44) { sc += 2; why.push('sprints ' + sp + ' km/h'); } else if (sp < 35) sc -= 2; }
            if (QA.pace === 'slow') { if (sp < 40) { sc += 2; why.push('slower and steadier'); } else if (sp >= 46) sc -= 1; }
            if (QA.food === 'plants') { if (di === 'h' || di === 'o') { sc += di === 'h' ? 2 : 1; why.push(di === 'h' ? 'eats plants' : 'eats plants and meat'); } else sc -= 3; }
            if (QA.food === 'meat') { if (di === 'c' || di === 'o') { sc += di === 'c' ? 2 : 1; why.push(di === 'c' ? 'eats meat' : 'eats meat and plants'); } else sc -= 3; }
            if (QA.exp === 'new') { sc += [2, 0, -3][tier]; if (tier === 0) why.push('easy to start with'); }
            if (QA.exp === 'some') sc += [1, 1, -1][tier];
            if (QA.exp === 'lots') { sc += [-1, 1, 2][tier]; if (tier === 2) why.push(id === 'triceratops' ? 'long, risky growth but a tank as an adult' : id === 'stegosaurus' ? 'the best first apex' : 'a real challenge'); }
            return { id, sc, why };
          }).sort((a, b) => b.sc - a.sc).slice(0, 3);
          const nm = id => id[0].toUpperCase() + id.slice(1);
          out.innerHTML = `<b class="hq-t">Try these</b><div class="hq-res">${res.map(r => `<a href="#/dino/${r.id}"><img src="img/dinos/${r.id}.webp" alt="" loading="lazy"><span><b>${nm(r.id)}</b><i>${esc((r.why.slice(0, 3).join(', ') || 'a good all round pick').replace(/^./, c => c.toUpperCase()))}</i></span></a>`).join('')}</div><button class="btn hq-reset" id="hqreset">Start again</button>`;
          const rb = out.querySelector('#hqreset'); if (rb) rb.onclick = () => { Object.keys(QA).forEach(k => delete QA[k]); try { localStorage.removeItem('quizA'); } catch (e) {} qrun(); };
        };
        if (qbox) { qbox.querySelectorAll('[data-q]').forEach(g => g.querySelectorAll('button').forEach(b => b.onclick = () => { QA[g.dataset.q] = b.dataset.v; try { localStorage.setItem('quizA', JSON.stringify(QA)); } catch (e) {} qrun(); })); qrun(); }
        app.querySelectorAll('#hmode button').forEach(b => b.onclick = () => {
          mode = b.dataset.m; try { localStorage.setItem('homeMode', mode); } catch (e) {}
          app.querySelectorAll('#hmode button').forEach(x => x.classList.toggle('on', x === b));
          app.querySelectorAll('[data-hm]').forEach(x => { x.hidden = x.dataset.hm !== mode; });
        });
      };
      const tip = (ic, t, d, h, l) => `<a class="hm-tip" href="${h}"><span class="hm-ic">${ic}</span><b>${t}</b><span>${d}</span><em>${l} →</em></a>`;
      const tool = (t, d, h) => `<a class="hm-tool" href="${h}"><b>${t}</b><span>${d}</span></a>`;
      const NEWS = [['28 Dec', 'Fight planner: fight any dinosaur, pounce and grapple in one tool', '#/page/mechanics?b=7'], ['28 Dec', 'What is saved on relog, bush regrowth, AI and fish spawning', '#/page/mechanics?b=124'], ['28 Dec', 'How species migration and your own zone switch', '#/page/migration?b=9'], ['28 Dec', 'Weather: what you can and cannot predict', '#/page/mechanics?b=106']];
      return `<section class="hero">
        <div>
          <img class="hero-wordmark" src="img/logo-wide.png" alt="The Isle Database">
          <h1>Every number behind The Isle Evrima</h1>
          <p>Stats for every dinosaur at every growth stage, attacks, mutations, elder aging and migration. Taken from the game files and checked on a test server, including content the game doesn't use yet.</p>
          <div class="stats-strip">
            <div><b>${pl}</b><span>playable species</span></div>
            <div><b>${n - pl}</b><span>AI species</span></div>
            <div><b>41</b><span>mutations</span></div>
            <div><b>0.22.198</b><span>game version</span></div>
          </div>
        </div>
        <div class="hero-sil" aria-hidden="true">${['human', 'hatchling', 'juvenile', 'subadult', 'adult'].map(n => `<img src="img/sil/tyrannosaurus-${n}.png" class="${n === 'adult' ? 'on' : n === 'human' ? 'hum' : ''}" alt="">`).join('')}</div>
      </section>
      <div class="hm-switch" id="hmode"><button data-m="starter" class="${mode === 'starter' ? 'on' : ''}"><b>Starter</b><span>New to Evrima? Start here</span></button><button data-m="advanced" class="${mode === 'advanced' ? 'on' : ''}"><b>Advanced</b><span>Tools and deep game data</span></button></div>
      <section data-hm="starter"${mode === 'starter' ? '' : ' hidden'}>
        <h2 class="hm-h">What to focus on first</h2>
        <a class="hm-feat" href="#/page/aging"><span class="hm-ic">${hexIcon('clock')}</span><div><b>Plan your Prime elder before 75 % growth</b><span>Tick any 5 of the 10 conditions before you reach 75 %, or your dinosaur becomes a Frail elder with weaker stats for good. Three of them come for free, so most players need only 2 more, like visiting a sanctuary as a juvenile or keeping a perfect diet. The checklist saves your progress.</span><em>Open the Prime checklist →</em></div></a>
        <div class="hm-tips">
          ${tip(hexIcon('tooth'), 'Eat and drink', 'One bite fills 5 % of your hunger. Keep your α, β and γ nutrients up: each one boosts a kind of healing.', '#/page/food', 'Food and diet')}
          ${tip(hexIcon('heart'), 'Rest to heal', 'Lying down heals and refills stamina, and it gets stronger the longer you stay down.', '#/page/mechanics?b=53', 'Resting')}
          ${tip(hexIcon('claw'), 'Stop the bleeding', 'One wound bleeds about 75 s at full stats and longer when you are weak. Running makes it worse.', '#/page/mechanics?b=19', 'Bleeding')}
          ${tip(hexIcon('speed'), 'Protect your legs', 'Falls and some attacks break bones. Broken legs make you slow, so do not jump off high places.', '#/page/mechanics?b=24', 'Fractures')}
          ${tip(hexIcon('pack'), 'Follow your migration zone', 'Your own zone lasts up to an hour. Species migrations call your whole species to one place.', '#/page/migration', 'Migration')}
          ${tip(hexIcon('eye'), 'Sniff', 'Sniffing shows food, water, tracks and zones up to 350 m away, half that while moving.', '#/page/mechanics?b=95', 'Scent')}
          ${tip(hexIcon('egg'), 'Grow up', 'Each 25 % stage takes its own time. The growth calculator on your dinosaur page shows the time left.', '#/page/mechanics?b=74', 'Growth')}
          ${tip(hexIcon('dna'), 'Choose mutations', 'The mutation guide on every dinosaur page tells you which ones to take first.', '#/page/mutations', 'Mutations')}
        </div>
        <h2 class="hm-h">Choose your first dinosaur</h2>
        <p class="note">🟡 Our recommendation (hover a dinosaur for why; in each row the easier ones are on the left and the harder ones on the right), not a value from the game. Start with an easy herbivore to learn eating, drinking, migration, resting and bleeding. Plants are everywhere, so you can focus on surviving. Then try a carnivore that hunts in a group, like Omniraptor or Carnotaurus.</p>
        <div class="hm-diff">${[
          ['easy', '<svg class="mk hm-tb2" viewBox="0 0 24 24" aria-hidden="true"><polygon points="12,1.8 21,7 21,17 12,22.2 3,17 3,7" fill="#8cc66a" fill-opacity=".12" stroke="#8cc66a" stroke-width="1.4"/></svg>Easy', [['tenontosaurus', 'Plants everywhere, groups up to 8, tail and kick to fight back'], ['gallimimus', 'Fast omnivore, herds up to 10, outruns most threats'], ['austroraptor', 'Fishes, so food is easy. Fun to explore with, weak in PvP'], ['beipiaosaurus', 'Fishes and forages, easy to feed, fun to explore with'], ['hypsilophodon', 'Tiny and easy to feed, great for exploring, avoid fights'], ['dryosaurus', 'Easy to play, fast and agile, and few players pick it'], ['ceratosaurus', 'Eats almost anything, even rotten meat and bones, and bones fill all three nutrients']], 'Easy to feed and to survive. Small ones are made for travelling and exploring, not for fighting'],
          ['med', '<svg class="mk hm-tb2" viewBox="0 0 24 24" aria-hidden="true"><polygon points="12,1.8 21,7 21,17 12,22.2 3,17 3,7" fill="#e8b84a" fill-opacity=".12" stroke="#e8b84a" stroke-width="1.4"/></svg>Medium', [['diabloceratops', 'Tough herbivore, needs good timing'], ['kentrosaurus', 'Spikes hurt attackers, positioning matters'], ['pachycephalosaurus', 'Headbutt fighter, learn the charge'], ['oviraptor', 'Omnivore, steals eggs, small'], ['pteranodon', 'Fishes and flies, great for exploring the map, rarely hunts players'], ['baryonyx', 'Fishes and hunts, its biggest danger is Deinosuchus'], ['omniraptor', 'Pack hunter, first carnivore to try'], ['carnotaurus', 'Fast charger, good first big carnivore'], ['maiasaura', 'Grows fast (about 7 h), and you do not need all of its attacks to fight back'], ['herrerasaurus', 'Jumps on prey from above. Needs its own play style and suits patient players who wait for prey']], 'Can defend themselves and even kill a carnivore, but are not apex'],
          ['hard', '<svg class="mk hm-tb2" viewBox="0 0 24 24" aria-hidden="true"><polygon points="12,1.8 21,7 21,17 12,22.2 3,17 3,7" fill="#e07272" fill-opacity=".12" stroke="#e07272" stroke-width="1.4"/></svg>Hard', [['stegosaurus', 'The best pick for your first apex, but you must learn the power swing and survive a long growth'], ['triceratops', 'Over 29 h to fully grow, and until about 40 % almost anything kills it'], ['tyrannosaurus', 'Groups of 2 at most, long growth, everyone hunts you'], ['allosaurus', 'Ambush hunter, needs practice'], ['dilophosaurus', 'Spit and hallucination to learn'], ['troodon', 'Tiny, venom, night play'], ['deinosuchus', 'Water ambush, slow on land']], 'Long and risky growth, need hunting, PvP skill or a special play style']
        ].map(([k, t, l, sub]) => { const ORD = ['tenontosaurus', 'gallimimus', 'dryosaurus', 'beipiaosaurus', 'hypsilophodon', 'austroraptor', 'ceratosaurus', 'maiasaura', 'pachycephalosaurus', 'diabloceratops', 'kentrosaurus', 'oviraptor', 'pteranodon', 'omniraptor', 'carnotaurus', 'baryonyx', 'ceratosaurus', 'herrerasaurus', 'stegosaurus', 'triceratops', 'allosaurus', 'dilophosaurus', 'troodon', 'deinosuchus', 'tyrannosaurus']; l = l.slice().sort((a, b) => ORD.indexOf(a[0]) - ORD.indexOf(b[0])); return [k, t, l, sub]; }).map(([k, t, l, sub]) => `<div class="hm-dg ${k}"><div class="hm-dt"><b>${t}</b><i>${sub}</i></div><div class="hm-dl">${l.map(([id, why]) => `<a href="#/dino/${id}" title="${esc(why)}"><img src="img/dinos/${id}.webp" alt="" loading="lazy"><b>${esc(id[0].toUpperCase() + id.slice(1))}</b></a>`).join('')}</div></div>`).join('')}</div>
        <details class="hq-det"><summary><b>Not sure what to pick? Try this</b><span>Answer a few questions and we suggest three dinosaurs</span></summary>
        <div class="hm-quiz" id="hquiz"><div class="hq-qs">
          ${[['who', 'Who do you play with?', [['solo', 'Alone'], ['few', '1 to 3 friends'], ['many', 'A big group']]],
             ['want', 'What do you want to do most?', [['explore', 'Explore and survive'], ['defend', 'Defend myself, fight back'], ['hunt', 'Hunt other players']]],
             ['pace', 'Which play style?', [['slow', 'Slow and calm'], ['fast', 'Fast and quick']]],
             ['food', 'What do you want to eat?', [['plants', 'Plants'], ['meat', 'Meat'], ['any', 'I do not mind']]],
             ['exp', 'How much have you played?', [['new', 'I am new'], ['some', 'A bit'], ['lots', 'A lot']]]
          ].map(([k, q, a]) => `<div class="hq-q"><b>${q}</b><div class="seg" data-q="${k}">${a.map(([v, l]) => `<button data-v="${v}">${l}</button>`).join('')}</div></div>`).join('')}</div>
          <div class="hq-out" id="hqout" aria-live="polite"></div>
        </div>
        </details>
      </section>
      <section data-hm="advanced"${mode === 'advanced' ? '' : ' hidden'}>
        <h2 class="hm-h">Tools</h2>
        <div class="hm-tools">
          ${tool('Fight planner', 'Any dinosaur against any other: attacks, bleeding, stamina, pounce and grapple.', '#/page/mechanics?b=7')}
          ${tool('Compare stats', 'Every species side by side at any growth.', '#/compare')}
          ${tool('Hit areas', 'Head, neck, leg and tail multipliers for every species.', '#/page/hit-areas')}
          ${tool('All attacks', 'Damage, stamina, cooldown, bleed and fracture of every attack.', '#/page/attacks')}
          ${tool('Stamina', 'Drain and regen per second for every species.', '#/page/stamina')}
          ${tool('Elder aging', 'When Prime and Frail elders lose stats after 100 %.', '#/page/aging')}
        </div>
        <p class="note">On every dinosaur page: hits to kill, mutation calculator and guide, growth calculator and stats for every 1 % of growth (Advanced view).</p>
        <h2 class="hm-h">Deep game data</h2>
        <div class="hm-tools">
          ${tool('Damage and bleeding', 'Formulas from the game code.', '#/page/mechanics?b=12')}
          ${tool('Prime Elder', 'What you need to become Prime.', '#/page/mechanics?b=83')}
          ${tool('Migration in the code', 'Zone choice, species migration, mass migration.', '#/page/migration?b=9')}
          ${tool('Saving and spawning', 'What a relog keeps, plants, AI and fish spawn.', '#/page/mechanics?b=124')}
          ${tool('Hidden and unused', 'Unreleased species, disabled systems, server tests.', '#/page/special')}
          ${tool('Upcoming', 'Content in the files that is not in the game yet.', '#/page/upcoming')}
        </div>
      </section>
      <section class="hm-news"><h2 class="hm-h">What's new</h2>${NEWS.map(([dt, t, h]) => `<a href="${h}"><i>${dt}</i>${esc(t)}</a>`).join('')}</section>
      <h2 class="hm-h" style="margin-top:28px">All dinosaurs</h2>
      <p class="note">Tap a card to open the full page. The arrow (or a right click on a computer) turns the card over to show the stats.</p>
      ${dietSections(d.species.filter(s => s.playable))}`;
    });
  }

  // ------------------------------------------------------------------ dinosaur list
  function dinos() {
    return loadCtl().then(() => load('species.json')).then(d => {
      app._after = () => wireCards(app);
      return `<h1>All dinosaurs</h1><p class="sub">${d.species.length} species from the game files. Click a card for the full page. Right-click or the strip on the edge flips it to the stats.</p>${dietSections(d.species)}`;
    });
  }

  // ------------------------------------------------------------------ compare
  function compare() {
    return load('species.json').then(d => {
      const head = d.glanceHead.filter(h => h !== 'Diet');
      const SHORT = { 'HP / Weight / Blood adult': 'HP adult', 'HP Prime 100 %': 'HP Prime', 'HP Frail 100 %': 'HP Frail', 'Fast swim': 'Swim', 'Stamina use sprint': 'Sprint cost', 'Health regen': 'HP regen', 'Natural bleed resist': 'Bleed resist' };
      app.classList.add('wide');
      const ids = Object.fromEntries(d.species.map(s => [s.name, s.id]));
      const rowsFor = (k) => d.species.filter(s => k === 'all' || dietOf(s) === k);
      // growth picker: values at any growth from each species' growth table (75 % = the normal adult table)
      const G = { g: 75, e: 'prime', k: 'all' }, GR = {};
      const atG = (s, hh) => {
        const sd = GR[s.id]; if (G.g === 75 || !sd || !sd.growth || !sd.growth.head) return null;
        const gh = sd.growth.head, rows = gRows(sd.growth, G.e), r = rows[G.g - 1], r75 = rows[74];
        if (!r) return null;
        const v = (k, row = r) => num(row[gh.indexOf(k)]);
        const ap = v('Attack power (x)') / (v('Attack power (x)', r75) || 1);
        const map = { 'HP / Weight / Blood adult': () => v('HP = Weight = Blood pool (kg)'), 'Walk': () => v('Walk (km/h)'), 'Trot': () => v('Trot (km/h)'), 'Sprint': () => v('Sprint (km/h)'), 'Fast swim': () => v('Fast swim (km/h)'),
          'Bite': () => num(s.glance['Bite']) * ap, 'Alt bite': () => num(s.glance['Alt bite']) * ap };
        if (!map[hh]) return null;
        const x = map[hh](); if (!isFinite(x)) return null;
        return x >= 100 ? fmt(x, 0) : fmt(x, 1);
      };
      const render = (k) => {
        G.k = k;
        const groups = k === 'all' ? DIETS.map(x => x[0]) : [k];
        let body = '';
        groups.forEach(gk => {
          const l = rowsFor(gk);
          if (!l.length) return;
          if (k === 'all') body += `<tr class="grp" style="--c:${dietColor(gk)}"><td colspan="${head.length}">${DIETS.find(x => x[0] === gk)[1]}</td></tr>`;
          body += l.map(s => '<tr>' + head.map((hh, i) => { if (i === 0) return `<td><a href="#/dino/${s.id}">${esc(s.name)}</a></td>`; const g = atG(s, hh); return g != null ? `<td class="num gv">${esc(g)}</td>` : cell(s.glance[hh] || ''); }).join('') + '</tr>').join('');
        });
        $('#cmp').innerHTML = `<div class="tbl"><table id="cmpT" class="compact"><thead><tr>${head.map((hh, i) => `<th data-col="${i}" title="${esc(hh)}"${i > 0 && hh !== 'Strongest hit' && !/bleed/i.test(hh) ? ' class="num"' : ''}>${esc(G.g !== 75 && hh === 'HP / Weight / Blood adult' ? 'HP at ' + G.g + ' %' : (SHORT[hh] || hh))}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`;
        wireTables($('#cmp'));
      };
      app._after = () => {
        app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
          app.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('on', x === b));
          render(b.dataset.tab);
        });
        render('all');
        const gs = $('#ctG'), gl = $('#ctGl');
        const loadAll = () => Promise.all(d.species.filter(s => s.playable && !GR[s.id]).map(s => load('species-' + s.id + '.json').then(x => { GR[s.id] = x; }).catch(() => {})));
        const upd = () => { G.g = +gs.value; gl.textContent = G.g + ' %' + (G.g === 75 ? ' (adult)' : G.g > 75 ? (G.e === 'frail' ? ' Frail' : ' Prime') : ''); loadAll().then(() => render(G.k)); };
        gs.oninput = upd;
        app.querySelectorAll('#ctE button').forEach(b => b.onclick = () => { G.e = b.dataset.e; app.querySelectorAll('#ctE button').forEach(x => x.classList.toggle('on', x === b)); upd(); });
        wireCmpGraph(d);
      };
      return `<h1>Compare stats</h1>
        <div class="seg cmode" id="cmode"><button data-cm="g" class="on">Growth graphs</button><button data-cm="t">Table</button></div>
        <div id="cg-wrap">${cmpGraphHtml(d)}</div>
        <div id="ct-wrap" hidden><p class="sub">Speeds in km/h, HP in kg. Pick a growth to see HP, speeds and bites at that growth (other columns stay the adult values). Pick a diet to sort within it; click a column name to sort.</p>
        <div class="cg-ctl"><label>Growth <input type="range" id="ctG" min="1" max="100" value="75"> <b id="ctGl">75 % (adult)</b></label><label>After 75 % <span class="seg" id="ctE"><button data-e="prime" class="on">Prime</button><button data-e="frail">Frail</button></span></label></div>
        <div class="tabs"><button class="on" data-tab="all">All</button>${DIETS.map(([k, l]) => `<button data-tab="${k}" style="--c:${dietColor(k)}">${l}</button>`).join('')}</div>
        <div id="cmp"></div></div>`;
    });
  }


  // ------------------------------------------------------------------ compare: growth graphs (pick species, each gets a colour, lines over growth)
  const CG_COLS = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'];
  const CG_MAX = 16; // slots 0 to 7 solid lines, 8 to 15 the same colours dashed
  const cgCol = k => CG_COLS[k % 8], cgDash = k => k >= 8;
  const CG_M = [
    ['HP = Weight = Blood pool (kg)', 'HP / weight', 'kg'], ['Sprint (km/h)', 'Sprint speed', 'km/h'], ['Trot (km/h)', 'Trot speed', 'km/h'], ['Walk (km/h)', 'Walk speed', 'km/h'],
    ['Fast swim (km/h)', 'Fast swim', 'km/h'], ['Bite force', 'Bite force', ''], ['Attack power (x)', 'Attack power', 'x'], ['Max stamina', 'Max stamina', ''],
    ['sprintdist', 'Sprint distance on full stamina', 'm'], ['Max oxygen', 'Max oxygen', ''], ['Body scale (x)', 'Body size', 'x']];
  const CG_DEF = ['HP = Weight = Blood pool (kg)', 'Sprint (km/h)', 'Bite force', 'sprintdist'];
  function cmpGraphHtml(d) {
    const pl = d.species.filter(s => s.playable);
    return `<p class="sub">Pick dinosaurs to compare (up to ${CG_MAX}). Move over a graph to read every value at that growth, click to pin that spot, click again to let it follow the mouse.</p>
      <div class="cg-ctl">
        <label>Graphs <span class="seg" id="cgN">${[1, 2, 3, 4].map(n => `<button data-n="${n}">${n}</button>`).join('')}</span></label>
        <label>After 75 % <span class="seg" id="cgE"><button data-e="prime" class="on">Prime</button><button data-e="frail">Frail</button></span></label>
        <span class="cg-quick" id="cgQ"><button class="btn" type="button" data-q="Carnivore">All carnivores</button><button class="btn" type="button" data-q="Herbivore">All herbivores</button><button class="btn" type="button" data-q="Omnivore">All omnivores</button></span>
        <button class="btn" id="cgClr" type="button">Clear</button>
      </div>
      <div class="cg-chips" id="cgChips">${pl.map(s => `<button type="button" data-id="${s.id}" style="--c:${dietColor(s.diet)}">${esc(s.name)}</button>`).join('')}</div>
      <div class="cg-legend cg-legend-top" id="cgLeg"></div>
      <div class="cg-grid4" id="cgGrid"></div>
      <p class="note" id="cgNote"></p>`;
  }
  function wireCmpGraph(d) {
    const grid = $('#cgGrid'); if (!grid) return;
    const st = { sel: [], slot: {}, ms: CG_DEF.slice(), n: 1, e: 'prime', hx: 75, pin: null };
    try { const sv = JSON.parse(localStorage.getItem('cmpGraph') || '{}'); Object.assign(st, sv); if (sv.m && !sv.ms) st.ms[0] = sv.m; } catch (e) {}
    if (!Array.isArray(st.ms) || st.ms.length < 4) st.ms = CG_DEF.slice();
    if (!st.sel.length) { st.sel = ['ceratosaurus', 'allosaurus']; st.slot = { ceratosaurus: 0, allosaurus: 1 }; }
    const save = () => { try { localStorage.setItem('cmpGraph', JSON.stringify({ sel: st.sel, slot: st.slot, ms: st.ms, n: st.n, e: st.e })); } catch (e) {} };
    const SPR = {}, DATA = {};
    const pl = d.species.filter(s => s.playable), nm = Object.fromEntries(pl.map(s => [s.id, s.name]));
    const series = (id, m) => {
      const s = DATA[id]; if (!s || !s.growth || !s.growth.head) return null;
      const g = s.growth, rows = gRows(g, st.e), out = [];
      const col = k => g.head.indexOf(k);
      rows.forEach((r, i) => {
        let v;
        if (m === 'sprintdist') { const sp = num(r[col('Sprint (km/h)')]), c = SPR[nm[id]]; v = c ? sp / 3.6 * (100 / Math.abs(c)) : NaN; }
        else v = num(r[col(m)]);
        if (isFinite(v)) out.push([i + 1, v]);
      });
      return out;
    };
    const fmtv = v => v >= 1000 ? fmt(v, 0) : v >= 100 ? fmt(v, 1) : fmt(v, 2);
    const sw = (k) => `<i class="cg-sw${cgDash(k) ? ' dash' : ''}" style="--lc:${cgCol(k)}"></i>`;
    const panels = [];
    const readAll = g => panels.forEach(p => p.read(g));
    const draw = () => {
      app.querySelectorAll('#cgChips button').forEach(b => { const on = st.sel.includes(b.dataset.id); b.classList.toggle('on', on); b.classList.toggle('dash', on && cgDash(st.slot[b.dataset.id])); b.style.setProperty('--sc', on ? cgCol(st.slot[b.dataset.id]) : ''); });
      app.querySelectorAll('#cgE button').forEach(b => b.classList.toggle('on', b.dataset.e === st.e));
      app.querySelectorAll('#cgN button').forEach(b => b.classList.toggle('on', +b.dataset.n === st.n));
      const sel = st.sel.filter(id => DATA[id]);
      $('#cgLeg').innerHTML = sel.map(id => `<span>${sw(st.slot[id])}${esc(nm[id])}</span>`).join('');
      $('#cgNote').textContent = (st.ms.slice(0, st.n).includes('sprintdist') ? 'Sprint distance = sprint speed x the seconds full stamina lasts (100 / sprint cost per second, from the Stamina page). Flat ground, no regen, no mutations. ' : '') + 'Values for every 1 % of growth from the game files. Up to 75 % every elder path is the same; after that the line follows Prime or Frail.';
      grid.className = 'cg-grid4 n' + st.n;
      panels.length = 0;
      grid.innerHTML = Array.from({ length: st.n }, (_, gi) => `<div class="panel cg-panel"><label class="cg-stat">Stat <select data-gi="${gi}">${CG_M.map(([k, l]) => `<option value="${esc(k)}"${st.ms[gi] === k ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>${st.pin != null ? `<span class="cg-pin">📌 pinned at ${st.pin} %</span>` : ''}</label><div class="cg-plot"></div><div class="cg-read"></div></div>`).join('');
      grid.querySelectorAll('select[data-gi]').forEach(s => s.onchange = () => { st.ms[+s.dataset.gi] = s.value; save(); draw(); });
      const vh = Math.max(560, window.innerHeight || 800);
      grid.querySelectorAll('.cg-panel').forEach((pn, gi) => {
        const box = pn.querySelector('.cg-plot'), rd = pn.querySelector('.cg-read');
        const m = st.ms[gi], M = CG_M.find(x => x[0] === m) || CG_M[0], unit = M[2];
        const S = sel.map(id => ({ id, k: st.slot[id], c: cgCol(st.slot[id]), p: series(id, m) })).filter(x => x.p && x.p.length);
        if (!S.length) { box.innerHTML = '<p class="note">Pick at least one dinosaur above.</p>'; rd.textContent = ''; return; }
        const W = Math.max(300, box.clientWidth);
        const H = st.n === 1 ? Math.min(400, Math.max(240, W * 0.4)) : Math.min((vh - 330) / (st.n > 2 ? 2 : 1), Math.max(200, W * 0.55));
        const L = 54, R = st.n === 1 && S.length <= 4 ? 120 : 14, T = 14, B = 30;
        let lo = Infinity, hi = -Infinity; S.forEach(x => x.p.forEach(q => { lo = Math.min(lo, q[1]); hi = Math.max(hi, q[1]); }));
        lo = Math.min(0, lo); const ticks = niceTicks(lo, hi, st.n === 1 ? 5 : 4); hi = ticks[ticks.length - 1]; lo = ticks[0];
        const X = v => L + (v - 1) / 99 * (W - L - R), Y = v => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);
        let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="cg-svg">`;
        ticks.forEach(tk => { s += `<line class="cg-grid" x1="${L}" x2="${W - R}" y1="${Y(tk)}" y2="${Y(tk)}"/><text class="cg-ax" x="${L - 8}" y="${Y(tk) + 4}" text-anchor="end">${esc(fmtv(tk))}</text>`; });
        [1, 25, 50, 75, 100].forEach(g => { s += `<line class="cg-grid cg-v" x1="${X(g)}" x2="${X(g)}" y1="${T}" y2="${H - B}"/><text class="cg-ax" x="${X(g)}" y="${H - B + 18}" text-anchor="middle">${g} %</text>`; });
        if (W > 520) s += `<text class="cg-ax cg-stage" x="${(X(1) + X(25)) / 2}" y="${T + 12}" text-anchor="middle">Juvenile</text><text class="cg-ax cg-stage" x="${(X(25) + X(50)) / 2}" y="${T + 12}" text-anchor="middle">Sub adult</text><text class="cg-ax cg-stage" x="${(X(50) + X(75)) / 2}" y="${T + 12}" text-anchor="middle">Adult</text><text class="cg-ax cg-stage" x="${(X(75) + X(100)) / 2}" y="${T + 12}" text-anchor="middle">${st.e === 'frail' ? 'Elder Frail' : 'Elder Prime'}</text>`;
        S.forEach(x => { s += `<polyline class="cg-line" stroke="${x.c}"${cgDash(x.k) ? ' stroke-dasharray="7 4"' : ''} points="${x.p.map(q => X(q[0]).toFixed(1) + ',' + Y(q[1]).toFixed(1)).join(' ')}"/>`; });
        if (R > 14) {
          const ends = S.map(x => ({ x, y: Y(x.p[x.p.length - 1][1]) })).sort((a, b) => a.y - b.y);
          for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;
          ends.forEach(e => { s += `<text class="cg-end" x="${W - R + 8}" y="${e.y + 4}"><tspan fill="${e.x.c}">●</tspan> ${esc(nm[e.x.id])}</text>`; });
        }
        s += `<line class="cg-cross${st.pin != null ? ' pinned' : ''}" x1="0" x2="0" y1="${T}" y2="${H - B}" visibility="hidden"/>${S.map(x => `<circle class="cg-dot" r="${st.n > 2 ? 4 : 5}" fill="${x.c}" visibility="hidden"/>`).join('')}`;
        s += `<rect class="cg-hit" x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}"/></svg>`;
        box.innerHTML = s;
        const svg = box.querySelector('svg'), cx = svg.querySelector('.cg-cross'), dots = svg.querySelectorAll('.cg-dot');
        const read = g => {
          const vals = S.map(x => { const q = x.p.find(p => p[0] === g); return q ? q[1] : null; });
          const base = vals[0];
          rd.innerHTML = `<b>${g} %</b>` + S.map((x, i) => vals[i] == null ? '' : `<span>${sw(x.k)}${esc(nm[x.id])} <b>${esc(fmtv(vals[i]))}${unit && unit !== 'x' ? ' ' + unit : unit === 'x' ? ' x' : ''}</b>${i > 0 && base ? ` <em>${vals[i] >= base ? '+' : ''}${fmt((vals[i] / base - 1) * 100, 0)} %</em>` : ''}</span>`).join('');
          cx.setAttribute('x1', X(g)); cx.setAttribute('x2', X(g)); cx.setAttribute('visibility', 'visible');
          S.forEach((x, i) => { const dt = dots[i]; if (vals[i] == null) { dt.setAttribute('visibility', 'hidden'); return; } dt.setAttribute('cx', X(g)); dt.setAttribute('cy', Y(vals[i])); dt.setAttribute('visibility', 'visible'); });
        };
        panels.push({ read });
        const gAt = e => { const r = svg.getBoundingClientRect(); const px = (e.clientX - r.left) * W / r.width; return Math.max(1, Math.min(100, Math.round(1 + (px - L) / (W - L - R) * 99))); };
        const hit = svg.querySelector('.cg-hit');
        hit.addEventListener('pointermove', e => { if (st.pin != null || e.pointerType === 'touch') return; st.hx = gAt(e); readAll(st.hx); });
        hit.addEventListener('click', e => { const g = gAt(e); st.pin = st.pin == null ? g : null; st.hx = g; draw(); });
      });
      readAll(st.pin != null ? st.pin : st.hx);
    };
    const ensure = () => Promise.all(st.sel.filter(id => !DATA[id]).map(id => load('species-' + id + '.json').then(s => { DATA[id] = s; }).catch(() => {}))).then(draw);
    const add = id => { if (st.sel.includes(id) || st.sel.length >= CG_MAX) return false; const used = new Set(Object.values(st.slot)); let k = 0; while (used.has(k)) k++; st.sel.push(id); st.slot[id] = k; return true; };
    app.querySelectorAll('#cgChips button').forEach(b => b.onclick = () => {
      const id = b.dataset.id, i = st.sel.indexOf(id);
      if (i >= 0) { st.sel.splice(i, 1); delete st.slot[id]; }
      else if (!add(id)) { $('#cgNote').textContent = `At most ${CG_MAX} dinosaurs at once: remove one first.`; return; }
      save(); ensure();
    });
    app.querySelectorAll('#cgQ button').forEach(b => b.onclick = () => { st.sel = []; st.slot = {}; pl.filter(s => s.diet === b.dataset.q).forEach(s => add(s.id)); save(); ensure(); });
    app.querySelectorAll('#cgN button').forEach(b => b.onclick = () => { st.n = +b.dataset.n; save(); draw(); });
    app.querySelectorAll('#cgE button').forEach(b => b.onclick = () => { st.e = b.dataset.e; save(); draw(); });
    $('#cgClr').onclick = () => { st.sel = []; st.slot = {}; st.pin = null; save(); draw(); };
    app.querySelectorAll('#cmode button').forEach(b => b.onclick = () => {
      app.querySelectorAll('#cmode button').forEach(x => x.classList.toggle('on', x === b));
      $('#cg-wrap').hidden = b.dataset.cm !== 'g'; $('#ct-wrap').hidden = b.dataset.cm !== 't';
      if (b.dataset.cm === 'g') draw();
    });
    window.addEventListener('resize', () => { if ($('#cgGrid') && !$('#cg-wrap').hidden) draw(); });
    load('page-stamina.json').then(p => {
      const tb = p.blocks.find(b => b.type === 'table' && b.head && b.head.includes('Sprint'));
      if (tb) { const k = tb.head.indexOf('Sprint'); tb.rows.forEach(r => { SPR[r[0]] = num(r[k]); }); }
    }).catch(() => {}).then(ensure);
  }
  // ------------------------------------------------------------------ dinosaur page
  const AGE = { prime: { hold: .30, dec: .35, hp: .9, sprint: .9, attack: .95, stamina: .85 }, frail: { hold: .20, dec: .25, hp: .8, sprint: .85, attack: .9, stamina: .8 } };
  const parseHM = (s) => { const m = /(?:(\d+)h)?\s*(?:(\d+)m)?/.exec(s || ''); return m ? (+(m[1] || 0)) * 60 + (+(m[2] || 0)) : 0; };

  // ------------------------------------------------------------------ hits to kill (Advanced view)
  // b = normal attack, a = alt attack, o = openers used once in the combo: [name, damage of one hit] from our export (0.22.198)
  const gRows = (g, e) => g.base.concat(((e === 'frail' ? g.frail : g.prime) || []).filter(r => r[0] !== '75 %'));
  const MUTG = {};
  let MUTALL = null;
  const mgOpts = (mu) => {
    if (!MUTALL) return mu.rows.map(r => [r.n, r.n]);
    const d = mu.diet || '', ok = t => t === 'Generic' || t === 'GenericExceptional' || (/Carn/.test(d) && /^Carnivore/.test(t)) || (/Herb|Omni/.test(d) && /^Herbivore/.test(t)) || (/Omni/.test(d) && /^Carnivore/.test(t));
    return MUTALL.filter(m => ok(m.t) && !/^NHJ/.test(m.n)).map(m => [m.n, `${m.n}: ${m.d}${m.v ? ' (' + m.v + ')' : ''}`]);
  };
  load('page-mutations.json').then(p => {
    const t = p.blocks.find(b => b.type === 'table'); if (!t) return; const H = t.head, ix = k => H.indexOf(k);
    const pv = (x, desc) => { const n = num(x); if (!isFinite(n)) return ''; if (/no value/i.test(desc)) return ''; return n <= 1 && !/vision at night|Recover a small amount of water/i.test(desc) ? fmt(n * 100, 0) + ' %' : /group size/i.test(desc) ? 'x' + fmt(n, 1) : fmt(n, 1); };
    MUTALL = t.rows.map(r => { const desc = String(r[ix('Description (game text)')] || '').replace(/,?\s*no value\s*$/i, ''); const vals = ['Base', 'Entomb 1', 'Entomb 2'].map(k => pv(r[ix(k)], r[ix('Description (game text)')] || '')).filter(Boolean); return { n: r[0], t: r[ix('Type')], d: desc, v: vals.length ? vals.join(' / ') : '' }; }).sort((x, y) => x.n.localeCompare(y.n));
    document.querySelectorAll('.mutg-box').forEach(bx => { const mu = MUTG[bx.dataset.sp]; if (mu) bx.innerHTML = iconize(mgHtml(mu, mgTier(), bx.dataset.full === '1', bx.dataset.sp)); });
  }).catch(() => {});
  const mgPar = sp => { try { return JSON.parse(localStorage.getItem('mutPar:' + sp) || '[]'); } catch (e) { return []; } };
  // entomb rotation from the game code: own slots -> P -> Elder A -> Elder B -> gone (one step per entomb)
  const mgPlan = (mu, t, sp) => {
    const par = [0, 1, 2, 3].map(i => mgPar(sp)[i] || ''), pk = par.filter(Boolean);
    const L = (mu.list || []).filter(n => !pk.includes(n)), life = k => k < 0 ? ['', '', '', ''] : [0, 1, 2, 3].map(i => L[k * 4 + i] || '');
    const no = n => n ? L.indexOf(n) + 1 : 0;
    return { own: life(t), car: t === 0 ? par : life(t - 1), ea: t === 1 ? par : life(t - 2), eb: t === 2 ? par : life(t - 3), par, no, inh: n => pk.includes(n) };
  };
  const mgT3 = t => Math.min(t, 2);
  const mgHex = (mu, t, sp) => {
    const by = Object.fromEntries(mu.rows.map(r => [r.n, r])), pl = mgPlan(mu, t, sp);
    const BIG = [[403, 245], [778, 493], [1365, 493], [1680, 815]];
    const SA = [[145, 125], [778, 740], [1365, 260], [1680, 590]], SB = [[145, 370], [1042, 370], [1105, 620], [1938, 700]], SP = [[657, 125], [778, 260], [1365, 730], [1422, 940]];
    const wrap = (s, max) => { const w = s.split(' '), out = ['']; w.forEach(x => { if ((out[out.length - 1] + ' ' + x).trim().length > max && out[out.length - 1]) out.push(x); else out[out.length - 1] = (out[out.length - 1] + ' ' + x).trim(); }); return out.slice(0, 3); };
    const hexP = (cx, cy, r) => Array.from({ length: 6 }, (_, k) => { const a = Math.PI / 180 * (60 * k); return (cx + r * Math.cos(a)).toFixed(0) + ',' + (cy + r * Math.sin(a) * 0.92).toFixed(0); }).join(' ');
    const big = (n, [cx, cy], i) => {
      const m = by[n]; if (!m) return '';
      const L = wrap(m.s, 10), ml = Math.max(...L.map(x => x.length)), fs = Math.min(40, 200 / (ml * 0.58));
      return `<g class="mh big${/Top/.test(m.v) ? ' top' : ''}" data-n="${esc(n)}" tabindex="0"><polygon points="${hexP(cx, cy, 112)}"/><text class="mh-rk" x="${cx}" y="${cy - 54}">${['25 %', '50 %', '75 %', 'PRIME'][i]}</text>${L.map((s, k) => `<text class="mh-t" x="${cx}" y="${cy + (k - (L.length - 1) / 2) * fs * 1.08 + fs * 0.4 + 8}" style="font-size:${fs}px">${esc(s.toUpperCase())}</text>`).join('')}</g>`;
    };
    const small = (n, [cx, cy], lab, kind) => {
      const m = n && by[n];
      if (lab === null) lab = m ? (pl.inh(n) ? '✓' : pl.no(n)) : '–';
      return `<g class="mh sm${kind === 'P' ? ' par' : ''}${m && /Top/.test(m.v) ? ' top' : ''}${m ? '' : ' empty'}" ${m ? `data-n="${esc(n)}" tabindex="0"` : ''}><polygon points="${hexP(cx, cy, 46)}"/><text class="mh-sn" x="${cx}" y="${cy + 8}">${lab}</text><text class="mh-sk" x="${cx}" y="${cy + 32}">${kind}</text></g>`;
    };
    let s = `<svg viewBox="0 0 2048 1024" class="mg-svg" role="img" aria-label="Mutation build order on the game's mutation screen">`;
    pl.own.forEach((n, i) => { s += big(n, BIG[i], i); });
    SA.forEach((p, i) => { s += small(pl.ea[i], p, null, 'A'); });
    SB.forEach((p, i) => { s += small(pl.eb[i], p, null, 'B'); });
    SP.forEach((p, i) => { s += t === 0 ? `<g class="mh-pc" data-pi="${i}">` + small(pl.car[i] || null, p, pl.car[i] ? '✓' : '+', 'P') + '</g>' : small(pl.car[i] || null, p, null, 'P'); });
    return s + '</svg>';
  };
  const mgView = () => { try { return localStorage.getItem('mutView') || 'basic'; } catch (e) { return 'basic'; } };
  const mgHtml = (mu, t, full, sp) => {
    const vseg = `<div class="tbl-tools mg-vt"><span class="presets mutg-view">${[['basic', 'Basic'], ['adv', 'Advanced']].map(([k, l]) => `<button type="button" data-v="${k}" class="${mgView() === k ? 'on' : ''}">${l}</button>`).join('')}</span><span class="hid-hint">${mgView() === 'basic' ? 'The best mutations for this dinosaur, best first.' : 'Slot by slot on the game screen, for every life.'}</span></div>`;
    if (mgView() === 'basic') {
      const byB = Object.fromEntries(mu.rows.map(r => [r.n, r]));
      return vseg + `<ol class="mg-basic">${(mu.list || []).map(n => byB[n] ? `<li><div><b>${esc(n)}</b> <span class="mg-v">${esc(byB[n].v)}</span></div><span>${esc(byB[n].g[0])}</span><small>${esc(byB[n].why)}</small></li>` : '').join('')}</ol>`
        + ((mu.skip || []).length ? `<div class="mg-skip"><b>Skip:</b> ${(mu.skip || []).map(n => byB[n] ? `<span><b>${esc(n)}</b>: ${esc(byB[n].why)}</span>` : '').join('')}</div>` : '')
        + `<p class="note">Values shown are for your first life; every entomb makes them stronger. Pick them in this order as the game offers them. A 🔒 mutation does nothing until you unlock it. Switch to Advanced to see where each one goes on the game screen.</p>`;
    }
    const by = Object.fromEntries(mu.rows.map(r => [r.n, r])), pl = mgPlan(mu, t, sp), sn = n => esc((by[n] ? by[n].s : n).replace('- ', ''));
    const T3 = mgT3(t);
    const lifeTxt = ['1st life: up to 4 mutations (the 4th only as a Prime). Base values.', 'After 1 entomb: your last 4 move into the P slots and keep working, you pick 4 new. All of them one level stronger.', 'After 2 entombs: up to 12 at once, all at the strongest level.', 'After 3 or more entombs: 16, the cap. Every new entomb drops the oldest 4.'][t];
    const lab = (n, w) => pl.inh(n) ? 'From your parents' : w;
    const slots = [].concat(pl.own.filter(Boolean).map((n, i) => [n, `This life ${i + 1} (${['25 %', '50 %', '75 %', '100 % Prime'][i]})`]), pl.car.filter(Boolean).map(n => [n, lab(n, 'P: last life')]), pl.ea.filter(Boolean).map(n => [n, lab(n, 'Elder A: 2 lives ago')]), pl.eb.filter(Boolean).map(n => [n, lab(n, 'Elder B: 3 lives ago')]), (mu.skip || []).map(n => [n, 'Skip']));
    return vseg + `<div class="tbl-tools"><span class="presets mutg-seg">${['1st life', 'Entomb 1', 'Entomb 2', 'Entomb 3+'].map((l, k) => `<button type="button" data-t="${k}" class="${k === t ? 'on' : ''}">${l}</button>`).join('')}</span><span class="hid-hint">${esc(lifeTxt)}</span></div>`
      + `<div class="mg-wrap">${mgHex(mu, t, sp)}<div class="mg-tip" hidden></div></div>`
      + (t > 0 ? '' : `<div class="mg-par"><b>From your parents (P slots):</b> ${[0, 1, 2, 3].map(i => `<select data-pi="${i}"><option value="">P${i + 1}: none</option>${mgOpts(mu).map(o => `<option value="${esc(o[0])}"${pl.car[i] === o[0] ? ' selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`).join('')}<small>Hatched from an egg? Pick what your parents gave you (1 to 4). In the game the P slot shows the description and the value, so each option here shows the same text and the values for Base / Entomb 1 / Entomb 2. Those mutations come for free, so the plan skips them and moves the next ones up. After an entomb they move on to Elder A.</small></div>`)
      + `<div class="mg-leg">${[['This life', pl.own, 1], ['P', pl.car], ['Elder A', pl.ea], ['Elder B', pl.eb]].filter(r => r[1].some(Boolean)).map(([h, l, own]) => `<div><b>${h}</b> ${l.map((n, i) => n ? `<span>${own ? ['25 %', '50 %', '75 %', 'Prime'][i] + ': ' : (pl.inh(n) ? '✓ ' : pl.no(n) + '. ')}${sn(n)}</span>` : '').join('')}</div>`).join('')}</div>`
      + `<p class="note">${esc(mu.note || '')} Numbers in the small hexagons are the pick order. An entomb needs a Prime and moves every group one step: this life to P, P to Elder A, Elder A to Elder B, Elder B is lost. Sequential Hermaphroditism and Parthenogenesis are not carried over. A 🔒 mutation can be picked, but gives nothing until you unlock it. Move over a hexagon to see what it does at this life's level. Mutation screen graphic from the game files © Afterthought.</p>`
      + (full ? `<div class="tbl"><table class="stbl mutg-t"><thead><tr><th>Slot</th><th>Mutation</th><th>Verdict</th><th>What it gives you</th><th>Why</th></tr></thead><tbody>${slots.map(([n, sl]) => by[n] ? `<tr class="${sl === 'Skip' ? 'skip' : ''}"><td class="mg-n">${esc(sl)}</td><td><b>${esc(n)}</b></td><td class="mg-v">${esc(by[n].v)}</td><td>${esc(by[n].g[T3])}</td><td class="mg-w">${esc(by[n].why)}</td></tr>` : '').join('')}</tbody></table></div>` : '');
  };
  document.addEventListener('change', e => { const s = e.target.closest('.mg-par select'); if (!s) return; const box = s.closest('.mutg-box'), sp = box.dataset.sp, mu = MUTG[sp]; const cur = mgPar(sp); cur[+s.dataset.pi] = s.value; try { localStorage.setItem('mutPar:' + sp, JSON.stringify(cur)); } catch (er) {} document.querySelectorAll(`.mutg-box[data-sp="${sp}"]`).forEach(bx => { bx.innerHTML = iconize(mgHtml(mu, mgTier(), bx.dataset.full === '1', sp)); }); });
  document.addEventListener('click', e => { const g = e.target.closest && e.target.closest('.mh-pc'); if (!g) return; const sel = g.closest('.mutg-box').querySelector(`.mg-par select[data-pi="${g.dataset.pi}"]`); if (sel) { sel.focus(); try { sel.showPicker(); } catch (er) {} } });
  document.addEventListener('click', e => { const b = e.target.closest('.mutg-view button'); if (!b) return; try { localStorage.setItem('mutView', b.dataset.v); } catch (er) {} document.querySelectorAll('.mutg-box').forEach(bx => { const mu = MUTG[bx.dataset.sp]; if (mu) bx.innerHTML = iconize(mgHtml(mu, mgTier(), bx.dataset.full === '1', bx.dataset.sp)); }); });
  const mgTier = () => { try { return +localStorage.getItem('mutTier') || 0; } catch (e) { return 0; } };
  document.addEventListener('click', e => { const b = e.target.closest('.mutg-seg button'); if (!b) return; const box = b.closest('.mutg-box'); const mu = box && MUTG[box.dataset.sp]; if (!mu) return; const k = +b.dataset.t; try { localStorage.setItem('mutTier', k); } catch (er) {} document.querySelectorAll(`.mutg-box[data-sp="${box.dataset.sp}"]`).forEach(bx => { bx.innerHTML = iconize(mgHtml(mu, k, bx.dataset.full === '1', bx.dataset.sp)); }); });
  const mgShow = (e) => {
    const g = e.target.closest && e.target.closest('.mh'); const wrap = e.target.closest && e.target.closest('.mg-wrap'); if (!wrap) return;
    const tip = wrap.querySelector('.mg-tip'), box = wrap.closest('.mutg-box'), mu = box && MUTG[box.dataset.sp];
    if (!g || !mu) { if (tip && e.type !== 'focusin') tip.hidden = true; return; }
    const r = mu.rows.find(x => x.n === g.dataset.n); if (!r) return; const t = mgT3(mgTier());
    tip.innerHTML = iconize(`<b>${esc(r.n)}</b> <span class="mg-v">${esc(r.v)}</span><div>${esc(r.g[t])}</div><small>${esc(r.why)}</small>`);
    const wr = wrap.getBoundingClientRect(), gr = g.getBoundingClientRect();
    tip.hidden = false; const tw = tip.offsetWidth;
    tip.style.left = Math.max(0, Math.min(wr.width - tw, gr.left - wr.left + gr.width / 2 - tw / 2)) + 'px';
    tip.style.top = (gr.bottom - wr.top + 6) + 'px';
  };
  document.addEventListener('mouseover', mgShow); document.addEventListener('focusin', mgShow); document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.mh')) mgShow(e); });
  const HTK = {
    allosaurus: { b: ['Bite', 120], a: ['Alt bite', 200], o: [['Claw swipe', 250]] },
    austroraptor: { b: ['Bite', 40], a: ['Alt attack', 100], o: [] },
    baryonyx: { b: ['Bite', 150], a: ['Alt bite', 175], o: [['Lunge', 300]] },
    beipiaosaurus: { b: ['Claw', 30], a: ['Alt claw', 23.33], o: [] },
    carnotaurus: { b: ['Bite', 150], a: ['Alt bite', 175], o: [['Charge headbutt', 175]] },
    ceratosaurus: { b: ['Bite', 150], a: ['Alt bite', 200], o: [] },
    deinosuchus: { b: ['Bite', 500], a: ['Alt bite', 500], o: [] },
    diabloceratops: { b: ['Bite', 275], a: ['Alt attack', 300], o: [['Sprint flip', 350]] },
    dilophosaurus: { b: ['Bite', 85], a: ['Alt bite', 125], o: [] },
    dryosaurus: { b: ['Bite', 20], a: ['Alt attack', 25], o: [] },
    gallimimus: { b: ['Kick', 70], a: ['Alt kick', 70], o: [] },
    herrerasaurus: { b: ['Bite', 30], a: ['Alt bite', 50], o: [['Drop attack', 225, 150]] },
    hypsilophodon: { b: ['Bite', 2], a: null, o: [] },
    kentrosaurus: { b: ['Bite', 30], a: ['Alt tail', 325], o: [['Power swing', 700]] },
    maiasaura: { b: ['Bite', 50], a: ['Alt attack', 350], o: [['Sprint stamp', 450]] },
    omniraptor: { b: ['Bite', 65], a: ['Alt bite', 75], o: [] },
    oviraptor: { b: ['Bite', 17], a: ['Alt bite', 45], o: [] },
    pachycephalosaurus: { b: ['Bite', 30], a: ['Alt headbutt', 75], o: [['Charged headbutt', 125]] },
    pteranodon: { b: ['Bite', 20], a: ['Alt bite', 30], o: [] },
    stegosaurus: { b: ['Bite', 50], a: ['Alt tail', 700], o: [['Running power swing', 1800]] },
    tenontosaurus: { b: ['Bite', 35], a: ['Alt claw', 130], o: [['Kick', 250]] },
    triceratops: { b: ['Bite', 900], a: ['Alt attack', 950], o: [['Sprint flip', 1200], ['Thrash', 2000]] },
    troodon: { b: ['Bite', 15], a: ['Alt bite', 15], o: [] },
    tyrannosaurus: { b: ['Bite', 700], a: ['Alt bite', 700], o: [] }
  };
  const htkBox = (s) => !s.playable || !HTK[s.id] ? '' : `<details class="cdet"><summary><span>Hits to kill</span><i>Click to show</i></summary><div class="panel scard htk" id="htk">
      <div class="htk-ctl">
        <label class="htk-g">${esc(s.name)} growth <input type="range" data-k="mg" min="1" max="100" value="100"><b class="htk-mv">100 %</b></label>
        <div class="seg htk-me"><button type="button" data-e="prime" class="on">Prime</button><button type="button" data-e="frail">Frail</button></div>
        <label class="htk-g">Target growth <input type="range" data-k="tg" min="1" max="100" value="100"><b class="htk-gv">100 %</b></label>
        <div class="seg htk-e"><button type="button" data-e="prime" class="on">Prime</button><button type="button" data-e="frail">Frail</button></div>
        <label>Where you hit <select data-k="p"><option>Body</option><option>Head</option><option>Neck</option><option>Leg</option><option>Tail base</option></select></label>
      </div>${/Carn|Omni/.test(s.diet) ? `<div class="htk-ctl htk-mut">
        <label><input type="checkbox" data-k="bl"> Target is already bleeding</label>
        <label>Hemomania <select data-k="hm"><option value="0">no</option><option value="0.05">Base +5 %</option><option value="0.07">Entomb 1 +7 %</option><option value="0.1">Entomb 2 +10 %</option></select></label>
        <label>Accelerated Prey Drive <select data-k="pd"><option value="0">no</option><option value="0.1">Base +10 %</option><option value="0.15">Entomb 1 +15 %</option><option value="0.2">Entomb 2 +20 %</option></select></label>
        <label>Hypermetabolic Inanition <select data-k="hi"><option value="0">no</option><option value="0.15">Base up to +15 %</option><option value="0.2">Entomb 1 up to +20 %</option><option value="0.25">Entomb 2 up to +25 %</option></select></label>
        <label class="htk-g">Your food bar <input type="range" data-k="fd" min="0" max="100" value="50"><b class="htk-fv">50 %</b></label>
      </div>` : ''}<div class="htk-out"></div>
      <p class="note">⚠️ Calculated, not tested in game. Direct damage: HP / (damage x your attack power at your growth x hit area). Hemomania counts only when the target bleeds, Accelerated Prey Drive only once the target is at 35 % health or less, Hypermetabolic Inanition gives damage x (1 + (1 - food bar) x value), so the emptier your food bar the more damage (all from the game code). The hit columns are direct damage only. The combo also counts the bleed each hit leaves (game rules, target trotting, one bleed lasting about 75 s), so it shows the fastest way to kill, it just takes a bit longer while the target bleeds out. Regen is not counted. Moves that hit more than once are counted per hit.${s.id === 'herrerasaurus' ? ' Drop attack: knockdown damage on a target up to your weight, stagger damage on a heavier one. The height of the fall does not change the damage, it only has to be more than a normal jump (game code).' : ''}</p></div></details>`;
  function wireHtk(s) {
    const box = $('#htk'); if (!box) return;
    Promise.all([load('species.json'), load('page-hit-areas.json'), load('page-attacks.json').catch(() => null)]).then(([sp, ha, pa]) => {
      // bleed per attack from the checked attack table: chance x multiplier, matched by species and damage
      const AT = pa ? pa.blocks.find(b => b.type === 'table' && b.head && b.head.includes('Bleed multiplier')) : null;
      const bmOf = d => { if (s.id === 'herrerasaurus' && (d === 225 || d === 150)) return 3; if (!AT) return 1; const H = AT.head, ci = H.indexOf('Bleed chance'), mi = H.indexOf('Bleed multiplier'), di = H.indexOf('Damage'); const r = AT.rows.find(x => x[0] === s.name && num(String(x[di]).split(' ')[0]) === d); return r ? (num(r[ci]) || 0) * (isFinite(num(r[mi])) ? num(r[mi]) : 1) : 1; };
      const BLR = { ceratosaurus: .6, beipiaosaurus: .5, deinosuchus: .5, pachycephalosaurus: .35, diabloceratops: .25, triceratops: .25 };
      const A = HTK[s.id], T = ha.blocks.find(b => b.type === 'table' && b.head && b.head.includes('Head'));
      const row = (s.blocks.find(b => b.type === 'table' && b.rows.some(r => r[0] === 'Attack power Prime 100 %')) || { rows: [] }).rows.find(r => r[0] === 'Attack power Prime 100 %');
      const HP = { adult: 'HP / Weight / Blood adult', prime: 'HP Prime 100 %', frail: 'HP Frail 100 %' };
      const list = sp.species.filter(x => x.playable).map(x => ({ x, r: T.rows.find(r => r[0] === x.name) })).filter(o => o.r);
      const n = v => !isFinite(v) ? 'No damage' : v > 999 ? '999+' : String(v);
      const GRH = {}; let tE = 'prime', mE = 'prime';
      const hpAt = (x, g) => {
        const sd = GRH[x.id], gr = sd && sd.growth;
        if (gr && gr.head && gr.base) { const rows = gRows(gr, tE), r = rows[g - 1]; const hv = r ? num(r[gr.head.indexOf('HP = Weight = Blood pool (kg)')]) : NaN; if (isFinite(hv)) return hv; }
        return g >= 100 ? num(x.glance[tE === 'frail' ? HP.frail : HP.prime]) : g === 75 ? num(x.glance[HP.adult]) : NaN;
      };
      const draw = () => {
        const v = k => box.querySelector(`[data-k="${k}"]`).value;
        const tg = +v('tg');
        box.querySelector('.htk-gv').textContent = tg + ' %';
        box.querySelector('.htk-e').classList.toggle('dim', tg <= 75);
        const mg = +v('mg'); box.querySelector('.htk-mv').textContent = mg + ' %'; box.querySelector('.htk-me').classList.toggle('dim', mg <= 75);
        const myG = s.growth && s.growth.head ? gRows(s.growth, mE)[mg - 1] : null;
        const pw = myG ? num(myG[s.growth.head.indexOf('Attack power (x)')]) || 0 : (mE === 'prime' ? num(row && row[1]) || 1 : 1), col = T.head.indexOf(v('p'));
        const q = k => box.querySelector(`[data-k="${k}"]`), bl = q('bl') && q('bl').checked, hm = bl && q('hm') ? +q('hm').value : 0, pd = q('pd') ? +q('pd').value : 0, fd = q('fd') ? +q('fd').value : 100, hi = q('hi') ? +q('hi').value * (1 - fd / 100) : 0; if (q('fd')) box.querySelector('.htk-fv').textContent = fd + ' %';
        const best = A.a && A.a[1] > A.b[1] ? A.a : A.b;
        const heavy = A.o.reduce((m, o) => !m || o[1] > m[1] ? o : m, null);
        const cols = [A.b, A.a, heavy].filter(Boolean);
        const body = list.map(({ x, r }) => {
          const hp = hpAt(x, tg), m = /x([\d.]+)/.exec(r[col] || ''), area = m ? +m[1] : 1;
          const myW = myG ? num(myG[s.growth.head.indexOf('HP = Weight = Blood pool (kg)')]) : Infinity, dk = o => o[2] != null && hp > myW ? [o[0] + ' (stagger)', o[2]] : o;
          const mul = l => (1 + hm) * (1 + hi) * (pd && l <= hp * 0.35 + 1e-9 ? 1 + pd : 1);
          const hit = (d, l = hp) => d * pw * area * mul(l);
          const need = (h, d) => { if (!(d * pw * area > 0)) return Infinity; let l = h, k = 0; while (l > 1e-9 && k < 1000) { l -= hit(d, l); k++; } return k; };
          // combo: the moves that do the most damage including the bleed they leave (game rules: bleed = hit x multiplier / 100 per second,
          // 33 % of it goes to health, one bleed lasts about 75 s at full stats, target trotting), special moves once each, then the best one again and again
          const bf = d => hit(d) >= hp * 0.01 ? bmOf(d) / 100 * 0.33 * 75 * (1 - (BLR[x.id] || 0)) : 0;
          const eff = o => hit(o[1]) * (1 + bf(o[1]));
          let left = hp, bled = 0; const cnt = new Map();
          const op = A.o.map(dk), all = [A.b].concat(A.a ? [A.a] : [], op), top = all.reduce((m, o) => eff(o) > eff(m) ? o : m);
          const use = o => { cnt.set(o[0], (cnt.get(o[0]) || 0) + 1); const h2 = hit(o[1], left), b2 = h2 * bf(o[1]); left -= h2 + b2; bled += b2; };
          const one = op.slice().reverse().find(o => hit(o[1]) >= hp);
          if (one) use(one); else op.filter(o => eff(o) >= eff(top) * 0.5).forEach(o => { if (left > 1e-9 && hit(o[1], left) > 0) use(o); });
          let k = 0; while (left > 1e-9 && hit(top[1], left) > 0 && k++ < 1000) use(top);
          const total = [...cnt.values()].reduce((s2, v2) => s2 + v2, 0);
          const used = [[...cnt].map(([nm, c2]) => (c2 > 999 ? '999+' : c2) + 'x ' + nm).join(' + ') + (total > 999 || left > 1e-9 ? '' : ` = ${total} ${total === 1 ? 'hit' : 'hits'}`) + (bled > 1 && total <= 999 ? ` (${Math.round(100 * bled / hp)} % of it from bleed over time)` : '')];
          return { hp, h: `<tr><td><a href="#/dino/${x.id}">${esc(x.name)}</a>${area !== 1 ? ` <small>x${area}${/reflect/.test(r[col] || '') ? ' 🛡️ reflects part of your hit back to you' : ''}</small>` : ''}</td><td>${fmt(hp, 0)}</td>${cols.map(c => `<td>${n(need(hp, dk(c)[1]))}</td>`).join('')}<td class="htk-c">${hit(1) > 0 ? esc(used.join(' + ')) : 'No damage'}</td></tr>` };
        }).filter(o => isFinite(o.hp)).sort((p, q) => q.hp - p.hp).map(o => o.h).join('');
        box.querySelector('.htk-out').innerHTML = `<table class="stbl"><thead><tr><th>Target</th><th>HP at ${tg} %${tg > 75 ? (tE === 'frail' ? ' Frail' : ' Prime') : ''}</th>${cols.map(c => `<th>${esc(c[0])}<br><small>${fmt(c[1] * pw * (1 + hm))}${c[2] != null ? ' / ' + fmt(c[2] * pw * (1 + hm)) + ' if heavier' : ''} dmg${pd ? ', +' + Math.round(pd * 100) + ' % under 35 %' : ''}</small></th>`).join('')}<th>Best combo<br><small>direct hits + their bleed</small></th></tr></thead><tbody>${body}</tbody></table>`;
      };
      box.addEventListener('change', draw); box.addEventListener('input', e => { if (e.target.matches('[data-k="tg"], [data-k="mg"], [data-k="fd"]')) draw(); });
      box.querySelector('.htk-me').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; mE = b.dataset.e; box.querySelectorAll('.htk-me button').forEach(x => x.classList.toggle('on', x === b)); draw(); });
      box.querySelector('.htk-e').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; tE = b.dataset.e; box.querySelectorAll('.htk-e button').forEach(x => x.classList.toggle('on', x === b)); draw(); });
      draw();
      Promise.all(list.map(({ x }) => load('species-' + x.id + '.json').then(d => { GRH[x.id] = d; }).catch(() => {}))).then(draw);
    }).catch(() => { box.querySelector('.htk-out').textContent = 'Could not load the data.'; });
  }


  // ---------------- dock: hide any section to a tab on the right edge, move sections up or down, reset (saved in this browser)
  let DOCK = [], DORD = {};
  try { DOCK = JSON.parse(localStorage.getItem('dockHidden') || '[]'); localStorage.removeItem('dockOrder'); } catch (e) {}
  const saveDock = () => { try { localStorage.setItem('dockHidden', JSON.stringify(DOCK)); localStorage.setItem('dockOrder', JSON.stringify(DORD)); } catch (e) {} };
  const dockBox = () => { let d = document.getElementById('dock'); if (!d) { d = document.createElement('div'); d.id = 'dock'; d.className = 'dock'; document.body.appendChild(d); } return d; };
  const SHORT = { 'What makes it special': 'Special', 'Stats at this growth': 'Stats', 'Mutation calculator': 'Mutations', 'Pounce planner': 'Pounce', 'Fight planner': 'Fight', 'Food & water': 'Food', 'After 100 %: aging': 'Aging', 'Growth stages': 'Growth', 'Hits to kill': 'Hits', 'Concept art': 'Art' };
  function wireDock(root) {
    const d = dockBox(); d.innerHTML = '';
    if (!root) return;
    const items = [], groups = new Map();
    root.querySelectorAll('.fsec, details.cdet, .simple-only .scard').forEach(el => {
      const hd = el.matches('details') ? el.querySelector('summary') : el.querySelector(el.matches('.fsec') ? ':scope > h2' : ':scope > h3');
      if (!hd || hd.querySelector('.dock-btns')) return;
      const name = (el.matches('details') ? (hd.querySelector('span') || hd).textContent : hd.textContent).trim();
      const key = name.replace(/^What makes the .* special$/, 'What makes it special');
      const g = el.parentElement, gk = (g.id || g.className || 'root').trim().split(/\s+/)[0] + (el.closest('.simple-only') ? ':s' : el.closest('.adv-only') ? ':a' : ':m');
      if (!groups.has(gk)) groups.set(gk, []);
      const it = { el, key, name, short: SHORT[key] || key, gk };
      groups.get(gk).push(it); items.push(it);
      const box = document.createElement('span'); box.className = 'dock-btns';
      box.innerHTML = '<button type="button" data-dm="h" title="Hide it to the right edge. Click its tab there to bring it back.">Hide</button>';
      box.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return; e.preventDefault(); e.stopPropagation();
        if (b.dataset.dm === 'h') { if (!DOCK.includes(key)) DOCK.push(key); }
        else { const l = order(gk), k = l.indexOf(key), n = k + +b.dataset.dm; if (n >= 0 && n < l.length) { [l[k], l[n]] = [l[n], l[k]]; DORD[gk] = l; } }
        saveDock(); apply();
        if (b.dataset.dm !== 'h') { el.classList.remove('dock-in'); void el.offsetWidth; el.classList.add('dock-in'); setTimeout(() => el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 30); }
      });
      hd.appendChild(box);
    });
    // a marker before each movable section keeps the other page parts where they are
    items.forEach(it => { it.mark = document.createComment('dock'); it.el.before(it.mark); });
    const order = gk => { const keys = groups.get(gk).map(x => x.key), saved = (DORD[gk] || []).filter(k => keys.includes(k)); return saved.concat(keys.filter(k => !saved.includes(k))); };
    const apply = () => {
      groups.forEach((list, gk) => { const ord = order(gk), marks = list.map(x => x.mark); ord.forEach((k, i) => { const it = list.find(x => x.key === k); marks[i].after(it.el); }); });
      d.innerHTML = '';
      const tabbed = new Set();
      items.forEach(it => {
        const hid = DOCK.includes(it.key); it.el.classList.toggle('dock-gone', hid);
        // the same section can be in Simple and Advanced view: one tab for both
        if (!hid || tabbed.has(it.key)) return; tabbed.add(it.key);
        const tab = document.createElement('button'); tab.type = 'button'; tab.className = 'dock-tab';
        tab.innerHTML = `<span class="dock-s">${esc(it.short)}</span><span class="dock-l">Show ${esc(it.name)}</span>`;
        tab.onclick = () => { DOCK = DOCK.filter(k => k !== it.key); saveDock(); apply(); const vis = items.find(x => x.key === it.key && x.el.offsetParent) || it; const el = vis.el; el.classList.remove('dock-in'); void el.offsetWidth; el.classList.add('dock-in'); setTimeout(() => el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60); };
        d.appendChild(tab);
      });
      if (DOCK.length || Object.keys(DORD).length) {
        const r = document.createElement('button'); r.type = 'button'; r.className = 'dock-tab dock-reset'; r.title = 'Show everything again in the normal order';
        r.innerHTML = '<span class="dock-s">↺ Reset</span><span class="dock-l">Reset layout</span>';
        r.onclick = () => { DOCK = []; DORD = {}; saveDock(); apply(); };
        d.appendChild(r);
      }
    };
    apply();
  }
  function dino(id) {
    return Promise.all([load('species-' + id + '.json'), load('diet.json'), loadCtl()]).then(([s, dj]) => { DJ = dj;
      const g = s.glance, det = s.details || {};
      const diet = s.playable ? s.diet : 'AI';
      const tiles = [
        ['HP / weight adult', g['HP / Weight / Blood adult'], 'kg', 'heart'],
        ['HP Prime 100 %', g['HP Prime 100 %'], 'kg', 'heart'],
        ['Sprint', g['Sprint'], 'km/h', 'speed'],
        ['Trot', g['Trot'], 'km/h', 'foot'],
        ['Bite', g['Bite'], '', 'tooth'],
        ['Strongest hit', g['Strongest hit'], '', 'claw'],
        ['Growth to elder', det['Total to elder (h)'] ? hm(num(det['Total to elder (h)']) * 60) : '', '', 'clock'],
        ['Group size', det['Group size'], '', 'pack'],
        ['Eggs', det['Clutch size'], '', 'egg'],
        ['Food lasts', det['Food lasts (min)'], 'min', 'food'],
        ['Water lasts', det['Water lasts (min)'], 'min', 'drop'],
        ['Max pouncers', det['Max pouncers'], '', 'claw'],
      ].filter(t => t[1]).map(t => { t[1] = String(t[1]).replace(/([a-z])([A-Z])/g, '$1 $2'); return t; });
      const c = dietColor(s.playable ? s.diet : 'ai');
      const pic = s.img ? `<img id="dpicImg" src="${esc(s.img.replace('.webp', '-adult.webp'))}" data-base="${esc(s.img.replace('.webp', ''))}" alt="${esc(s.name)}" onerror="this.onerror=null;this.src='${esc(s.img)}';this.classList.add('full')"><span class="dpic-stage" id="dpicStage">Adult</span>` : '<span class="ph">Photo coming soon</span>';
      let h = `<div class="dhero" style="--c:${c}"><div class="dpic" style="background-image:url(img/bg-${bgFor(s.name, det.Terrain, s.diet, s.playable)}.webp)">${pic}${CONCEPT.has(s.id) ? `<button class="dpic-concept" data-copen="${cid(s.id)}" data-alt="${esc(s.name)} concept art">✎ Concept art</button>` : ''}</div><div>
        <div class="dhead"><h1>${esc(s.name)}</h1><span class="chip ${dietClass(diet)}">${esc(s.playable ? s.diet : 'AI only')}</span>${det.Terrain ? `<span class="chip ghost">${esc(det.Terrain)}</span>` : ''}<div class="seg modeseg" id="modeseg"><button data-m="simple" class="${dinoMode === 'simple' ? 'on' : ''}">Simple</button><button data-m="adv" class="${dinoMode === 'adv' ? 'on' : ''}">Advanced</button></div></div>
        <div class="tiles">${tiles.slice(0, 8).map(t => `<div class="tile${String(t[1]).length > 14 ? ' long' : ''}">${hexIcon(t[3], 'ti')}<span>${esc(t[0])}</span><b>${esc(t[1])}</b>${t[2] ? `<i>${t[2]}</i>` : ''}</div>`).join('')}</div></div></div>`;
      if (tiles.length > 8) h += `<div class="tiles" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr));margin-top:10px">${tiles.slice(8).map(t => `<div class="tile">${hexIcon(t[3], 'ti')}<span>${esc(t[0])}</span><b>${esc(t[1])}</b>${t[2] ? `<i>${t[2]}</i>` : ''}</div>`).join('')}</div>`;

      const gs = s.growth || {};
      const hasGraphs = gs.head && gs.base;
      const ai = !s.playable;
      if (hasGraphs) h += `<div class="panel growbar${ai ? ' locked' : ''}">
          <div class="silwrap" id="silwrap"></div>
          <div class="gb-ctrl">
            <div class="slider-row"><div class="gval" id="gv">75 %</div>
              <input type="range" id="gr" min="1" max="100" value="75" aria-label="Growth"${ai ? ' disabled' : ''}>
              <div class="seg" id="gseg"><button data-e="prime" class="on"${ai ? ' disabled' : ''}>Prime</button><button data-e="frail"${ai ? ' disabled' : ''}>Frail</button></div></div>
            <div class="stage-tag" id="gstage"></div>${ai ? '<div class="note">AI only: this animal does not grow or age, so growth, Prime and Frail are switched off. Stats are the adult values.</div>' : ''}
            ${s.aging ? `<div class="age-row" id="agerow" hidden><span>Time after 100 %:</span><input type="range" id="ar" min="0" max="${Math.ceil(parseHM(s.aging.total) * 0.8)}" value="0" aria-label="Time after 100 %"><b id="av">0m</b><div class="age-bar" id="agebar"></div></div>` : ''}
          </div></div>`;
      h += `<div class="duo">`;
      if (hasGraphs) h += `<div class="fsec"><h2>Stats at this growth</h2><div class="panel statpanel"><div class="gstats" id="gstats"></div></div></div>`;
      h += ctlPanel(s.id);
      h += `</div>`;
      h += simpleView(s, gs);
      h += growCalcBox(s);
      const POUNCERS = ['omniraptor', 'austroraptor', 'troodon', 'allosaurus', 'herrerasaurus'];
      if (s.playable) h += `<details class="cdet fdet"><summary><span>Fight planner</span><i>Fight any dinosaur: attacks with keys, bleeding, blood and stamina${POUNCERS.includes(s.id) ? ', pounce, pin and grapple' : ''}. Click to show</i></summary><div class="mutcalc pcalc panel" id="tool-fight"></div></details>`;
      if (s.playable) h += `<div class="fsec"><h2 data-foldable="1">Mutation calculator</h2><div class="panel mutcalc" id="mutcalc"><p class="note">Loading mutations…</p></div></div>`;
      const CEXTRA = { maiasaura: ['troodon'] };
      if (CONCEPT.has(s.id)) { const src = `img/concept/${cid(s.id)}.webp`; h += `<details class="cdet"><summary><span>Concept art</span><i>Click to show</i></summary><figure class="concept"><a href="${src}" data-lbox><img src="${CPACK ? '' : `img/concept/t/${cid(s.id)}.webp`}" data-concept="${cid(s.id)}" alt="${esc(s.name)} concept art" loading="lazy"></a><figcaption>Official concept art by Tapwing for Afterthought. © Afterthought. Click to see it bigger. More on the <a href="#/page/concept">Concept art</a> page.</figcaption></figure>`; (CEXTRA[s.id] || []).forEach(n => { h += `<figure class="concept"><a href="img/concept/${n}.webp" data-lbox><img src="${CPACK ? '' : `img/concept/t/${n}.webp`}" data-concept="${n}" alt="${esc(s.name)} concept art" loading="lazy"></a></figure>`; }); h += `</details>`; }
      h += `<div class="adv-only">`;
      if (hasGraphs) h += `<div class="dtabs" role="tablist"><button data-tab="ov" class="${dinoTab === 'ov' ? 'on' : ''}">Overview</button><button data-tab="gr" class="${dinoTab === 'gr' ? 'on' : ''}">Graphs</button></div>`;
      h += `<div id="tab-ov"${hasGraphs && dinoTab === 'gr' ? ' hidden' : ''}>`;
      // growth slider

      // sheet blocks
      const bl = s.blocks.filter((b, i) => !(i < 2 && b.type === 'p'));
      if (s.muts && s.muts.list) { MUTG[s.id] = Object.assign(s.muts, { diet: s.diet });
        h += `<div class="fsec mutg"><h2 data-foldable="1">Mutation guide</h2><p class="note">The best order to take mutations on this dinosaur, worked out from the mutation formulas in the game code and its own stats. Pick the life you are on: the values grow with each entombed life. How you play still matters: this is what the numbers say.</p><div class="mutg-box" data-sp="${esc(s.id)}" data-full="1">${mgHtml(s.muts, mgTier(), true, s.id)}</div></div>`; }
      if (s.special && s.special.rows) { const sr = s.special.rows; h += `<div class="fsec"><h2>What makes it special</h2>${blocks([{ type: 'table', head: ['Topic', 'How it works', 'Status'], rows: sr }])}${sr.some(r => /Community/.test(r[2])) ? '<p class="note">🟡 rows: player knowledge from Evrima Quick Guide (evrimaquickguide.com), not found in the game files by us.</p>' : ''}</div>`; }
      h += htkBox(s);
      h += blocks(bl);

      // details table
      const dk = Object.keys(det).filter(k => k !== 'Species' && det[k] !== '');
      if (dk.length) {
        h += `<h2 data-closed="1">Breeding, survival and combat details <small class="h2n">${dk.length} values</small></h2>` + table({ head: ['Value', 'Amount'], rows: dk.map(k => [k, det[k]]) });
      }

      // full growth tables
      if (gs.head && gs.base) {
        h += `<h2 data-closed="1">Every 1 % of growth <small class="h2n">1 to 75 %, Prime and Frail 76 to 100 %</small></h2><div>
          <h3>Growth 1 to 75 %</h3>${table({ head: gs.head, rows: gs.base })}
          ${gs.prime ? `<h3>Elder Prime 75 to 100 %</h3>${table({ head: gs.head, rows: gs.prime })}` : ''}
          ${gs.frail ? `<h3>Elder Frail 75 to 100 %</h3>${table({ head: gs.head, rows: gs.frail })}` : ''}
          </div>`;
      }

      h += `</div>`;
      if (hasGraphs) h += `<div id="tab-gr"${dinoTab === 'gr' ? '' : ' hidden'}></div>`;
      h += `</div>`;
      h = `<div class="dview mode-${dinoMode}" id="dview">` + h + `</div>`;
      app._after = () => {
        document.querySelectorAll('#modeseg button').forEach(b => b.addEventListener('click', () => {
          dinoMode = b.dataset.m; try { localStorage.setItem('dinoMode', dinoMode); } catch (e) {}
          $('#dview').className = 'dview mode-' + dinoMode;
          document.querySelectorAll('#modeseg button').forEach(x => x.classList.toggle('on', x === b));
        }));
        wireDock($('#dview'));
        if (s.playable) { wireMutCalc(s); wireGrowCalc(s); }
        { const fd = document.querySelector('.fdet'); if (fd) fd.addEventListener('toggle', () => { if (fd.open) wireFight(s.id); }); }
        if (hasGraphs) { wireSlider(gs, s.aging); wireSil(s.id); if (s.playable) wirePic(); }
        wireHtk(s);
        if (!hasGraphs) return;
        let drawn = false;
        const show = (t) => {
          dinoTab = t;
          $('#tab-ov').hidden = t !== 'ov'; $('#tab-gr').hidden = t !== 'gr';
          document.querySelectorAll('.dtabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
          if (t === 'gr' && !drawn) { drawn = true; $('#tab-gr').innerHTML = graphsTab(s, c); wireCharts($('#tab-gr')); }
        };
        document.querySelectorAll('.dtabs button').forEach(b => b.addEventListener('click', () => show(b.dataset.tab)));
        if (dinoTab === 'gr') { dinoTab = 'ov'; show('gr'); }
      };
      return h;
    });
  }


  // In-game style hex HUD icons (own drawings in the style of the game's status hexes)
  const ICON = {
    foot: '<path d="M12 4.2c.9 0 1.4 1.6 1.4 4.3 0 1.6-.3 3-.6 4.1H11.2c-.3-1.1-.6-2.5-.6-4.1 0-2.7.5-4.3 1.4-4.3zM7.4 7.3c.8-.3 1.8.9 2.5 2.9.4 1.2.6 2.3.6 3.1l-1.4.6c-.6-.6-1.3-1.6-1.8-2.8-.7-1.9-.7-3.5.1-3.8zM16.6 7.3c.8.3.8 1.9.1 3.8-.5 1.2-1.2 2.2-1.8 2.8l-1.4-.6c0-.8.2-1.9.6-3.1.7-2 1.7-3.2 2.5-2.9zM9.6 14.2c.8-.5 1.6-.7 2.4-.7s1.6.2 2.4.7c.7.4.9 1.4.4 2.2-.4.6-1 .8-1.6.8-.4 0-.8-.2-1.2-.2s-.8.2-1.2.2c-.6 0-1.2-.2-1.6-.8-.5-.8-.3-1.8.4-2.2z"/>',
    drop: '<path d="M12 4.5c2.6 3.6 4.6 6.3 4.6 8.9a4.6 4.6 0 0 1-9.2 0c0-2.6 2-5.3 4.6-8.9z"/>',
    food: '<path d="M10.2 5.2h2v2.4c2.8.2 5 2.3 5 5.2 0 3.3-2.6 5.8-6 5.8-2.4 0-4.4-1.2-4.4-3.1 0-1.5 1.2-2.4 2.6-2.4 1 0 1.6.5 2.2.5.8 0 1.2-.6 1.2-1.3 0-.9-.8-1.6-2.6-1.8V5.2z"/>',
    heart: '<path d="M12 18.2s-6-3.7-6-8.1C6 8 7.5 6.6 9.3 6.6c1.2 0 2.1.6 2.7 1.5.6-.9 1.5-1.5 2.7-1.5C16.5 6.6 18 8 18 10.1c0 4.4-6 8.1-6 8.1z"/>',
    tooth: '<path d="M8 5.5c1.3-.6 2.6.2 4 .2s2.7-.8 4-.2c1.6.7 1.6 3 1 5-.5 1.6-.8 3.2-1.2 5-.3 1.6-.7 3-1.5 3-1 0-1-3.2-2.3-3.2s-1.3 3.2-2.3 3.2c-.8 0-1.2-1.4-1.5-3-.4-1.8-.7-3.4-1.2-5-.6-2-.6-4.3 1-5z"/>',
    claw: '<path d="M7 17.5c3.8-1 6.8-4.6 7.6-10.6l1.8-.4c-.2 6.8-3.6 11.4-8.6 12.6zM5.2 14.6c3-1 5.2-3.6 6-7.6l1.6-.2c-.4 4.8-3 8.2-7 9.2z"/>',
    speed: '<path d="M6 7.5l5 4.5-5 4.5V7.5zm6.4 0l5 4.5-5 4.5V7.5z"/>',
    bubble: '<circle cx="10" cy="14" r="3.4"/><circle cx="15.2" cy="9" r="2.2"/><circle cx="10.6" cy="7.4" r="1.4"/>',
    size: '<path d="M6 6h5v1.8H9.1l2.6 2.6-1.3 1.3-2.6-2.6V11H6V6zm12 12h-5v-1.8h1.9l-2.6-2.6 1.3-1.3 2.6 2.6V13H18v5z"/>',
    pack: '<circle cx="12" cy="8" r="2.3"/><circle cx="7.6" cy="15" r="2.3"/><circle cx="16.4" cy="15" r="2.3"/>',
    eye: '<path d="M12 7.5c3.6 0 6 2.6 7 4.5-1 1.9-3.4 4.5-7 4.5S6 13.9 5 12c1-1.9 3.4-4.5 7-4.5zm0 2.1a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8z"/>',
    egg: '<path d="M12 5c2.7 0 4.6 3.6 4.6 7.2 0 3.3-2 5.8-4.6 5.8s-4.6-2.5-4.6-5.8C7.4 8.6 9.3 5 12 5z"/>',
    clock: '<path d="M12 5.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zm-.9 2.6v4.6l3.6 2.2.9-1.5-2.7-1.6V8.1h-1.8z"/>',
    dna: '<text x="12" y="15.6" text-anchor="middle" font-size="9" font-family="serif" font-style="italic" fill="currentColor">βα</text>',
  };
  const GAME_ICON = { foot: 'stamina', food: 'hunger', drop: 'thirst' };  // real HUD icons from the game files
  const hexIcon = (k, cls = '') => GAME_ICON[k] ? `<img class="hexi gimg ${cls}" src="img/ui/${GAME_ICON[k]}.png" alt="" aria-hidden="true">` : `<svg class="hexi ${cls}" viewBox="0 0 24 24" aria-hidden="true"><polygon class="hx" points="12,1.6 21,6.8 21,17.2 12,22.4 3,17.2 3,6.8"/><g class="ic">${ICON[k] || ''}</g></svg>`;

  let dinoTab = 'ov';
  let dinoMode = 'simple'; try { dinoMode = localStorage.getItem('dinoMode') || 'simple'; } catch (e) {}

  // Simple view: only the numbers most players look for
  function simpleView(s, gs) {
    const det = s.details || {}, a = s.aging;
    let h = `<div class="simple-only">`;
    // diet tiers
    const d = DJ.diet[s.id];
    if (s.playable && s.diet !== 'Herbivore' || d) {
      h += `<div class="sdiet">` + (d ? ['a', 'b', 'g'].map(k => `<div class="sdiet-c n-${k}"><div class="sdiet-h"><img src="img/ui/${NUT[k][2]}.png" alt="${NUT[k][0]}"><b>${NUT[k][1]}</b></div><div class="sdiet-f">${d[k].map(f => `<i>${esc(dietName(f))}</i>`).join('')}</div></div>`).join('')
        : `<div class="sdiet-c none"><img src="img/ui/alpha.png" alt=""><div><b>Preferred food</b><span>Not collected yet for this dinosaur. <a href="#/page/food">Food &amp; diet</a></span></div></div>`) + `</div>`;
      if (d) h += `<p class="note sdiet-src">Food list from ${esc(dietSrc(s.id))}. Where each food lives: <a href="#/page/food">Food &amp; diet</a></p>`;
    }
    if (s.muts && s.muts.list) { MUTG[s.id] = Object.assign(s.muts, { diet: s.diet }); h += `<div class="panel scard smut"><h3>Best mutations for the ${esc(s.name)}</h3><div class="mutg-box" data-sp="${esc(s.id)}" data-full="0">${mgHtml(s.muts, mgTier(), false, s.id)}</div><p class="note">Full list with numbers: switch to <b>Advanced</b>.</p></div>`; }
    if (s.special && s.special.simple) h += `<div class="panel scard sspec"><h3>What makes the ${esc(s.name)} special</h3><ul class="sul">${s.special.simple.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="note">Exact numbers and formulas: switch to <b>Advanced</b>.</p></div>`;
    h += `<div class="sgrid">`;
    // growth stages
    if (gs.base) {
      const col = n => gs.head.indexOf(n);
      const iHP = col('HP = Weight = Blood pool (kg)'), iSp = col('Sprint (km/h)'), iBf = col('Bite force');
      const r = (name, row, hp, sp, bf, cls = '') => `<tr class="${cls}"><td>${name}</td><td>${esc(row[0])}</td><td>${esc(row[iHP])}</td><td>${esc(hp ?? row[iHP])}</td><td>${esc(sp ?? row[iSp])}</td><td>${esc(bf ?? row[iBf])}</td></tr>`;
      const at = p => gs.base[Math.min(p, gs.base.length) - 1];
      let rows = r('Hatchling', at(1)) + r('Juvenile', at(25)) + r('Sub adult', at(50)) + r('Adult', at(75));
      const low = (row, mult, i) => fmt(num(row[i]) * mult, String(row[i]).includes('.') ? String(row[i]).split('.')[1].length : 0);
      if (gs.prime) { const p = gs.prime[gs.prime.length - 1]; rows += r('Elder Prime', p, null, null, null, 'pr') + r('Prime, lowest', ['after ' + (a ? a.prime.lowest : '')].concat(p.slice(1)), low(p, AGE.prime.hp, iHP), low(p, AGE.prime.sprint, iSp), low(p, AGE.prime.attack, iBf), 'pr dim'); }
      if (gs.frail) { const p = gs.frail[gs.frail.length - 1]; rows += r('Elder Frail', p, null, null, null, 'fr') + r('Frail, lowest', ['after ' + (a ? a.frail.lowest : '')].concat(p.slice(1)), low(p, AGE.frail.hp, iHP), low(p, AGE.frail.sprint, iSp), low(p, AGE.frail.attack, iBf), 'fr dim'); }
      h += `<div class="panel scard"><h3>Growth stages</h3><table class="stbl"><thead><tr><th>Stage</th><th>Growth</th><th>Weight (kg)</th><th>HP</th><th>Sprint (km/h)</th><th>Bite force</th></tr></thead><tbody>${rows}</tbody></table>
        <p class="note">Prime or Frail is decided at 75 %. When an elder gets old, HP, speed and bite drop, but the weight stays the same.</p></div>`;
    }
    // attacks used in game
    const ai = s.blocks.findIndex(b => b.type === 'h' && /^Attacks/.test(b.text || b.title || ''));
    const at = ai >= 0 ? s.blocks.slice(ai + 1).find(b => b.type === 'table') : null;
    if (at && at.head) {
      const ig = at.head.indexOf('In game'), dm = at.head.indexOf('Damage'), bl = at.head.indexOf('Can bleed'), sc = at.head.indexOf('Stamina cost');
      const live = at.rows.filter(x => ig < 0 || /^(✅|↪)/.test(String(x[ig])));
      if (live.length) h += `<div class="panel scard"><h3>Attacks</h3><table class="stbl"><thead><tr><th>Attack</th><th>Damage</th><th>Stamina</th><th>Bleed</th></tr></thead><tbody>${live.map(x => `<tr><td>${esc(String(x[0]).replace(/([a-z])([A-Z])/g, '$1 $2'))}</td><td>${esc(x[dm])}</td><td>${esc(sc >= 0 ? x[sc] : '')}</td><td>${/yes|true|✅/i.test(String(x[bl])) ? 'Yes' : 'No'}</td></tr>`).join('')}</tbody></table></div>`;
    }
    h += `</div><div class="sgrid s3">`;
    h += `<div class="panel scard"><h3>Food &amp; water</h3><div class="sfw">
      <div>${hexIcon('food', 'ti')}<span>Stomach empties</span><b>${esc(det['Food lasts (min)'] || '?')} min</b></div>
      <div>${hexIcon('drop', 'ti')}<span>Water runs out</span><b>${esc(det['Water lasts (min)'] || '?')} min</b></div></div>
      <p class="note">Time from full to empty while standing still.</p></div>`;
    if (a) h += `<div class="panel scard"><h3>After 100 %: aging</h3><ul class="sul">
      <li><b class="c-pr">Prime:</b> full stats until ${esc(a.prime.hold)}, lowest from ${esc(a.prime.lowest)} (HP ${esc(a.prime.hp[0])} → ${esc(a.prime.hp[1])})</li>
      <li><b class="c-fr">Frail:</b> full stats until ${esc(a.frail.hold)}, lowest from ${esc(a.frail.lowest)} (HP ${esc(a.frail.hp[0])} → ${esc(a.frail.hp[1])})</li>
      <li>Times count from hatching, in real time. The server growth multiplier does not change them.</li></ul>
      <a href="#/page/aging">Elder aging, all dinosaurs</a></div>`;
    h += `<div class="panel scard"><h3>Breeding</h3><div class="sfw">
      <div>${hexIcon('egg', 'ti')}<span>Eggs</span><b>${esc(det['Clutch size'] || '?')}</b></div>
      <div>${hexIcon('pack', 'ti')}<span>Group size</span><b>${esc(det['Group size'] || '?')}</b></div>
      <div>${hexIcon('clock', 'ti')}<span>Growth to elder</span><b>${esc(a ? a.total : '?')}</b></div></div></div>`;
    h += `</div><p class="note smore">Want every number, graphs and the 1 % tables? Switch to <b>Advanced</b> at the top.</p></div>`;
    return h;
  }
  const C_GROW = '#7fe0ec', C_PRIME = '#e8b84a', C_FRAIL = '#e0705a';

  function niceTicks(lo, hi, n) {
    if (hi === lo) { hi = lo + 1; }
    const span = hi - lo, step0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= step0);
    const a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step, t = [];
    for (let v = a; v <= b + step / 2; v += step) t.push(+v.toFixed(10));
    return t;
  }
  const short = (v) => Math.abs(v) >= 10000 ? (v / 1000).toFixed(v % 1000 ? 1 : 0) + 'k' : Math.abs(v) >= 100 ? Math.round(v).toLocaleString('en') : +v.toFixed(2) + '';

  // series: [{name, color, pts:[[x,y]]}]
  function chart(o) {
    const W = 560, H = 250, L = 52, R = 14, T = 14, B = 34;
    const all = o.series.flatMap(s => s.pts);
    const xs = all.map(p => p[0]), ys = all.map(p => p[1]);
    const x0 = o.xmin ?? Math.min(...xs), x1 = o.xmax ?? Math.max(...xs);
    let ylo = Math.min(...ys), yhi = Math.max(...ys);
    if (o.zero !== false) ylo = Math.min(0, ylo);
    const yt = niceTicks(ylo, yhi, 4), y0 = yt[0], y1 = yt[yt.length - 1];
    const X = v => L + (v - x0) / (x1 - x0) * (W - L - R), Y = v => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
    const xt = o.xticks || niceTicks(x0, x1, 5).filter(v => v >= x0 && v <= x1);
    let g = '';
    yt.forEach(v => { g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${short(v)}</text>`; });
    xt.forEach(v => { g += `<text x="${X(v)}" y="${H - B + 18}" text-anchor="middle">${o.xfmt ? o.xfmt(v) : v}</text>`; });
    (o.bands || []).forEach(b => { g += `<rect x="${X(b[0])}" y="${T}" width="${X(b[1]) - X(b[0])}" height="${H - T - B}" class="band"/><text x="${(X(b[0]) + X(b[1])) / 2}" y="${T + 13}" text-anchor="middle" class="band-t">ELDER</text>`; });
    o.series.forEach(s => {
      const d = s.pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('');
      g += `<path d="${d}" class="ser s-${String(s.name).toLowerCase()}" fill="none" stroke="${s.color}" style="color:${s.color}" stroke-width="2.4" stroke-linejoin="round"${s.dash ? ' stroke-dasharray="6 4"' : ''}/>`;
    });
    const data = encodeURIComponent(JSON.stringify({ x0, x1, y0, y1, W, H, L, R, T, B, s: o.series.map(s => ({ n: s.name, c: s.color, p: s.pts })), u: o.unit || '', xl: o.xlabel || '' , xf: o.xkind || 'pct' }));
    return `<div class="chart"><div class="chart-h"><h4>${o.icon ? hexIcon(o.icon) : ''}${esc(o.title)}</h4>${o.unit ? `<span>${esc(o.unit)}</span>` : ''}</div>
      <div class="chart-b" data-chart="${data}"><svg viewBox="0 0 ${W} ${H}">${g}
      <line class="hover-l" x1="0" x2="0" y1="${T}" y2="${H - B}" style="display:none"/></svg><div class="tip" hidden></div></div></div>`;
  }

  function wireCharts(root) {
    const groups = new Map();
    root.querySelectorAll('[data-chart]').forEach(el => {
      const d = JSON.parse(decodeURIComponent(el.dataset.chart));
      const svg = el.querySelector('svg'), line = svg.querySelector('.hover-l'), tip = el.querySelector('.tip');
      const NS = 'http://www.w3.org/2000/svg';
      const X = v => d.L + (v - d.x0) / (d.x1 - d.x0) * (d.W - d.L - d.R), Y = v => d.T + (1 - (v - d.y0) / (d.y1 - d.y0)) * (d.H - d.T - d.B);
      const dots = d.s.map(s => { const c = document.createElementNS(NS, 'circle'); c.setAttribute('r', '4.5'); c.setAttribute('class', 'hover-d s-' + s.n.toLowerCase()); c.style.display = 'none'; c.style.fill = s.c; svg.appendChild(c); return c; });
      const xlab = document.createElementNS(NS, 'text'); xlab.setAttribute('class', 'hover-x'); xlab.setAttribute('text-anchor', 'middle'); xlab.style.display = 'none'; svg.appendChild(xlab);
      const hide = () => { line.style.display = 'none'; tip.hidden = true; dots.forEach(c => c.style.display = 'none'); xlab.style.display = 'none'; el.classList.remove('hov'); };
      const show = (xv, main) => {
        if (xv < d.x0 - 1 || xv > d.x1 + 1) { hide(); return; }
        let near = null;
        const hits = d.s.map(s => {
          let best = null; s.p.forEach(p => { if (!best || Math.abs(p[0] - xv) < Math.abs(best[0] - xv)) best = p; });
          if (!best || Math.abs(best[0] - xv) > (d.x1 - d.x0) * 0.03) return null;
          if (near == null || Math.abs(best[0] - xv) < Math.abs(near - xv)) near = best[0];
          return best;
        });
        if (near == null) { hide(); return; }
        const lx = X(near);
        line.setAttribute('x1', lx); line.setAttribute('x2', lx); line.style.display = '';
        hits.forEach((p, i) => { const c = dots[i]; if (!p) { c.style.display = 'none'; return; } c.setAttribute('cx', X(p[0])); c.setAttribute('cy', Y(p[1])); c.style.display = ''; });
        const head = d.xf === 'time' ? hm(near) + ' after 100 %' : near + ' % growth';
        xlab.textContent = d.xf === 'time' ? hm(near) : near + ' %'; xlab.setAttribute('x', lx); xlab.setAttribute('y', d.H - d.B + 18); xlab.style.display = '';
        const u = d.u ? ' ' + esc(d.u) : '';
        const rows = hits.map((p, i) => p ? `<div><i style="background:${d.s[i].c}" class="s-${d.s[i].n.toLowerCase()}"></i>${esc(d.s[i].n)} <b>${fmt(p[1], p[1] >= 100 ? 0 : p[1] >= 10 ? 1 : 3)}${u}</b></div>` : '').join('');
        tip.innerHTML = (main ? `<div class="tip-h">${head}</div>` : '') + rows;
        tip.classList.toggle('tip-mini', !main);
        tip.hidden = false; el.classList.add('hov');
        const r = svg.getBoundingClientRect(), left = lx / d.W * r.width;
        let tl = left + 12;
        if (tl + tip.offsetWidth > r.width) tl = Math.max(0, left - tip.offsetWidth - 12);
        tip.style.left = tl + 'px';
      };
      const ctl = { el, d, show, hide };
      const key = (el.closest('.charts') || root);
      const gk = d.xf;
      if (!groups.has(key)) groups.set(key, {});
      const g = groups.get(key); (g[gk] = g[gk] || []).push(ctl);
      const move = (ev) => {
        const r = svg.getBoundingClientRect();
        const px = (ev.clientX - r.left) / r.width * d.W;
        const xv = d.x0 + (px - d.L) / (d.W - d.L - d.R) * (d.x1 - d.x0);
        g[gk].forEach(c => c.show(xv, c === ctl));
      };
      // click pins the line on every chart of this group, click again to let it follow the mouse
      const pinK = '_pin_' + gk;
      const xvOf = (ev) => { const r = svg.getBoundingClientRect(); return d.x0 + ((ev.clientX - r.left) / r.width * d.W - d.L) / (d.W - d.L - d.R) * (d.x1 - d.x0); };
      el.addEventListener('mousemove', ev => { if (g[pinK] == null) move(ev); });
      el.addEventListener('touchstart', e => move(e.touches[0]), { passive: true });
      el.addEventListener('touchmove', e => move(e.touches[0]), { passive: true });
      el.addEventListener('mouseleave', () => { if (g[pinK] == null) g[gk].forEach(c => c.hide()); });
      el.addEventListener('click', ev => {
        if (g[pinK] != null) { g[pinK] = null; g[gk].forEach(c => c.el.classList.remove('pinned')); move(ev); return; }
        g[pinK] = xvOf(ev); g[gk].forEach(c => { c.el.classList.add('pinned'); c.show(g[pinK], c === ctl); });
      });
    });
  }

  function graphsTab(s, color) {
    const gs = s.growth, head = gs.head;
    const pct = r => num(r[0]);
    const col = (rows, i) => rows.map(r => [pct(r), num(r[i])]).filter(p => isFinite(p[0]) && isFinite(p[1]));
    const WANT = [
      ['HP = Weight = Blood pool (kg)', 'Health / weight', 'kg', 'heart'],
      ['Bite force', 'Bite damage', '', 'tooth'],
      ['Attack power (x)', 'Attack power', 'x', 'claw'],
      ['Sprint (km/h)', 'Sprint speed', 'km/h', 'speed'],
      ['Trot (km/h)', 'Trot speed', 'km/h', 'speed'],
      ['Walk (km/h)', 'Walk speed', 'km/h', 'speed'],
      ['Fast swim (km/h)', 'Fast swim', 'km/h', 'drop'],
      ['Max stamina', 'Max stamina', '', 'foot'],
      ['Max oxygen', 'Max oxygen', '', 'bubble'],
      ['Body scale (x)', 'Body size', 'x', 'size'],
      ['Pack value', 'Pack value', '', 'pack'],
      ['Night vision range', 'Night vision range', '', 'eye'],
    ];
    let out = `<p class="note">Each line shows how a stat grows from hatchling to 100 %. Up to 75 % every dinosaur is the same; after that the line splits into <b style="color:${C_PRIME}">Prime</b> and <b style="color:${C_FRAIL}">Frail</b> elders. Move the mouse over any chart: a line follows it on every chart at once, so you can read all stats for the same growth stage. Click to pin the line at that growth, click again to let it move.</p>
      <div class="legend"><span><i class="s-growing" style="background:${C_GROW}"></i>Growing (1 to 75 %)</span><span><i class="s-prime" style="background:${C_PRIME}"></i>Elder Prime</span><span><i class="s-frail" style="background:${C_FRAIL}"></i>Elder Frail</span></div><div class="charts">`;
    WANT.forEach(([key, title, unit, icon]) => {
      const i = head.indexOf(key); if (i < 0) return;
      const base = col(gs.base, i), prime = gs.prime ? col(gs.prime, i) : [], frail = gs.frail ? col(gs.frail, i) : [];
      const vals = base.concat(prime, frail).map(p => p[1]);
      if (!vals.length || Math.max(...vals) === Math.min(...vals) || Math.max(...vals) === 0) return;
      const series = [{ name: 'Growing', color: C_GROW, pts: base }];
      if (prime.length) series.push({ name: 'Prime', color: C_PRIME, pts: prime });
      if (frail.length) series.push({ name: 'Frail', color: C_FRAIL, pts: frail });
      out += chart({ title, unit, icon, series, xmin: 1, xmax: 100, xticks: [1, 25, 50, 75, 100], xfmt: v => v + ' %', bands: [[75, 100]] });
    });
    // elder aging over time
    if (s.aging) {
      const tot = parseHM(s.aging.total), max = Math.ceil(tot * 0.8);
      const mk = (k, stat, base) => {
        const m = AGE[k], hold = tot * m.hold, dec = tot * m.dec, b = num(base);
        const pts = []; for (let t = 0; t <= max; t += Math.max(1, Math.round(max / 120))) { const f = Math.max(0, Math.min(1, (t - hold) / dec)); pts.push([t, b * (1 + (m[stat] - 1) * f)]); }
        return pts;
      };
      const hourTicks = []; const stepH = max > 1200 ? 300 : max > 600 ? 120 : 60; for (let t = 0; t <= max; t += stepH) hourTicks.push(t);
      out += `</div><h2>Elder aging after 100 %</h2><p class="note">What happens when the dinosaur keeps playing after reaching 100 %. Stats stay full for a while, then drop to the lowest value. Time counts only while you play and is not changed by the server's growth multiplier.</p><div class="charts">`;
      [['hp', 'Max HP after 100 %', 'kg', 'heart'], ['sprint', 'Sprint after 100 %', 'km/h', 'speed'], ['attack', 'Attack power after 100 %', 'x', 'claw'], ['stamina', 'Max stamina after 100 %', '', 'foot']].forEach(([k, title, unit, icon]) => {
        const series = [];
        if (s.aging.prime && s.aging.prime[k]) series.push({ name: 'Prime', color: C_PRIME, pts: mk('prime', k, s.aging.prime[k][0]) });
        if (s.aging.frail && s.aging.frail[k]) series.push({ name: 'Frail', color: C_FRAIL, pts: mk('frail', k, s.aging.frail[k][0]) });
        if (series.length) out += chart({ title, unit, icon, series, xmin: 0, xmax: max, xticks: hourTicks, xfmt: v => (v / 60) + 'h', xkind: 'time', zero: false });
      });
    }
    return out + '</div>';
  }

  // the photo at the top follows the growth slider: young below 25 %, mid 25 to 74 %, adult from 75 %
  function wirePic() {
    const img = $('#dpicImg'), gr = $('#gr'); if (!img || !gr) return;
    const base = img.dataset.base, lbl = $('#dpicStage');
    const preStages = () => /pteranodon/.test(base) || (window.requestIdleCallback || setTimeout)(() => ['young', 'mid'].forEach(st => { const p = new Image(); p.src = `${base}-${st}.webp`; }));
    if (img.complete) preStages(); else img.addEventListener('load', preStages, { once: true });
    let cur = 'adult';
    const upd = () => {
      const v = +gr.value, st = v < 25 ? 'young' : v < 75 ? 'mid' : 'adult';
      if (lbl) lbl.textContent = v < 25 ? 'Hatchling / juvenile' : v < 75 ? 'Sub adult' : v > 75 ? 'Elder' : 'Adult';
      if (st === cur) return; cur = st;
      // missing stage photo: keep the adult one instead of a broken or wrong picture
      if (/pteranodon/.test(base) && st !== 'adult') return;
      const want = `${base}-${st}.webp`, t = new Image();
      t.onload = () => { img.classList.add('swap'); setTimeout(() => { img.src = want; img.classList.remove('swap'); }, 120); };
      t.onerror = () => { if (!img.src.endsWith('-adult.webp')) img.src = `${base}-adult.webp`; };
      t.src = want;
    };
    gr.addEventListener('input', upd);
  }

  function wireSil(id) {
    const wrap = $('#silwrap'); if (!wrap) return;
    load('silhouettes.json').then(all => {
      const m = all[id]; if (!m) { wrap.remove(); return; }
      const layers = (m.human ? ['human'] : []).concat(m.stages);
      wrap.innerHTML = `<div class="sil" style="aspect-ratio:${m.w}/${m.h}">${layers.map(n => `<img src="img/sil/${id}-${n}.png" data-st="${n}" alt="">`).join('')}</div><div class="sil-label" id="sillbl"></div>`;
      const panel = wrap.closest('.panel');
      if (panel && !panel.querySelector('.ecg')) {
        let d = 'M0 22'; for (let x = 0; x < 1200; x += 60) d += ` L${x + 14} 22 L${x + 18} 18 L${x + 22} 22 L${x + 28} 22 L${x + 31} 4 L${x + 34} 30 L${x + 37} 22 L${x + 46} 22 L${x + 50} 16 L${x + 55} 22 L${x + 60} 22`;
        panel.insertAdjacentHTML('beforeend', `<svg class="ecg" viewBox="0 0 1200 34" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg>`);
      }
      const stageAt = (v) => {
        const st = m.stages;
        if (v >= 75) return 'adult';
        if (st.length === 4) return v >= 50 ? 'subadult' : v >= 25 ? 'juvenile' : 'hatchling';
        if (st.length === 3) return v >= 25 ? 'juvenile' : 'hatchling';
        return 'hatchling';
      };
      const NAMES = { hatchling: 'Hatchling', juvenile: 'Juvenile', subadult: 'Sub adult', adult: 'Adult' };
      const gr = $('#gr');
      const upd = () => {
        const v = +gr.value, cur = stageAt(v);
        gr.style.setProperty('--p', ((v - 1) / 99 * 100) + '%');
        wrap.querySelectorAll('img').forEach(i => { i.classList.toggle('on', i.dataset.st === cur); i.classList.toggle('hum', i.dataset.st === 'human'); });
        $('#sillbl').textContent = NAMES[cur] + (v > 75 ? ' (elder)' : '') + ' · silhouette sizes from the game, person for scale';
      };
      gr.addEventListener('input', upd); upd();
    });
  }

  function wireSlider(gs, aging) {
    let elder = 'prime';
    const gr = $('#gr'), seg = $('#gseg'), ar = $('#ar');
    const tot = aging ? parseHM(aging.total) : 0;
    const CORE = ['HP = Weight = Blood pool (kg)', 'Attack power (x)', 'Max stamina', 'Trot (km/h)', 'Sprint (km/h)', 'Fast swim (km/h)', 'Bite force'];
    const AGED = { 'HP = Weight = Blood pool (kg)': 'hp', 'Sprint (km/h)': 'sprint', 'Fast swim (km/h)': 'sprint', 'Attack power (x)': 'attack', 'Bite force': 'attack', 'Max stamina': 'stamina' };
    const render = () => {
      const v = +gr.value;
      $('#gv').textContent = v + ' %';
      let row;
      if (v <= 75) row = gs.base[v - 1];
      else row = (gs[elder] || gs.base).find(r => num(r[0]) === v) || (gs[elder] || [])[v - 76];
      seg.classList.toggle('pre', v <= 75);
      // elder aging: only at 100 %
      let f = 0, m = null;
      const agerow = $('#agerow');
      if (agerow) {
        agerow.hidden = v !== 100;
        if (v === 100) {
          m = AGE[elder];
          const t = +ar.value, hold = tot * m.hold, dec = tot * m.dec, max = tot * 0.8;
          f = Math.max(0, Math.min(1, (t - hold) / dec));
          $('#av').textContent = hm(t);
          const pct = (x) => (100 * x / max).toFixed(2) + '%';
          $('#agebar').innerHTML = `<div class="bar"><div class="hold" style="width:${pct(hold)}"></div><div class="dec" style="left:${pct(hold)};width:${pct(dec)}"></div><div class="mark" style="left:${pct(Math.min(t, max))}"></div></div>
            <div class="bar-legend"><span>Full stats for ${hm(hold)}</span><span>${f === 0 ? 'no drop yet' : f === 1 ? 'lowest stats' : Math.round(f * 100) + ' % of the drop'}</span><span>Lowest from ${hm(hold + dec)}</span></div>`;
        }
      }
      const stage = v < 25 ? 'Hatchling' : v < 50 ? 'Juvenile' : v < 75 ? 'Sub adult' : v === 75 ? 'Adult' : 'Elder ' + (elder === 'prime' ? 'Prime' : 'Frail');
      $('#gstage').innerHTML = esc(stage) + (v <= 75 ? ` <span class="pf-hint">· ${elder === 'prime' ? 'Prime' : 'Frail'} applies from 76 %, every dinosaur has the same stats up to 75 %</span>` : v === 100 && aging ? ` <span class="pf-hint">· move the time slider to see elder aging (${elder === 'prime' ? 'tested in game' : 'same formula, not tested yet'}); weight does not drop, only HP</span>` : '');
      if (!row) { $('#gstats').innerHTML = '<span class="note">No data</span>'; return; }
      $('#gstats').innerHTML = gs.head.slice(1).map((hh, i) => {
        let val = row[i + 1];
        if (val === undefined || val === '') return '';
        const cl = CORE.includes(hh) ? ['core'] : [];
        let label = hh;
        if (m && f > 0 && AGED[hh]) {
          const orig = val, base = num(val), mult = m[AGED[hh]], dec = String(val).split('.')[1];
          val = fmt(base * (1 + (mult - 1) * f), dec ? dec.length : 0); cl.push('aged');
          if (AGED[hh] === 'hp') label = `HP (weight stays ${orig} kg)`;
        }
        return `<div class="${cl.join(' ')}"><span>${esc(label)}</span><b>${esc(val)}</b></div>`;
      }).join('');
    };
    gr.addEventListener('input', render);
    if (ar) ar.addEventListener('input', render);
    seg.querySelectorAll('button').forEach(b => b.onclick = () => { elder = b.dataset.e; seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); render(); });
    render();
  }

  function wireAging(a) {
    const tot = parseHM(a.total);
    const ar = $('#ar');
    const render = () => {
      const t = +ar.value;
      $('#av').textContent = hm(t);
      $('#agewrap').innerHTML = ['prime', 'frail'].map(k => {
        const m = AGE[k], d = a[k];
        const hold = tot * m.hold, dec = tot * m.dec, max = tot * 0.8;
        const f = Math.max(0, Math.min(1, (t - hold) / dec));
        const val = (base, mult, digits) => fmt(num(base) * (1 + (mult - 1) * f), digits);
        const pct = (x) => (100 * x / max).toFixed(2) + '%';
        return `<div class="age-card"><h4>Elder ${k === 'prime' ? 'Prime' : 'Frail'}</h4>
          <div class="note">Full stats for ${hm(hold)}, lowest from ${hm(hold + dec)}</div>
          <div class="bar"><div class="hold" style="width:${pct(hold)}"></div><div class="dec" style="left:${pct(hold)};width:${pct(dec)}"></div><div class="mark" style="left:${pct(Math.min(t, max))}"></div></div>
          <div class="bar-legend"><span>100 %</span><span>${f === 0 ? 'full stats' : f === 1 ? 'lowest' : Math.round(f * 100) + ' % of the drop'}</span></div>
          <div class="gstats">
            <div><span>Max HP</span><b>${val(d.hp[0], m.hp, 0)}</b></div>
            <div><span>Sprint (km/h)</span><b>${val(d.sprint[0], m.sprint, 1)}</b></div>
            <div><span>Attack power</span><b>${val(d.attack[0], m.attack, 3)}</b></div>
            <div><span>Max stamina</span><b>${val(d.stamina[0], m.stamina, 0)}</b></div>
          </div></div>`;
      }).join('');
    };
    ar.addEventListener('input', render);
    render();
  }

  // ------------------------------------------------------------------ generic page
  // ------------------------------------------------------------------ mutation calculator (formulas from the client game code)
  function wirePounce(b) {
    const box = $('#tool-pounce'); if (!box) return;
    const D = b.data, SP = D.sp, POU = D.pou;
    const ids = Object.keys(SP).filter(k => SP[k].pl).sort((a, b2) => SP[a].n.localeCompare(SP[b2].n));
    const st = { me: b.preset || 'omniraptor', mg: 75, me_el: 'prime', n: 2, diff: 0, gs: [75, 75, 75, 75, 75, 75], els: ['prime', 'prime', 'prime', 'prime', 'prime', 'prime'], tg: 'carnotaurus', tgg: 75, tg_el: 'prime', hp: 100, bl: 100, sta: 100, mySta: 100, hits: {} };
    if (!Array.isArray(st.els)) st.els = Array(6).fill(st.me_el || 'prime');
    const elOf = i => st.diff && i > 0 ? (st.els[i] || st.me_el) : st.me_el;
    const showPl = () => { const g = document.getElementById('pc-gs'); if (g) g.querySelectorAll('[data-pl]').forEach(l => { l.hidden = +l.dataset.pl === 0 || +l.dataset.pl >= st.n; }); const e = document.getElementById('pc-gs-none'); if (e) e.hidden = st.n > 1; };
    try { const q = new URLSearchParams((location.hash.split('?')[1]) || '').get('pc'); if (q) Object.assign(st, JSON.parse(atob(q))); } catch (e) {}
    const row = (id, g, el) => { const s = SP[id]; g = Math.max(1, Math.min(100, Math.round(g))); if (g <= 75) return s.base[g - 1]; const t = el === 'frail' ? s.frail : s.prime; return t.find(r => num(r[0]) === g) || t[Math.min(t.length - 1, g - 75)] || s.base[74]; };
    const W = (id, g, el) => row(id, g, el)[0], AP = (id, g, el) => row(id, g, el)[1], MS = (id, g, el) => row(id, g, el)[2], LCM = (id, g, el) => row(id, g, el)[3];
    const F = (x, d = 1) => fmt(x, d), P = x => fmt(x * 100, 0) + ' %';
    const opt = (list, sel) => list.map(k => `<option value="${k}"${k === sel ? ' selected' : ''}>${esc(SP[k].n)}</option>`).join('');
    const seg = (k, a) => `<div class="seg mc-seg" data-k="${k}">${a.map(([v, l]) => `<button data-v="${v}" class="${(k === 'lvmv' ? L.mv : st[k]) == v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    const sl = (k, min, max, lab, unit = '') => `<label>${lab} <input type="range" data-r="${k}" min="${min}" max="${max}" value="${st[k]}"><b data-rv="${k}">${st[k]}${unit}</b></label>`;
    const HITS = (me, w0, tW) => me.hits.map(h => h.length > 3 ? [w0 >= tW ? 'Drop (knockdown)' : 'Drop (stagger)', w0 >= tW ? h[1] : h[3], h[2]] : h);
    function draw() {
      const me = POU[st.me], tgS = SP[st.tg], maxP = Math.max(1, tgS.mp || 6), n = Math.min(st.n, maxP);
      const gsOf = i => st.diff && i > 0 ? st.gs[i] : st.mg;
      const myW = Array.from({ length: n }, (_, i) => W(st.me, gsOf(i), elOf(i)));
      const sumW = myW.reduce((a, x) => a + x, 0);
      const tW = W(st.tg, st.tgg, st.tg_el), tL = LCM(st.tg, st.tgg, st.tg_el);
      const avg = Math.max(0.01, Math.min(1, st.hp / 100)) / 3 + Math.max(0.01, Math.min(1, st.bl / 100)) / 3 + Math.max(0.01, Math.min(1, st.sta / 100)) / 3;
      const out = [];
      // pounce result (first pouncer)
      const w0 = myW[0];
      let res, resCls;
      if (tL == null) { res = 'PIN (this species has no latch curve, so the pin check always passes, game code, not tested)'; resCls = 'ok'; }
      else if (w0 >= tW * tL) { res = 'PIN: you weigh at least target weight x latch carry (' + F(tW) + ' x ' + F(tL, 2) + ' = ' + F(tW * tL) + ' kg)'; resCls = 'ok'; }
      else { res = 'LATCH: you are too light to pin (need ' + F(tW * tL) + ' kg, you have ' + F(w0) + ' kg). You hang on and your pack can grapple it.'; resCls = 'mid'; }
      if (st.tg === 'triceratops' && tW >= 7 * w0 && !(tL == null || w0 >= tW * tL)) res += ' Careful: from the front a Triceratops 7x your weight picks you up on its horns.';
      if (st.tg === 'kentrosaurus') res += ' Kentrosaurus: from behind you get deflected by the spikes, and its defensive stance facing you bounces you off.';
      // grapple
      let gr;
      if (tL == null) gr = ['bad', 'Cannot be grappled: this species has no latch carry curve (game code).'];
      else {
        const need = tW * tL * avg, minW = tW * 0.25;
        const ratio = sumW / (tW * tL);
        if (sumW < minW) gr = ['bad', `No grapple: your ${n === 1 ? 'weight' : 'pack'} (${F(sumW)} kg) is under 25 % of the target (${F(minW)} kg).`];
        else if (sumW >= need) gr = ['ok', `GRAPPLE now: ${F(sumW)} kg of pouncers >= ${F(need)} kg needed.`];
        else if (ratio >= 0.01) gr = ['mid', `Not yet: needs ${F(need)} kg, you have ${F(sumW)} kg. Possible when the target's average of health, blood and stamina is ${P(Math.min(1, ratio))} or lower.`];
        else gr = ['bad', 'Out of reach for your group.'];
      }
      if (me.drop) {
        const kd = w0 >= tW;
        res = kd ? `KNOCKDOWN: you weigh at least as much as the target (${F(w0)} kg vs ${F(tW)} kg), so a drop hit uses the knockdown damage.` : `STAGGER: the target is heavier than you (${F(tW)} kg vs ${F(w0)} kg), so a drop hit uses the stagger damage.`;
        resCls = kd ? 'ok' : 'mid';
        gr = ['mid', `Herrerasaurus cannot pounce, pin or grapple. Your group of ${st.n} hits with drops and bites, and every drop bleeds x 3.`];
      }
      // damage
      const ap = AP(st.me, gsOf(0), elOf(0)), ms = MS(st.me, gsOf(0), elOf(0));
      const dmgRows = [];
      if (me.pin) dmgRows.push(['Pin tick (every 2 s)' + (me.ambush ? ', ambush pin' : ''), F(me.pin * ap), F(me.pin * ap * me.pinB / 100, 2), F(me.pin * ap * 30) + ' (one pinner)', 'every 5th tick costs stamina, pin ends under 5 % of your stamina']);
      if (me.latch) dmgRows.push(['Latch loop (about every 1 s)', F(me.latch * ap), '0', F(me.latch * ap * 60 * n) + (n > 1 ? ' (' + n + ' players)' : ' (you alone)'), 'no bleeding']);
      if (me.grap) dmgRows.push(['Grapple loop (ambush, every 1 s)', F(me.grap * ap), '0', F(me.grap * ap * 60 * n) + ' per minute', 'Allosaurus ambush grapple']);
      me.atk.forEach(([nm, dm, bm, c]) => {
        const per5 = ms * c; const hitsFor = s => { let k = 0, S = s; while (S >= 20 && k < 999) { k++; if (k % 5 === 0) S -= per5; } return k; };
        dmgRows.push([nm, F(dm * ap), F(dm * ap * bm / 100, 2), `${hitsFor(ms)} hits full / ${hitsFor(ms / 2)} half stamina = ${F(hitsFor(ms) * dm * ap)} / ${F(hitsFor(ms / 2) * dm * ap)} dmg each`, `-${F(per5)} stamina every 5 hits, needs 20 stamina`]);
      });
      if (me.drop) HITS(me, w0, tW).forEach(([nm, dm, bm]) => dmgRows.push([nm, F(dm * ap), F(dm * ap * bm / 100, 2), st.n > 1 ? F(dm * ap * st.n) + ' when all ' + st.n + ' hit' : '–', /Drop/.test(nm) ? 'jump on it from higher than a normal jump; bleed x 3' : '']));
      if (me.venom) dmgRows.push(['Pounce hit (Troodon)', 'adult target 100, sub adult 50, juvenile 37.5, hatchling 25 (x your attack power)', '', '', 'at 50 % growth or more also venom: a new stack every 5 s, 2 dmg/s']);
      // table of all targets
      const all = ids.map(id => {
        const w = W(id, st.tgg, st.tg_el), l = LCM(id, st.tgg, st.tg_el), mp = Math.max(1, SP[id].mp || 6), nn = Math.min(st.n, mp);
        const sw = myW.slice(0, nn).reduce((a, x) => a + x, 0);
        const pin = l == null || w0 >= w * l;
        let g;
        if (l == null) g = 'cannot be grappled'; else if (sw < w * 0.25) g = '❌ too heavy'; else { const r = sw / (w * l); g = r >= 1 ? '✅ at full stats' : (r >= 0.15 ? '🟡 when avg stats ≤ ' + P(r) : '❌ needs stats under 15 %'); }
        if (me.drop) return [SP[id].n, F(w), w0 >= w ? '✅ knockdown' : 'stagger', F((w0 >= w ? me.hits[0][1] : me.hits[0][3]) * ap), F(Math.ceil(w / ((w0 >= w ? me.hits[0][1] : me.hits[0][3]) * ap * st.n)))];
        return [SP[id].n, F(w), l == null ? '–' : F(l, 2), pin ? (l == null ? '✅ pin ⚠️' : '✅ pin') : 'latch', nn + ' / ' + mp, g];
      });
      // hit counter
      const hitDefs = HITS(me, w0, tW).map(([nm, dm, bm]) => [nm, dm, bm]).concat(me.pin ? [['Pin tick', me.pin, me.pinB]] : []).concat(me.atk.map(([nm, dm, bm]) => [nm, dm, bm]));
      let dmgSum = 0, bleedSum = 0;
      hitDefs.forEach(([nm, dm, bm]) => { const c = st.hits[nm] || 0; dmgSum += c * dm * ap; bleedSum += c * dm * ap * bm / 100; });
      const tHP = W(st.tg, st.tgg, st.tg_el); const estHP = Math.max(0, 1 - dmgSum / tHP);
      const avgEst = (Math.max(.01, Math.min(1, estHP)) + Math.max(.01, st.bl / 100) + Math.max(.01, st.sta / 100)) / 3;
      const grEst = me.drop ? 'Bleeding is not in this number, the Live fight below counts it every second' : tL == null ? 'cannot be grappled' : (sumW >= tW * tL * avgEst && sumW >= tW * .25 ? '✅ grapple should work now' : '❌ not yet (needs ' + F(tW * tL * avgEst) + ' kg)');
      const warn = me.drop ? [
        'A drop counts only when you fall faster than a normal jump, so jump off something higher. The damage itself does not grow with the height (game code).',
        'Knockdown or stagger depends on weight: if the target weighs more than you, it is only staggered.',
        'Every drop bleeds x 3, so the bleed does most of the work on big targets.',
        'Hit zones (head, neck) multiply the drop like any other hit. Defense and mutations are not counted here.'] : [
        'Pounce fails on a swimming, dead or immune target, and on a big target (over 1.67x your weight) that is sprinting away.',
        'A target under 1.67x your weight that is 62.5 % grown or more bounces you off while it lunges, headbutts or is being lunged.',
        'Two pouncers within 5 kg of each other bounce off; the lighter one gets pinned.',
        'Pinned from the front, the target bites back: half its bite damage, and you bleed x 3.',
        'Damage here ignores the target\'s defense, mutations and hit zones. It is an estimate.'];
      $('#pc-out').innerHTML = iconize(`
        <div class="pc-res ${resCls}"><b>${me.drop ? 'Drop on' : 'Pounce on'} ${esc(tgS.n)}</b><span>${esc(res)}</span></div>
        <div class="pc-res ${gr[0]}"><b>${me.drop ? 'Your group' : `Grapple with ${n} ${n === 1 ? 'pouncer' : 'pouncers'}${st.n > maxP ? ' (max ' + maxP + ' on this target)' : ''}`}</b><span>${esc(gr[1])}</span></div>
        <p class="note">Your weight ${F(w0)} kg${n > 1 ? ', pack ' + F(sumW) + ' kg' : ''} · target ${F(tW)} kg${me.drop ? '' : `, latch carry x ${tL == null ? '–' : F(tL, 2)}`} · stats used: health ${st.hp} %, blood ${st.bl} %, stamina ${st.sta} %.</p>
        <h4>Your damage (attack power x ${F(ap, 2)})</h4>${table({ head: ['Attack', 'Damage', 'Bleed added per hit', me.drop ? 'Whole group' : 'Pack damage per minute / total', 'Note'], rows: dmgRows })}
        <h4>Hit counter <small class="note">left click +1, right click −1</small></h4><div class="pc-hits">${hitDefs.map(([nm]) => `<button class="btn" data-hit="${esc(nm)}" title="Left click adds one, right click removes one">+ ${esc(nm)} <b>${st.hits[nm] || 0}</b></button>`).join('')}<button class="btn" id="pc-hreset">Reset</button></div>
        <div class="pc-hp"><span>Target health after your hits</span><b>${P(estHP)}</b><div class="lv-bar hp"><i style="width:${Math.max(0, Math.min(100, estHP * 100))}%"></i></div><small>${F(dmgSum)} damage, ${F(bleedSum, 2)} bleeding added${me.drop && estHP > 0 ? ' · about ' + F(Math.ceil(estHP * tHP / (HITS(me, w0, tW)[0][1] * ap)), 0) + ' more drops (no bleed counted)' : ''}</small></div>
        <p class="note">${esc(grEst)}.</p>
        <details class="pc-all"><summary>Every target at ${st.tgg} % growth with your ${n === 1 ? 'dinosaur' : (me.drop ? 'group' : 'pack')} <i>click to show</i></summary>${table({ head: me.drop ? ['Target', 'Weight kg', 'Your drop', 'Drop damage', 'Drops from all of you to kill (no bleed)'] : ['Target', 'Weight kg', 'Latch carry x', 'Your pounce', 'Pouncers', 'Grapple'], rows: all })}</details>
        <h4>Watch out</h4><ul class="bul">${warn.map(w => `<li>${esc(w)}</li>`).join('')}</ul>`);
      box.querySelectorAll('[data-hit]').forEach(x => x.onclick = () => { const k = x.dataset.hit; st.hits[k] = (st.hits[k] || 0) + 1; draw(); });
      box.querySelectorAll('[data-hit]').forEach(x => x.oncontextmenu = e => { e.preventDefault(); const k = x.dataset.hit; if (st.hits[k]) st.hits[k]--; draw(); });
      const hr = $('#pc-hreset'); if (hr) hr.onclick = () => { st.hits = {}; draw(); };
      if (typeof ldraw === 'function' && $('#pc-live')) { if (!L.t && !L.run) { L.hp = st.hp / 100; L.bl = st.bl / 100; L.sta = st.sta / 100; } ldraw(); }
    }

    // ---------------- live fight: press Start, click what happens, the game rules count the rest
    const RES = { ceratosaurus: .6, beipiaosaurus: .5, deinosuchus: .5, pachycephalosaurus: .35, diabloceratops: .25, triceratops: .25 };
    const MOV = { def: { rest: .25, stand: .5, walk: .75, trot: 1, sprint: 1.5 }, allosaurus: { rest: .1, stand: .25, walk: .5, trot: .8, sprint: 1.25 }, carnotaurus: { rest: .25, stand: .5, walk: .75, trot: 1.25, sprint: 1.5 } };
    // target stamina per second from the stamina table (regen only above 20 % standing, 40 % walking, 60 % trotting; resting always)
    let STA = {}; load('page-stamina.json').then(p => { const t = p.blocks.find(b => b.type === 'table' && b.head && b.head.includes('Sprint')); if (t) { const H = t.head, g = k => H.indexOf(k); t.rows.forEach(r => { STA[r[0]] = { stand: num(r[g('Regen standing')]), walk: num(r[g('Regen walking')]), trot: num(r[g('Regen trotting')]), rest: num(r[g('Regen resting')]), sprint: num(r[g('Sprint')]) }; }); } }).catch(() => {});
    const L = { sta: 1, run: false, t: 0, hp: 1, bl: 1, pin: false, latch: false, bleeds: [], ven: [], dmg: 0, lost: 0, log: [], mv: 'stand', timer: null };
    const cur = () => {
      const me = POU[st.me], tgS = SP[st.tg], maxP = Math.max(1, tgS.mp || 6), n = Math.min(st.n, maxP);
      const g0 = st.mg;
      const tW = W(st.tg, st.tgg, st.tg_el), tL = LCM(st.tg, st.tgg, st.tg_el);
      const sumW = Array.from({ length: n }, (_, i) => W(st.me, st.diff && i > 0 ? st.gs[i] : st.mg, elOf(i))).reduce((a, x) => a + x, 0);
      return { me, n, tW, tL, sumW, w0: W(st.me, g0, elOf(0)), ap: AP(st.me, g0, elOf(0)), g0 };
    };
    const mmss = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    const say = m => { L.log.unshift([L.t, m]); L.log.length = Math.min(L.log.length, 40); };
    const hurt = (dmg, c) => { L.hp = Math.max(0, L.hp - dmg / c.tW); L.dmg += dmg; };
    const bleed = (rate, c) => { if (rate <= 0) return; const dur = Math.round(200 - 25 * (1 + 2 * L.sta + L.hp + 1)); L.bleeds.push({ r: rate, end: L.t + dur }); return dur; };
    const lreset = () => { L.run = false; L.t = 0; L.hp = st.hp / 100; L.bl = st.bl / 100; L.sta = st.sta / 100; L.pin = L.latch = false; L.bleeds = []; L.ven = []; L.dmg = 0; L.lost = 0; L.log = []; ldraw(); };
    const tick = () => {
      if (!document.body.contains(box)) { clearInterval(L.timer); L.timer = null; return; }
      if (!L.run) return;
      const c = cur(); L.t++;
      const S = STA[SP[st.tg].n];
      if (S) { const p = L.sta * 100, d = L.mv === 'sprint' ? S.sprint : L.mv === 'rest' ? S.rest : L.mv === 'trot' ? (p > 60 ? S.trot : 0) : L.mv === 'walk' ? (p > 40 ? S.walk : 0) : (p > 20 ? S.stand : 0);
        if (isFinite(d) && d) { const was = L.sta; L.sta = Math.max(0, Math.min(1, L.sta + d / 100)); if (was > 0 && L.sta <= 0) { say('Target is out of stamina'); if (L.mv === 'sprint') { L.mv = 'stand'; } } } }
      if (L.pin && c.me.pin && L.t % 2 === 0) { const d = c.me.pin * c.ap; hurt(d, c); bleed(d * c.me.pinB / 100, c); }
      if (L.latch && c.me.latch) hurt(c.me.latch * c.ap * c.n, c);
      L.ven = L.ven.filter(v => v > L.t); if (L.ven.length) hurt(2 * L.ven.length, c);
      L.bleeds = L.bleeds.filter(b => b.end > L.t);
      const rate = L.bleeds.reduce((a, b) => a + b.r, 0);
      if (rate > 0) {
        const mv = (MOV[st.tg] || MOV.def)[L.mv], low = 1 + .5 * Math.max(0, Math.min(1, (.5 - L.hp) * 2.5));
        const loss = rate * mv * low * (1 - (RES[st.tg] || 0));
        L.bl = Math.max(0, L.bl - loss / c.tW); L.hp = Math.max(0, L.hp - .33 * loss / c.tW); L.lost += loss;
      }
      if (L.hp <= 0) { L.run = false; say('💀 Target is dead'); }
      ldraw();
    };
    function ldraw() {
      const lb = $('#pc-live'); if (!lb) return;
      const c = cur(), me = c.me;
      const pinOK = c.tL == null || c.w0 >= c.tW * c.tL;
      const rate = L.bleeds.reduce((a, b) => a + b.r, 0);
      const mv = (MOV[st.tg] || MOV.def)[L.mv], low = 1 + .5 * Math.max(0, Math.min(1, (.5 - L.hp) * 2.5));
      const loss = rate * mv * low * (1 - (RES[st.tg] || 0));
      const avg = (Math.max(.01, L.hp) + Math.max(.01, L.bl) + Math.max(.01, L.sta)) / 3;
      const grOK = c.tL != null && c.sumW >= c.tW * c.tL * avg && c.sumW >= c.tW * .25;
      const gr = me.drop ? 'Herrerasaurus cannot grapple: drops and bites only' : c.tL == null ? 'cannot be grappled' : grOK ? '✅ grapple works now' : '❌ grapple not yet (' + F(c.tW * c.tL * avg) + ' kg needed, you have ' + F(c.sumW) + ')';
      const left = L.bleeds.length ? Math.max(...L.bleeds.map(b => b.end)) - L.t : 0;
      const bar = (v, cls) => `<div class="lv-bar ${cls}"><i style="width:${Math.max(0, Math.min(100, v * 100))}%"></i></div>`;
      const hitBtns = HITS(me, c.w0, c.tW).map(([nm, dm, bm], i) => `<button class="btn" data-lh="g${i}">${esc(nm)}</button>`).join('') + me.atk.map(([nm], i) => `<button class="btn" data-lh="a${i}">${esc(nm)}</button>`).join('');
      lb.innerHTML = iconize(`<h4>Live fight</h4>
        <p class="note">Press Start when the fight begins, then click what happens. Pin ticks, latch damage, venom and bleeding run by themselves every second with the game rules.</p>
        <div class="lv-ctl"><button class="btn lv-go" id="lv-go">${L.run ? 'Pause' : (L.t ? 'Resume' : 'Start fight')}</button><button class="btn" id="lv-reset">Reset</button><b class="lv-time">${mmss(L.t)}</b>
          <label>Target is ${seg('lvmv', [['rest', 'Resting'], ['stand', 'Standing'], ['walk', 'Walking'], ['trot', 'Trotting'], ['sprint', 'Sprinting']])}</label></div>
        <div class="lv-act">${me.drop ? '' : '<button class="btn lv-main" id="lv-pounce">Pounce landed</button>'}
          ${me.pin ? `<button class="btn ${L.pin ? 'on' : ''}" id="lv-pin">${L.pin ? 'Pinning: ON' : 'Pin'}${pinOK ? '' : ' ⚠️'}</button>` : ''}
          ${me.latch ? `<button class="btn ${L.latch ? 'on' : ''}" id="lv-latch">${L.latch ? 'Latched: ON (' + c.n + ')' : 'Latch'}</button>` : ''}
          ${hitBtns}</div>
        <div class="lv-stats">
          <div><span>Target health</span><b>${P(L.hp)}</b>${bar(L.hp, 'hp')}</div>
          <div><span>Target blood</span><b>${P(L.bl)}</b>${bar(L.bl, 'bl')}</div>
          <div><span>Target stamina</span><b>${P(L.sta)}</b>${bar(L.sta, 'st')}<i>${(() => { const S = STA[SP[st.tg].n]; if (!S) return ''; const p = L.sta * 100; if (L.mv === 'sprint') return 'sprinting ' + F(S.sprint, 2) + ' %/s' + (S.sprint < 0 && L.sta > 0 ? ', empty in ' + mmss(Math.ceil(p / -S.sprint)) : ''); const r = L.mv === 'rest' ? S.rest : L.mv === 'trot' ? (p > 60 ? S.trot : 0) : L.mv === 'walk' ? (p > 40 ? S.walk : 0) : (p > 20 ? S.stand : 0); return r > 0 ? 'regen +' + F(r, 2) + ' %/s' : 'no regen at this stamina, ' + (L.mv === 'trot' ? 'over 60 %' : L.mv === 'walk' ? 'over 40 %' : 'over 20 %') + ' needed or rest'; })()}</i></div>
          <div><span>Bleeding now</span><b>${F(loss, 2)} blood/s</b><i>${L.bleeds.length} wound${L.bleeds.length === 1 ? '' : 's'}${left ? ', last one ends in ' + left + ' s' : ''}</i></div>
          <div><span>Done so far</span><b>${F(L.dmg)} dmg</b><i>${F(L.lost)} blood lost</i></div>
        </div>
        <p class="note">${esc(gr)}${loss > 0 && L.bl > 0 ? ' · at this rate blood is empty in ' + mmss(Math.ceil(L.bl * c.tW / loss)) : ''}</p>
        ${L.log.length ? `<div class="lv-log">${L.log.map(([s, m]) => `<div><b>${mmss(s)}</b> ${esc(m)}</div>`).join('')}</div>` : ''}
        <p class="note">⚠️ Estimate from the game rules: one bleed lasts 75 s at full stats, up to 200 s when the target is low (stamina counts double). Target stamina drains while it sprints and comes back only above 20 % standing, 40 % walking, 60 % trotting, or while resting. Hunger and thirst are taken as full. Defense, mutations, hit zones and the target fighting back are not counted.</p>`);
      const on = (id, f) => { const e = $('#' + id); if (e) e.onclick = f; };
      on('lv-go', () => { if (!L.t && !L.run && !L.log.length) { L.hp = st.hp / 100; L.bl = st.bl / 100; L.sta = st.sta / 100; } L.run = !L.run; if (L.run && !L.timer) L.timer = setInterval(tick, 1000); ldraw(); });
      on('lv-reset', lreset);
      on('lv-pounce', () => {
        if (!L.run) { if (!L.t && !L.log.length) { L.hp = st.hp / 100; L.bl = st.bl / 100; L.sta = st.sta / 100; } L.run = true; if (!L.timer) L.timer = setInterval(tick, 1000); }
        const gr2 = st.tgg < 25 ? 25 : st.tgg < 50 ? 37.5 : st.tgg < 75 ? 50 : 100, d = gr2 * c.ap;
        hurt(d, c); const du = d >= c.tW * .01 ? bleed(d / 100, c) : 0;
        let m = `Pounce hit ${F(d)} dmg` + (du ? `, bleed ${F(d / 100, 2)} for ${du} s` : '');
        if (me.venom && c.g0 >= 50) { L.ven.push(L.t + 5); m += ', venom 2 dmg/s for 5 s'; }
        if (pinOK && me.pin) { L.pin = true; L.latch = false; m += ' → PIN'; } else if (me.latch) { L.latch = true; L.pin = false; m += ' → LATCH'; }
        say(m); ldraw();
      });
      on('lv-pin', () => { L.pin = !L.pin; if (L.pin) L.latch = false; say(L.pin ? 'Pin started' : 'Pin ended'); ldraw(); });
      on('lv-latch', () => { L.latch = !L.latch; if (L.latch) L.pin = false; say(L.latch ? 'Latched on (' + c.n + ' players)' : 'Let go'); ldraw(); });
      lb.querySelectorAll('[data-lh]').forEach(x => x.onclick = () => {
        const k = x.dataset.lh, latchAtk = k[0] === 'a', def = latchAtk ? me.atk[+k.slice(1)] : HITS(me, c.w0, c.tW)[+k.slice(1)];
        const [nm, dm, bm] = def, d = dm * c.ap;
        if (!L.run && !L.t) { L.hp = st.hp / 100; L.bl = st.bl / 100; L.sta = st.sta / 100; }
        hurt(d, c);
        const canBleed = bm > 0 && (latchAtk || d >= c.tW * .01);
        const du = canBleed ? bleed(d * bm / 100, c) : 0;
        say(`${nm} ${F(d)} dmg` + (du ? `, bleed ${F(d * bm / 100, 2)} for ${du} s` : bm > 0 && !canBleed ? ', no bleed (under 1 % of target HP)' : ''));
        ldraw();
      });
      lb.querySelectorAll('.mc-seg[data-k="lvmv"] button').forEach(bt => bt.onclick = () => { L.mv = bt.dataset.v; ldraw(); });
    }
    box.innerHTML = `<p class="note">Pick your dinosaur and the target. Everything is calculated with the rules we read from the game code (pounce, pin, latch and grapple), using each species' weight and latch carry for every 1 % of growth.</p>
      <div class="mc-top">
        <label>You <select id="pc-me">${opt(Object.keys(POU).filter(k => SP[k]), st.me)}</select></label>
        ${sl('mg', 1, 100, 'Your growth', ' %')}
        <label>Elder ${seg('me_el', [['prime', 'Prime'], ['frail', 'Frail']])}</label>
        ${sl('n', 1, 6, 'Players with you (incl. you)')}
        <label>Growth per player ${seg('diff', [[0, 'Same'], [1, 'Each different']])}</label>
      </div>
      <div class="mc-top" id="pc-gs"${st.diff ? '' : ' hidden'}><span class="note" id="pc-gs-none">Add players above to set their growth. You are set with Your growth and Elder.</span>${[0, 1, 2, 3, 4, 5].map(i => `<label data-pl="${i}">Player ${i + 1} <input type="range" data-g="${i}" min="1" max="100" value="${st.gs[i]}"><span class="pc-plv"><b data-gv="${i}">${st.gs[i]} %</b><button type="button" class="pc-el${st.gs[i] > 75 ? '' : ' dim'}" data-el="${i}" title="Prime or Frail elder (counts above 75 %)">${st.els[i] === 'frail' ? 'Frail' : 'Prime'}</button></span></label>`).join('')}</div>
      <div class="mc-top">
        <label>Target <select id="pc-tg">${opt(ids, st.tg)}</select></label>
        ${sl('tgg', 1, 100, 'Target growth (your guess)', ' %')}
        <label>Target elder ${seg('tg_el', [['prime', 'Prime'], ['frail', 'Frail']])}</label>
        ${sl('hp', 1, 100, 'Target health', ' %')}${sl('bl', 1, 100, 'Target blood', ' %')}${sl('sta', 1, 100, 'Target stamina', ' %')}
      </div>
      <div id="pc-out"></div>
      <div id="pc-live" class="pc-live"></div>
      <div class="mc-act"><button class="btn" id="pc-share">Copy link to this setup</button></div>`;
    $('#pc-me').onchange = e => { st.me = e.target.value; st.hits = {}; draw(); };
    $('#pc-tg').onchange = e => { st.tg = e.target.value; draw(); };
    box.querySelectorAll('[data-r]').forEach(r => r.oninput = () => { st[r.dataset.r] = +r.value; showPl(); box.querySelector(`[data-rv="${r.dataset.r}"]`).textContent = r.value + (/^(n)$/.test(r.dataset.r) ? '' : ' %'); draw(); });
    box.querySelectorAll('[data-g]').forEach(r => r.oninput = () => { st.gs[+r.dataset.g] = +r.value; box.querySelector(`[data-gv="${r.dataset.g}"]`).textContent = r.value + ' %'; box.querySelector(`[data-el="${r.dataset.g}"]`).classList.toggle('dim', +r.value <= 75); draw(); });
    box.querySelectorAll('[data-el]').forEach(bt => bt.onclick = e => { e.preventDefault(); const i = +bt.dataset.el; st.els[i] = st.els[i] === 'frail' ? 'prime' : 'frail'; bt.textContent = st.els[i] === 'frail' ? 'Frail' : 'Prime'; bt.classList.toggle('fr', st.els[i] === 'frail'); draw(); });
    box.querySelectorAll('.mc-seg').forEach(sg => sg.querySelectorAll('button').forEach(bt => bt.onclick = () => { const k = sg.dataset.k; st[k] = isNaN(+bt.dataset.v) ? bt.dataset.v : +bt.dataset.v; sg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === bt)); if (k === 'diff') $('#pc-gs').hidden = !st.diff; draw(); }));
    ldraw(); showPl();
    box.querySelectorAll('[data-el]').forEach(bt => bt.classList.toggle('fr', st.els[+bt.dataset.el] === 'frail'));
    $('#pc-share').onclick = () => { const s = Object.assign({}, st, { hits: {} }); const u = location.href.split('#')[0] + '#/page/mechanics?pc=' + btoa(JSON.stringify(s)); const done = () => { const bb = $('#pc-share'); bb.textContent = 'Link copied'; setTimeout(() => bb.textContent = 'Copy link to this setup', 1500); }; try { navigator.clipboard.writeText(u).then(done, () => prompt('Copy this link:', u)); } catch (e) { prompt('Copy this link:', u); } };
    draw();
  }
  // ---- fight planner: any dinosaur against any other; pounce, pin, latch and grapple show up by themselves when you pick a pouncer
  function wireFight(preset) {
    const box = $('#tool-fight'); if (!box || box.dataset.on) return; box.dataset.on = '1';
    box.innerHTML = '<p class="note">Loading…</p>';
    Promise.all([load('page-mechanics.json'), load('page-attacks.json'), load('page-hit-areas.json'), load('page-stamina.json')]).then(([pm, pa, ha, ps]) => {
      const pt = pm.blocks.find(x => x.type === 'tool' && x.tool === 'pounce'); if (!pt) { box.innerHTML = '<p class="note">Could not load the data.</p>'; return; }
      const SP = pt.data.sp, POU = pt.data.pou || {}, ids = Object.keys(SP).filter(k => SP[k].pl).sort((a, b) => SP[a].n.localeCompare(SP[b].n));
      const AT = pa.blocks.find(b => b.type === 'table' && b.head && b.head.includes('Bleed multiplier'));
      const HA = ha.blocks.find(b => b.type === 'table' && b.head && b.head.includes('Head'));
      const STT = ps.blocks.find(b => b.type === 'table' && b.head && b.head.includes('Sprint'));
      const AREAS = ['Body', 'Head', 'Neck', 'Leg', 'Tail base', 'Tail'];
      const DIET = { Carnivore: 'ca', Herbivore: 'he', Omnivore: 'om' };
      const RES = { ceratosaurus: .6, beipiaosaurus: .5, deinosuchus: .5, pachycephalosaurus: .35, diabloceratops: .25, triceratops: .25 };
      const MOV = { def: { rest: .25, stand: .5, walk: .75, trot: 1, sprint: 1.5 }, allosaurus: { rest: .1, stand: .25, walk: .5, trot: .8, sprint: 1.25 }, carnotaurus: { rest: .25, stand: .5, walk: .75, trot: 1.25, sprint: 1.5 } };
      const STA = {}; if (STT) { const H = STT.head, g = k => H.indexOf(k); STT.rows.forEach(r => { STA[r[0]] = { stand: num(r[g('Regen standing')]), walk: num(r[g('Regen walking')]), trot: num(r[g('Regen trotting')]), rest: num(r[g('Regen resting')]), sprint: num(r[g('Sprint')]) }; }); }
      const ATK = {};
      const atkOf = id => {
        if (ATK[id]) return ATK[id];
        const nm = SP[id].n, H = AT.head, ix = k => H.indexOf(k), out = [];
        AT.rows.filter(r => r[0] === nm && !/spar|swimming|spasm/i.test(r[1])).forEach(r => {
          const raw = String(r[ix('Damage')]), m = raw.replace(/,/g, '').match(/[\d.]+/g); if (!m) return;
          const d = +m[0]; if (!(d > 0)) return;
          const bm = (num(r[ix('Bleed chance')]) || 0) * (isFinite(num(r[ix('Bleed multiplier')])) ? num(r[ix('Bleed multiplier')]) : 1);
          const cost = num(r[ix('Stamina')]) || 0, latch = /latch/i.test(r[ix('Type')] || '') || /latch/i.test(r[1]), key = r[ix('Key')] || '';
          if (out.some(o => o.n === r[1] && o.d === d)) return;
          out.push({ n: r[1], d, bm, cost, latch, key });
          if (m[1] && /knockdown/i.test(raw)) out.push({ n: r[1] + ' (knockdown)', d: +m[1], bm, cost, latch, key });
          if (m[1] && /stagger/i.test(raw)) out.push({ n: r[1] + ' (stagger)', d: +m[1], bm, cost, latch, key });
        });
        if (POU[id] && POU[id].drop) { const h = POU[id].hits.find(x => x.length > 3); if (h) out.unshift({ n: 'Drop', d: h[1], d2: h[3], bm: h[2], cost: 0, latch: false, key: 'Jump on it from above', drop: true }); }
        return (ATK[id] = out);
      };
      const areaX = (id, a) => { const r = HA && HA.rows.find(x => x[0] === SP[id].n); const c = HA ? HA.head.indexOf(a) : -1; const m = r && c >= 0 ? /x([\d.]+)/.exec(r[c] || '') : null; return m ? +m[1] : 1; };
      const row = (id, g, el) => { const s = SP[id]; g = Math.max(1, Math.min(100, Math.round(g))); if (g <= 75) return s.base[g - 1]; const t = el === 'frail' ? s.frail : s.prime; return t.find(r => num(r[0]) === g) || t[Math.min(t.length - 1, g - 75)] || s.base[74]; };
      const F = (x, d = 1) => fmt(x, d), P = x => fmt(x * 100, 0) + ' %';
      const mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
      const side = (sp, g) => ({ sp, g, el: 'prime', mv: 'stand', area: 'Body', hp: 1, bl: 1, sta: 1, bleeds: [], dmg: 0, lost: 0, f: 'all' });
      const pre = preset && SP[preset] ? preset : 'tyrannosaurus';
      const st = { a: side(pre, 100), b: side(pre === 'triceratops' ? 'tyrannosaurus' : 'triceratops', 100), t: 0, run: false, speed: 1, log: [], n: 1, gs: [], els: [], pin: false, latch: false, ven: [] };
      if (POU[pre]) { st.b.sp = pre === 'herrerasaurus' ? 'dryosaurus' : pre === 'troodon' ? 'dryosaurus' : 'tenontosaurus'; st.a.g = 75; st.b.g = 75; }
      try { const q = new URLSearchParams((location.hash.split('?')[1]) || '').get('fs'); if (q) { const o = JSON.parse(atob(q)); ['a', 'b'].forEach(k => { if (o[k] && SP[o[k].sp]) Object.assign(st[k], { sp: o[k].sp, g: o[k].g, el: o[k].el }); }); if (o.n) st.n = o.n; if (Array.isArray(o.gs)) st.gs = o.gs; if (Array.isArray(o.els)) st.els = o.els; } } catch (e) {}
      let timer = null;
      const W = s => row(s.sp, s.g, s.el)[0], APw = s => row(s.sp, s.g, s.el)[1], LC = s => row(s.sp, s.g, s.el)[3];
      const other = k => k === 'a' ? 'b' : 'a';
      const nm = k => SP[st[k].sp].n + ' (' + (k === 'a' ? 'you' : 'opponent') + ')';
      const isPou = () => !!POU[st.a.sp];
      const nP = () => Math.min(st.n, Math.max(1, SP[st.b.sp].mp || 6));
      const say = m => { st.log.unshift([st.t, m]); st.log.length = Math.min(st.log.length, 60); };
      const reset = () => { ['a', 'b'].forEach(k => Object.assign(st[k], { hp: 1, bl: 1, sta: 1, bleeds: [], dmg: 0, lost: 0 })); Object.assign(st, { t: 0, run: false, log: [], pin: false, latch: false, ven: [] }); draw(); };
      const lossOf = s => { const rate = s.bleeds.reduce((a, b) => a + b.r, 0); if (!rate) return 0; const mv = (MOV[s.sp] || MOV.def)[s.mv], low = 1 + .5 * Math.max(0, Math.min(1, (.5 - s.hp) * 2.5)); return rate * mv * low * (1 - (RES[s.sp] || 0)); };
      const addBleed = (tg, r) => { const dur = Math.round(200 - 25 * (1 + 2 * tg.sta + tg.hp + 1)); tg.bleeds.push({ r, end: st.t + dur }); return dur; };
      const hurt = (k, tgk, d) => { const tg = st[tgk]; tg.hp = Math.max(0, tg.hp - d / W(tg)); st[k].dmg += d; if (tg.hp <= 0 && st.run !== 'dead') { say('💀 ' + nm(tgk) + ' is dead'); st.run = false; st.pin = st.latch = false; } };
      // pounce numbers for you (A) on the opponent (B)
      const pounce = () => {
        const a = st.a, b = st.b, me = POU[a.sp]; if (!me) return null;
        const w0 = W(a), tW = W(b), tL = LC(b), n = nP(); let sumW = w0; for (let i = 1; i < n; i++) sumW += row(a.sp, st.gs[i] != null ? st.gs[i] : a.g, st.els[i] || a.el)[0];
        const pinOK = tL == null || w0 >= tW * tL;
        const avg = (Math.max(.01, b.hp) + Math.max(.01, b.bl) + Math.max(.01, b.sta)) / 3;
        const grOK = tL != null && sumW >= tW * tL * avg && sumW >= tW * .25;
        return { me, w0, tW, tL, n, sumW, pinOK, avg, grOK };
      };
      const step = () => {
        st.t++;
        const p = isPou() ? pounce() : null;
        if (p && st.b.hp > 0) {
          if (st.pin && p.me.pin && st.t % 2 === 0) { const d = p.me.pin * APw(st.a); hurt('a', 'b', d); if (p.me.pinB) addBleed(st.b, d * p.me.pinB / 100); }
          if (st.latch && p.me.latch) hurt('a', 'b', p.me.latch * APw(st.a) * p.n);
          st.ven = st.ven.filter(v => v > st.t); if (st.ven.length) hurt('a', 'b', 2 * st.ven.length);
          if (st.pin && st.t % 10 === 0) { st.a.sta = Math.max(0, st.a.sta - .05); if (st.a.sta <= .05) { st.pin = false; say('Pin ended: you are under 5 % stamina'); } }
        }
        ['a', 'b'].forEach(k => {
          const s = st[k]; if (s.hp <= 0) return;
          const S = STA[SP[s.sp].n], busy = k === 'a' && (st.pin || st.latch);
          if (S && !busy) { const pc = s.sta * 100, d = s.mv === 'sprint' ? S.sprint : s.mv === 'rest' ? S.rest : s.mv === 'trot' ? (pc > 60 ? S.trot : 0) : s.mv === 'walk' ? (pc > 40 ? S.walk : 0) : (pc > 20 ? S.stand : 0);
            if (isFinite(d) && d) { const was = s.sta; s.sta = Math.max(0, Math.min(1, s.sta + d / 100)); if (was > 0 && s.sta <= 0) { say(nm(k) + ' is out of stamina'); if (s.mv === 'sprint') s.mv = 'stand'; } } }
          s.bleeds = s.bleeds.filter(b => b.end > st.t);
          const loss = lossOf(s);
          if (loss > 0) { const w = W(s), was = s.bl; s.bl = Math.max(0, s.bl - loss / w); s.hp = Math.max(0, s.hp - .33 * loss / w); s.lost += loss; if (was > 0 && s.bl <= 0) say(nm(k) + ' has no blood left'); }
          if (s.hp <= 0) { say('💀 ' + nm(k) + ' is dead'); st.run = false; st.pin = st.latch = false; }
        });
      };
      const tick = () => { if (!document.body.contains(box)) { clearInterval(timer); timer = null; return; } if (!st.run) return; for (let i = 0; i < st.speed && st.run; i++) step(); drawLive(); };
      const start = () => { if (st.a.hp <= 0 || st.b.hp <= 0) return; st.run = true; if (!timer) timer = setInterval(tick, 1000); };
      const hit = (k, i) => {
        const me = st[k], tgk = other(k), tg = st[tgk], a = atkOf(me.sp)[i]; if (!a || me.hp <= 0 || tg.hp <= 0) return;
        if (!st.run) start();
        const tw = W(tg), x = areaX(tg.sp, me.area);
        const kd = a.drop ? W(me) >= tw : true, base = a.drop && !kd ? a.d2 : a.d, d = base * APw(me) * x;
        let m = `${nm(k)}: ${a.n}${a.drop ? (kd ? ' knockdown' : ' stagger') : ''}${x !== 1 ? ' on the ' + me.area.toLowerCase() + ' x' + x : ''} ${F(d)} dmg`;
        hurt(k, tgk, d);
        if (a.bm > 0 && (a.latch || d >= tw * .01)) { const r = d * a.bm / 100, dur = addBleed(tg, r); m += `, bleed ${F(r, 2)}/s for ${dur} s`; }
        else if (a.bm > 0) m += ', no bleed (hit under 1 % of target health)';
        if (a.cost) { me.sta = Math.max(0, me.sta - a.cost / 100); m += `, ${F(a.cost, 2)} % stamina`; }
        say(m); drawLive();
      };
      const pounceLanded = () => {
        const p = pounce(); if (!p || st.b.hp <= 0) return; if (!st.run) start();
        const g = st.b.g, gr2 = g < 25 ? 25 : g < 50 ? 37.5 : g < 75 ? 50 : 100, d = gr2 * APw(st.a);
        hurt('a', 'b', d); let m = `${nm('a')}: pounce hit ${F(d)} dmg`;
        if (d >= p.tW * .01) m += `, bleed ${F(d / 100, 2)}/s for ${addBleed(st.b, d / 100)} s`;
        if (p.me.venom && st.a.g >= 50) { st.ven.push(st.t + 5); m += ', venom 2 dmg/s for 5 s'; }
        if (p.pinOK && p.me.pin) { st.pin = true; st.latch = false; m += ' → PIN'; } else if (p.me.latch) { st.latch = true; st.pin = false; m += ' → LATCH'; }
        say(m); draw();
      };
      const bar = (v, cls) => `<div class="lv-bar ${cls}"><i style="width:${Math.max(0, Math.min(100, v * 100))}%"></i></div>`;
      const seg = (k, f, a, cur) => `<div class="seg mc-seg" data-s="${k}" data-f="${f}">${a.map(([v, l]) => `<button data-v="${v}" class="${cur == v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
      const best = (k) => { const s = st[k], o = st[other(k)], list = atkOf(s.sp).filter(a => !a.latch); if (!list.length) return null; const x = areaX(o.sp, s.area); const b = list.reduce((m, a) => a.d > m.d ? a : m); return { a: b, d: b.d * APw(s) * x }; };
      const liveHtml = k => {
        const s = st[k], w = W(s), loss = lossOf(s), left = s.bleeds.length ? Math.max(...s.bleeds.map(b => b.end)) - st.t : 0;
        const S = STA[SP[s.sp].n];
        const staTxt = (() => { if (!S) return ''; if (k === 'a' && (st.pin || st.latch)) return st.pin ? 'pinning: −5 % every 10 s' : 'latched'; const pc = s.sta * 100; if (s.mv === 'sprint') return 'sprinting ' + F(S.sprint, 2) + ' %/s'; const r = s.mv === 'rest' ? S.rest : s.mv === 'trot' ? (pc > 60 ? S.trot : 0) : s.mv === 'walk' ? (pc > 40 ? S.walk : 0) : (pc > 20 ? S.stand : 0); return r > 0 ? 'regen +' + F(r, 2) + ' %/s' : 'no regen now'; })();
        const o = st[other(k)], bo = best(other(k)), htk = bo && bo.d > 0 ? Math.ceil(s.hp * w / bo.d) : null;
        return `<div class="lv-stats">
            <div><span>Health</span><b>${P(s.hp)}</b>${bar(s.hp, 'hp')}<i>${F(s.hp * w, 0)} of ${F(w, 0)}</i></div>
            <div><span>Blood</span><b>${P(s.bl)}</b>${bar(s.bl, 'bl')}<i>${loss > 0 && s.bl > 0 ? 'empty in ' + mmss(Math.ceil(s.bl * w / loss)) : '&nbsp;'}</i></div>
            <div><span>Stamina</span><b>${P(s.sta)}</b>${bar(s.sta, 'st')}<i>${staTxt}</i></div>
            <div><span>Bleeding</span><b>${F(loss, 2)}/s</b><i>${s.bleeds.length} wound${s.bleeds.length === 1 ? '' : 's'}${left ? ', ends in ' + left + ' s' : ''}</i></div>
            <div><span>Hits to kill</span><b>${htk == null ? '–' : htk}</b><i>${bo ? esc(SP[o.sp].n) + "'s " + esc(bo.a.n.toLowerCase()) + ', no bleed counted' : ''}</i></div>
          </div>`;
      };
      const pick = k => {
        const s = st[k], f = s.f, list = ids.filter(id => f === 'all' || SP[id].diet === f);
        return `<div class="fp-pick"><div class="fp-flt" data-flt="${k}">${[['all', 'All'], ['Carnivore', 'Carnivore'], ['Herbivore', 'Herbivore'], ['Omnivore', 'Omnivore']].map(([v, l]) => `<button class="fp-chip ${DIET[v] || ''}${f === v ? ' on' : ''}" data-v="${v}">${l}</button>`).join('')}</div>
          <div class="fp-tiles">${list.map(id => `<button class="fp-tile${id === s.sp ? ' on' : ''}" data-pk="${k}" data-id="${id}" title="${esc(SP[id].n)}"><span class="fp-dot ${DIET[SP[id].diet] || ''}"></span>${esc(SP[id].n)}${POU[id] ? ' <small>' + (POU[id].drop ? 'drop' : 'pounce') + '</small>' : ''}</button>`).join('')}</div></div>`;
      };
      const panel = k => {
        const s = st[k], o = st[other(k)], ap = APw(s);
        return `<div class="fs-side">
          <h4>${k === 'a' ? 'You' : 'Opponent'}: <span class="fp-dot ${DIET[SP[s.sp].diet] || ''}"></span>${esc(SP[s.sp].n)}</h4>
          ${pick(k)}
          <div class="mc-top">
            <label>Growth <input type="range" data-g="${k}" min="1" max="100" value="${s.g}"><b data-gv="${k}">${s.g} %</b></label>
            <label>Elder ${seg(k, 'el', [['prime', 'Prime'], ['frail', 'Frail']], s.el)}</label>
          </div>
          <div class="mc-top">
            <label>Moving ${seg(k, 'mv', [['rest', 'Resting'], ['stand', 'Standing'], ['walk', 'Walking'], ['trot', 'Trotting'], ['sprint', 'Sprinting']], s.mv)}</label>
            <label>Hits land on the ${esc(SP[o.sp].n)}'s <select data-area="${k}">${AREAS.map(a => `<option${a === s.area ? ' selected' : ''}>${a}</option>`).join('')}</select></label>
          </div>
          <div class="lv-act">${atkOf(s.sp).map((a, i) => { const dd = (a.drop && W(s) < W(o) ? a.d2 : a.d) * ap * areaX(o.sp, s.area); return `<button class="btn fp-atk${a.latch ? ' lt' : ''}" data-hit="${k}${i}" title="${F(dd)} dmg${a.bm ? ', bleed x' + F(a.bm, 2) : ''}${a.cost ? ', ' + F(a.cost, 2) + ' % stamina' : ''}${a.latch ? ', only while latched' : ''}"><span>${esc(a.n)}${a.drop ? (W(s) >= W(o) ? ' (knockdown)' : ' (stagger)') : ''}</span><small>${F(dd, 0)} dmg${a.key ? ' · ' + esc(a.key) : ''}${a.latch ? ' · latched' : ''}</small></button>`; }).join('') || '<span class="note">No attacks in the table for this species.</span>'}</div>
          <div class="fs-live" data-live="${k}">${liveHtml(k)}</div>
          <p class="note">Weight and health ${F(W(s), 0)} · attack power x ${F(ap, 2)}${RES[s.sp] ? ' · bleeds ' + Math.round(RES[s.sp] * 100) + ' % less' : ''}</p>
        </div>`;
      };
      const pouHtml = () => {
        const p = pounce(); if (!p) return '';
        if (p.me.drop) {
          const kd = p.w0 >= p.tW;
          return `<div class="fp-pou"><h4>Drop attack</h4><div class="pc-res ${kd ? 'ok' : 'mid'}"><b>${kd ? 'KNOCKDOWN' : 'STAGGER'}</b><span>${kd ? `You weigh at least as much as the ${esc(SP[st.b.sp].n)} (${F(p.w0, 0)} vs ${F(p.tW, 0)} kg), so a drop knocks it down.` : `The ${esc(SP[st.b.sp].n)} is heavier than you (${F(p.tW, 0)} vs ${F(p.w0, 0)} kg), so a drop only staggers it.`} Every drop bleeds x 3. Herrerasaurus cannot pounce, pin or grapple.</span></div>
            <p class="note">A drop counts only when you fall faster than a normal jump (about 3 m). The damage does not grow with the height.</p></div>`;
        }
        const pinTxt = p.tL == null ? 'PIN: this species has no latch curve, so the pin check always passes.' : p.pinOK ? `PIN: you weigh at least target weight x latch carry (${F(p.tW, 0)} x ${F(p.tL, 2)} = ${F(p.tW * p.tL, 0)} kg).` : `LATCH: too light to pin (need ${F(p.tW * p.tL, 0)} kg, you have ${F(p.w0, 0)} kg). You hang on and your pack can grapple it.`;
        const grTxt = p.tL == null ? 'Cannot be grappled (no latch carry curve).' : p.sumW < p.tW * .25 ? `No grapple: your pack (${F(p.sumW, 0)} kg) is under 25 % of the target.` : p.grOK ? `GRAPPLE works now: ${F(p.sumW, 0)} kg of pouncers ≥ ${F(p.tW * p.tL * p.avg, 0)} kg needed.` : `Not yet: needs ${F(p.tW * p.tL * p.avg, 0)} kg, you have ${F(p.sumW, 0)} kg. Works once the target's average of health, blood and stamina is ${P(Math.min(1, p.sumW / (p.tW * p.tL)))} or lower.`;
        return `<div class="fp-pou"><h4>Pounce on the ${esc(SP[st.b.sp].n)}</h4>
          <div class="mc-top"><label>Pouncers with you (incl. you) <input type="range" data-n min="1" max="6" value="${st.n}"><b data-nv>${st.n}${st.n > nP() ? ' (max ' + nP() + ' on this target)' : ''}</b></label></div>
          ${st.n > 1 ? `<div class="fp-pl">${Array.from({ length: st.n - 1 }, (_, j) => { const i = j + 1, g = st.gs[i] != null ? st.gs[i] : st.a.g, el = st.els[i] || st.a.el; return `<div class="fp-plr${i >= nP() ? ' dim' : ''}"><b>Player ${i + 1}</b> <span class="note">${esc(SP[st.a.sp].n)}</span><label><input type="range" data-pg="${i}" min="1" max="100" value="${g}"><b data-pgv="${i}">${g} %</b></label>${seg('p' + i, 'pel', [['prime', 'Prime'], ['frail', 'Frail']], el)}<i class="note">${F(row(st.a.sp, g, el)[0], 0)} kg</i></div>`; }).join('')}</div>` : ''}
          <div class="fp-pres"><div class="pc-res ${p.pinOK ? 'ok' : 'mid'}"><b>Pounce</b><span>${esc(pinTxt)}</span></div><div class="pc-res ${p.grOK ? 'ok' : p.tL == null || p.sumW < p.tW * .25 ? 'bad' : 'mid'}" data-gr><b>Grapple with ${p.n}</b><span>${esc(grTxt)}</span></div></div>
          <div class="lv-act"><button class="btn lv-main" id="fp-pounce">Pounce landed <small>RMB</small></button>
            ${p.me.pin ? `<button class="btn ${st.pin ? 'on' : ''}" id="fp-pin">${st.pin ? 'Pinning: ON' : 'Pin'}${p.pinOK ? '' : ' ⚠️'} <small>${F(p.me.pin * APw(st.a), 0)} dmg / 2 s</small></button>` : ''}
            ${p.me.latch ? `<button class="btn ${st.latch ? 'on' : ''}" id="fp-latch">${st.latch ? 'Latched: ON' : 'Latch'} <small>${F(p.me.latch * APw(st.a) * p.n, 0)} dmg / s</small></button>` : ''}</div>
          <p class="note">Pounce fails on a swimming, dead or immune target, and on a target over 1.67x your weight that is sprinting away. Pinned from the front, the target bites back for half its bite and you bleed x 3. ${p.me.venom ? 'Troodon at 50 % growth or more adds venom: 2 dmg/s for 5 s per pounce.' : ''}</p></div>`;
      };
      const logHtml = () => st.log.length ? `<div class="lv-log">${st.log.map(([s, m]) => `<div><b>${mmss(s)}</b> ${esc(m)}</div>`).join('')}</div>` : '';
      function drawLive() {
        box.querySelectorAll('[data-live]').forEach(e => { e.innerHTML = iconize(liveHtml(e.dataset.live)); });
        const lg = $('#fs-log'); if (lg) lg.innerHTML = logHtml();
        const tm = box.querySelector('.lv-time'); if (tm) tm.textContent = mmss(st.t);
        const go = $('#fs-go'); if (go) go.textContent = st.run ? 'Pause' : (st.t ? 'Resume' : 'Start');
        box.querySelectorAll('.mc-seg[data-f="mv"]').forEach(sg => sg.querySelectorAll('button').forEach(b => b.classList.toggle('on', st[sg.dataset.s].mv === b.dataset.v)));
        const p = isPou() && !POU[st.a.sp].drop ? pounce() : null, gr = box.querySelector('[data-gr]');
        if (p && gr) { gr.className = 'pc-res ' + (p.grOK ? 'ok' : p.tL == null || p.sumW < p.tW * .25 ? 'bad' : 'mid'); gr.querySelector('span').textContent = p.grOK ? `GRAPPLE works now: ${F(p.sumW, 0)} kg of pouncers ≥ ${F(p.tW * p.tL * p.avg, 0)} kg needed.` : p.tL == null ? 'Cannot be grappled (no latch carry curve).' : `Not yet: needs ${F(p.tW * p.tL * p.avg, 0)} kg, you have ${F(p.sumW, 0)} kg.`; }
        ['fp-pin', 'fp-latch'].forEach(id => { const e = $('#' + id); if (!e) return; const on = id === 'fp-pin' ? st.pin : st.latch; e.classList.toggle('on', on); const t = e.firstChild; if (t && t.nodeType === 3) t.textContent = id === 'fp-pin' ? (on ? 'Pinning: ON' : 'Pin') : (on ? 'Latched: ON' : 'Latch'); });
      }
      function draw() {
        box.innerHTML = iconize(`<p class="note">Pick your dinosaur and the opponent, then click the attacks each side lands. Pick a pouncer and the pounce, pin, latch and grapple part shows up by itself. Damage, hit zones, bleeding, blood loss and stamina follow the rules we read from the game code and keep running every second after you press Start.</p>
          <div class="lv-ctl"><button class="btn lv-go" id="fs-go">${st.run ? 'Pause' : (st.t ? 'Resume' : 'Start')}</button><button class="btn" id="fs-reset">Reset</button><b class="lv-time">${mmss(st.t)}</b>
            <label>Speed ${seg('x', 'speed', [[1, '1x'], [5, '5x'], [20, '20x']], st.speed)}</label></div>
          <div class="fs-grid">${panel('a')}${panel('b')}</div>
          ${pouHtml()}
          <div id="fs-log">${logHtml()}</div>
          <p class="note">⚠️ Estimate from the game rules: a hit bleeds only if its attack has a bleed and the hit is at least 1 % of the target's health (latch bites always). One bleed lasts 75 s at full stats and up to 200 s when the target is low. 33 % of the blood lost also comes off health. Moving faster bleeds more, and under 50 % health bleeding gets up to 1.5x stronger. Not counted: mutations, defense stances, fractures, healing and how fast each attack really comes out.</p>
          <div class="mc-act"><button class="btn" id="fs-share">Copy link to this fight</button></div>`);
        const on = (id, f) => { const e = $('#' + id); if (e) e.onclick = f; };
        on('fs-go', () => { if (st.run) st.run = false; else start(); drawLive(); });
        on('fs-reset', reset);
        on('fp-pounce', pounceLanded);
        on('fp-pin', () => { st.pin = !st.pin; if (st.pin) { st.latch = false; if (!st.run) start(); } say(st.pin ? 'Pin started' : 'Pin ended'); drawLive(); });
        on('fp-latch', () => { st.latch = !st.latch; if (st.latch) { st.pin = false; if (!st.run) start(); } say(st.latch ? 'Latched on (' + nP() + ')' : 'Let go'); drawLive(); });
        on('fs-share', () => { const o = { a: { sp: st.a.sp, g: st.a.g, el: st.a.el }, b: { sp: st.b.sp, g: st.b.g, el: st.b.el }, n: st.n, gs: st.gs, els: st.els }; const u = location.href.split('#')[0] + '#/page/mechanics?fs=' + btoa(JSON.stringify(o)); const done = () => { const bb = $('#fs-share'); if (bb) { bb.textContent = 'Link copied'; setTimeout(() => { bb.textContent = 'Copy link to this fight'; }, 1500); } }; try { navigator.clipboard.writeText(u).then(done, () => prompt('Copy this link:', u)); } catch (e) { prompt('Copy this link:', u); } });
        box.querySelectorAll('[data-hit]').forEach(b => b.onclick = () => hit(b.dataset.hit[0], +b.dataset.hit.slice(1)));
        box.querySelectorAll('[data-pk]').forEach(b => b.onclick = () => { st[b.dataset.pk].sp = b.dataset.id; reset(); });
        box.querySelectorAll('[data-flt]').forEach(g => g.querySelectorAll('button').forEach(b => b.onclick = () => { st[g.dataset.flt].f = b.dataset.v; draw(); }));
        box.querySelectorAll('[data-area]').forEach(e => e.onchange = () => { st[e.dataset.area].area = e.value; draw(); });
        box.querySelectorAll('[data-g]').forEach(e => { e.oninput = () => { st[e.dataset.g].g = +e.value; const v = box.querySelector(`[data-gv="${e.dataset.g}"]`); if (v) v.textContent = e.value + ' %'; }; e.onchange = () => draw(); });
        box.querySelectorAll('[data-pg]').forEach(e => { e.oninput = () => { const i = +e.dataset.pg; st.gs[i] = +e.value; const v = box.querySelector(`[data-pgv="${i}"]`); if (v) v.textContent = e.value + ' %'; }; e.onchange = () => draw(); });
        const nr = box.querySelector('[data-n]'); if (nr) { nr.oninput = () => { st.n = +nr.value; const v = box.querySelector('[data-nv]'); if (v) v.textContent = st.n + (st.n > nP() ? ' (max ' + nP() + ' on this target)' : ''); }; nr.onchange = () => draw(); }
        box.querySelectorAll('.mc-seg[data-s]').forEach(sg => sg.querySelectorAll('button').forEach(b => b.onclick = () => { const k = sg.dataset.s, f = sg.dataset.f, v = isNaN(+b.dataset.v) ? b.dataset.v : +b.dataset.v; if (k === 'x') st.speed = v; else if (f === 'pel') st.els[+k.slice(1)] = v; else st[k][f] = v; sg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); if (f === 'el' || f === 'pel') draw(); else drawLive(); }));
      }
      draw();
    }).catch(e => { console.error(e); box.innerHTML = '<p class="note">Could not load the data.</p>'; });
  }
  // ---- growth calculator (game code: FUN_145c56e90 growth tick, FUN_145c51b00 next tick time, FUN_145c433d0 stage time)
  // every tick adds 1/600 x (1 + Prolific) x diet multiplier (x1.1 under 25 % if born at a nesting ground);
  // the next tick comes after stage minutes x 0.4 s / server GrowthMultiplier (never under 0.255 s), so each 25 % stage takes its stage time at 1x
  function growCalcBox(s) { return s.playable ? `<div class="fsec" id="bgc"><h2 data-foldable="1">Growth calculator</h2><div class="panel mutcalc growcalc" id="growcalc"></div></div>` : ''; }
  function wireGrowCalc(s) {
    const box = $('#growcalc'); if (!box) return; const det = s.details || {};
    const ST = [['Hatchling', 0, 'Hatchling (h)'], ['Juvenile', 25, 'Juvenile (h)'], ['Subadult', 50, 'Subadult (h)'], ['Adult to elder', 75, 'Adult (h)']].map(r => ({ n: r[0], a: r[1], m: Math.round(num(det[r[2]]) * 60) }));
    if (ST.some(x => !(x.m > 0))) { box.innerHTML = '<p class="note">No growth times for this dinosaur.</p>'; return; }
    const PRO = [0, 0.1, 0.15, 0.2];
    let st = { gm: 1, cur: 0, mode: 'diet', na: 0, nb: 0, ng: 0, spd: 100, pro: 0, nest: 0 };
    try { Object.assign(st, JSON.parse(localStorage.getItem('growCalc') || '{}')); } catch (e) {}
    const save = () => { try { localStorage.setItem('growCalc', JSON.stringify(st)); } catch (e) {} };
    const T = sec => !isFinite(sec) ? '–' : sec < 60 ? Math.max(0, Math.round(sec)) + ' s' : hm(sec / 60);
    const seg = (k, a) => `<div class="seg mc-seg" data-k="${k}">${a.map(([v, l]) => `<button data-v="${v}" class="${st[k] == v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    const capGM = Math.min(...ST.map(x => x.m)) * 0.4 / 0.255;
    box.innerHTML = `<p class="note">How long your ${esc(s.name)} needs to grow on a server with a different growth rate, with your diet bars. Worked out from the growth code of the game. 75 % = adult, 75 to 100 % = elder, like everywhere on this site.</p>
      <div class="mc-top">
        <label>Server growth rate <span class="gc-gm"><input type="number" id="gc-gm" min="0.1" max="100" step="0.1" value="${st.gm}"> ×</span></label>
        <label>Quick set <span class="gc-q">${[1, 1.5, 2, 3, 5].map(v => `<button class="btn" data-gm="${v}">${v}×</button>`).join('')}</span></label>
        <label>Your growth now <input type="range" id="gc-cur" min="0" max="99" value="${st.cur}"><b id="gc-curv">${st.cur} %</b></label>
      </div>
      <div class="mc-top">
        <label>Diet ${seg('mode', [['diet', 'Nutrient bars'], ['pct', 'Growth %']])}</label>
        <div class="gc-diet mc-top mc-nut" style="margin:0"${st.mode === 'diet' ? '' : ' hidden'}>${[['na', 'alpha', 'α carbs'], ['nb', 'beta', 'β protein'], ['ng', 'gamma', 'γ lipid']].map(([k, ic, l]) => `<label><span><img src="img/ui/${ic}.png" alt=""> ${l}</span><input type="range" class="gc-n" data-k="${k}" min="0" max="100" value="${st[k]}"><b id="gc-${k}v">${st[k]} %</b></label>`).join('')}</div>
        <label class="gc-pct"${st.mode === 'pct' ? '' : ' hidden'}>Growth speed from diet <span class="gc-gm"><input type="number" id="gc-spd" min="100" max="400" step="10" value="${st.spd}"> %</span></label>
      </div>
      <div class="mc-top">
        <label>Mother had Prolific Reproduction ${seg('pro', [[0, 'No'], [1, 'Base'], [2, 'Entomb 1'], [3, 'Entomb 2+']])}</label>
        <label>Hatched at a nesting ground ${seg('nest', [[0, 'No'], [1, 'Yes']])}</label>
      </div>
      <div id="gc-out"></div>`;
    function render() {
      const gm = st.gm > 0 ? st.gm : 1;
      const na = st.na / 100, nb = st.nb / 100, ng = st.ng / 100;
      const diet = st.mode === 'pct' ? Math.max(0.01, (+st.spd || 100) / 100) : (na + nb + ng > 0 ? 1 + na + nb + ng : 1);
      const pro = 1 + PRO[st.pro], cur = st.cur / 100;
      const rows = ST.map((x, i) => {
        const amt = (1 / 600) * pro * diet * (st.nest == 1 && i === 0 ? 1.1 : 1);
        const step = Math.max(0.255, Math.min(10000, x.m * 0.4 / gm));
        const full = 0.25 / amt * step, f = Math.max(0, Math.min(1, ((i + 1) * 0.25 - cur) / 0.25));
        return { x, base: x.m * 60, full, left: full * f, f };
      });
      const sum = (a, k, n) => a.slice(0, n).reduce((t, r) => t + r[k], 0);
      const toA = sum(rows, 'left', 3), to100 = sum(rows, 'left', 4), from0 = sum(rows, 'full', 4), base100 = sum(rows, 'base', 4);
      const speed = base100 / from0;
      const parts = [gm !== 1 ? 'server ×' + fmt(gm, 2) : '', diet !== 1 ? 'diet ×' + fmt(diet, 2) : '', pro !== 1 ? 'Prolific ×' + fmt(pro, 2) : '', st.nest == 1 ? 'nesting ground ×1.1 as a hatchling' : ''].filter(Boolean);
      $('#gc-out').innerHTML = `<div class="lv-stats gc-res">
          <div><span>Left to adult (75 %)</span><b>${cur >= 0.75 ? 'Adult already' : T(toA)}</b></div>
          <div><span>Left to 100 %</span><b>${T(to100)}</b></div>
          <div><span>Egg to 100 % here</span><b>${T(from0)}</b><i>normal: ${hm(base100 / 60)}</i></div>
          <div><span>Your growth speed</span><b>×${fmt(speed, 2)}</b><i>${parts.length ? esc(parts.join(', ')) : 'normal speed'}</i></div>
        </div>
        ${table({ head: ['Stage', 'Growth', 'Normal (1×)', 'With your settings', 'Left for you'], rows: rows.map(r => [r.x.n, r.x.a + ' to ' + (r.x.a + 25) + ' %', T(r.base), T(r.full), r.f <= 0 ? 'done' : T(r.left)]) })}
        <p class="note">Time is time in game: you only grow while you play. Your nutrient bars drain, so the real time is longer unless you keep them up. One growth step can never come faster than every 0.255 s, so a server rate above about ×${fmt(capGM, 0)} does not speed this dinosaur up any more. A server rate of 0 or less is ignored by the game and it uses 1×. Growth % mode: 100 % = normal, every full nutrient bar adds 100 %, so 400 % at most.</p>`;
    }
    box.querySelectorAll('.mc-seg').forEach(sg => sg.querySelectorAll('button').forEach(b => b.onclick = () => {
      const k = sg.dataset.k; st[k] = isNaN(+b.dataset.v) ? b.dataset.v : +b.dataset.v;
      sg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      if (k === 'mode') { box.querySelector('.gc-diet').hidden = st.mode !== 'diet'; box.querySelector('.gc-pct').hidden = st.mode !== 'pct'; }
      save(); render();
    }));
    const gmIn = $('#gc-gm');
    gmIn.oninput = () => { const v = parseFloat(String(gmIn.value).replace(',', '.')); if (v > 0) { st.gm = v; save(); render(); } };
    box.querySelectorAll('[data-gm]').forEach(b => b.onclick = () => { st.gm = +b.dataset.gm; gmIn.value = st.gm; save(); render(); });
    $('#gc-cur').oninput = e => { st.cur = +e.target.value; $('#gc-curv').textContent = st.cur + ' %'; save(); render(); };
    box.querySelectorAll('.gc-n').forEach(r => r.oninput = () => { st[r.dataset.k] = +r.value; $('#gc-' + r.dataset.k + 'v').textContent = r.value + ' %'; save(); render(); });
    $('#gc-spd').oninput = e => { const v = parseFloat(e.target.value); if (v > 0) { st.spd = v; save(); render(); } };
    render();
  }
  function wireMutCalc(s) {
    const box = $('#mutcalc'); if (!box) return;
    load('page-mutations.json').then(p => {
      const t = p.blocks.find(b => b.type === 'table'); const H = t.head, ix = n => H.indexOf(n);
      const diet = (s.diet || '').toLowerCase();
      const okType = ty => /^Generic/.test(ty) || (diet === 'omnivore') || (diet === 'carnivore' && /^Carnivore/.test(ty)) || (diet === 'herbivore' && /^Herbivore/.test(ty));
      const MUT = t.rows.filter(r => okType(r[ix('Type')])).map(r => ({ n: r[0], ty: r[ix('Type')], d: r[ix('Description (game text)')] || '', v: [r[ix('Base')], r[ix('Entomb 1')], r[ix('Entomb 2')]].map(num), q: String(r[ix('Has requirement')]).toUpperCase() === 'TRUE' }));
      const byN = {}; MUT.forEach(m => byN[m.n] = m);
      const surv = (s.blocks.find(b => b.type === 'table' && b.head && b.head[2] === 'Balance row') || { rows: [] }).rows;
      const bal = k => { const r = surv.find(x => x[2] === k); return r ? num(r[1]) : NaN; };
      const det = s.details || {}, gs = s.growth || {};
      const nvCol = gs.head ? gs.head.indexOf('Night vision range') : -1;
      const nv = nvCol >= 0 && gs.base ? num(gs.base[gs.base.length - 1][nvCol]) : NaN;
      const SL = [['Own', 4], ['Parent', 4], ['Elder A', 4], ['Elder B', 4]];
      const st = { tier: 0, day: 1, rain: 0, fem: 1, bleed: 1, low: 0, hunger: 50, na: 50, nb: 50, ng: 50, grow: 75, slots: Array(16).fill('') };
      try { const q = new URLSearchParams((location.hash.split('?')[1]) || '').get('mut'); if (q) { const o = JSON.parse(atob(q)); Object.assign(st, o); } } catch (e) {}
      const P = v => fmt(v * 100, 0) + ' %';
      const SH = { 'Cellular Regeneration': v => '+' + P(v) + ' health regen', 'Photosynthetic Tissue': v => '+' + P(v) + ' health regen by day', 'Nocturnal': v => '+' + P(v) + ' health regen at night', 'Hydroregenerative': v => '+' + P(v) + ' health regen in rain',
        'Photosynthetic Regeneration': v => '+' + P(v) + ' stamina regen by day', 'Efficient Digestion': v => '-' + P(v) + ' hunger drain', 'Sustained Hydration': v => '-' + P(v) + ' thirst drain', 'Increased Inspiratory Capacity': v => '-' + P(v) + ' oxygen drain',
        'Osteosclerosis': v => '-' + P(v) + ' fracture damage', 'Epidermal Fibrosis': v => '-' + P(v) + ' bleed taken', 'Featherweight': v => '-' + P(v) + ' footprint time', 'Reinforced Tendons': v => '-' + P(v) + ' jump stamina',
        'Multichambered Lungs': v => 'stamina regen lines -' + fmt(v * 100, 0), 'Advanced Gestation': v => '-' + P(Math.min(v, 0.9)) + ' egg time (female)', 'Hemomania': v => '+' + P(v) + ' damage on bleeding targets', 'Accelerated Prey Drive': v => '+' + P(v) + ' damage on low HP targets',
        'Hypermetabolic Inanition': v => 'up to +' + P(v) + ' damage when hungry', 'Congenital Hypoalgesia': v => 'up to -' + P(v) + ' damage from bigger animals', 'Truculency': v => '+' + P(v) + ' buck off chance', 'Hematophagy': v => 'thirst back when eating meat',
        'Xerocole Adaptation': v => 'thirst back when eating plants', 'Osteophagic': v => 'eat bones, faster fracture healing', 'Hypervigilance': v => 'wider view when eating, louder footsteps', 'Wader': v => 'less slowed in shallow water',
        'Hydrodynamic': v => '+' + P(v) + ' swim speed', 'Submerged Optical Retention': v => '+' + P(v) + ' vision under water', 'Reabsorption': v => 'water from rain and swimming', 'Enhanced Digestion': v => 'slower nutrient decay',
        'Reniculate Kidneys': v => 'drink salt water (quest)', 'Infrasound Communication': v => 'quieter calls in chat', 'Augmented Tapetum': v => '+' + P(v * 0.5) + ' night vision', 'Cannibalistic': v => 'eat your own species',
        'Social Behavior': v => 'group size x' + fmt(v, 1) + ' (leader)', 'Heightened Ghrelin': v => '+' + P(v) + ' overeating', 'Prolific Reproduction': v => 'stronger babies (female)', 'Parthenogenesis': v => 'nest without a mate (female)',
        'Barometric Sensitivity': v => 'warning before storms', 'Sequential Hermaphroditism': v => 'changes your sex', 'Enlarged meniscus': v => 'falls hit stamina first' };
      const tierV = m => { const v = m.v[st.tier]; return v > 0 ? v : (m.v[0] || 0); };
      const lab = m => m.n + (SH[m.n] ? ' · ' + SH[m.n](tierV(m)) : '');
      const opts = sel => `<option value="">Empty</option>` + ['Generic', 'Carnivore', 'Herbivore', 'GenericExceptional', 'CarnivoreExceptional', 'HerbivoreExceptional'].map(ty => {
        const l = MUT.filter(m => m.ty === ty); if (!l.length) return '';
        return `<optgroup label="${esc(ty.replace('Exceptional', ' (special)'))}">` + l.map(m => `<option value="${esc(m.n)}"${m.n === sel ? ' selected' : ''}>${esc(lab(m))}</option>`).join('') + '</optgroup>';
      }).join('');
      const seg = (k, a) => `<div class="seg mc-seg" data-k="${k}">${a.map(([v, l]) => `<button data-v="${v}" class="${st[k] == v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
      box.innerHTML = `<p class="note">Pick the mutations your ${esc(s.name)} has, like in game. The numbers use the formulas we read from the game code. The same mutation in two slots only counts once. Set your α β γ nutrient bars too: they change your regen like in game.</p>
        <div class="mc-top">
          <label>Lineage ${seg('tier', [[0, 'Base'], [1, 'Entomb 1'], [2, 'Entomb 2+']])}</label>
          <label>Time ${seg('day', [[1, 'Day'], [0, 'Night']])}</label>
          <label>Weather ${seg('rain', [[0, 'Dry'], [1, 'Rain']])}</label>
          <label>Sex ${seg('fem', [[1, 'Female'], [0, 'Male']])}</label>
          <label>Target bleeding ${seg('bleed', [[1, 'Yes'], [0, 'No']])}</label>
          <label>Target at 35 % HP or less ${seg('low', [[1, 'Yes'], [0, 'No']])}</label>
          <label>Your hunger <input type="range" id="mc-hun" min="0" max="100" value="${st.hunger}"><b id="mc-hunv">${st.hunger} %</b></label>
        </div>
        <div class="mc-top mc-nut">
          ${[['na', 'alpha', 'α carbs'], ['nb', 'beta', 'β protein'], ['ng', 'gamma', 'γ lipid']].map(([k, ic, l]) => `<label><span><img src="img/ui/${ic}.png" alt=""> ${l}</span><input type="range" class="mc-n" data-k="${k}" min="0" max="100" value="${st[k]}"><b id="mc-${k}v">${st[k]} %</b></label>`).join('')}
          <label>Growth <input type="range" id="mc-grow" min="25" max="100" value="${st.grow}"><b id="mc-growv">${st.grow} %</b></label>
          <div class="mc-pre"><span>Quick set</span><button class="btn" data-pre="spawn" title="α 5 %, β and γ 0 % (what players see after spawning)">Fresh spawn</button><button class="btn" data-pre="full">All full</button><button class="btn" data-pre="none">All empty</button></div>
        </div>
        <div class="mc-slots">${SL.map(([lab, n], g) => `<div class="mc-grp"><h4>${lab}</h4>${Array.from({ length: n }, (_, i) => { const k = g * 4 + i; return `<select data-s="${k}" aria-label="${lab} slot ${i + 1}">${opts(st.slots[k])}</select>`; }).join('')}</div>`).join('')}</div>
        <div id="mc-out"></div>
        <div class="mc-act"><button class="btn" id="mc-clear">Clear</button><button class="btn" id="mc-share">Copy link to this build</button></div>`;
      const val = n => { const m = byN[n]; if (!m || !st.slots.includes(n)) return 0; if (/^(Advanced Gestation|Prolific Reproduction|Parthenogenesis)$/.test(n) && !st.fem) return 0; const v = m.v[st.tier]; return v > 0 ? v : (m.v[0] || 0); };
      const f = (x, d = 3) => isFinite(x) ? fmt(x, Math.abs(x) >= 100 ? 0 : Math.abs(x) >= 10 ? 1 : Math.abs(x) < 1 ? 5 : d) : '–';
      const pct = (a, b) => (!isFinite(a) || !isFinite(b) || a === 0) ? '' : ((b / a - 1) * 100 >= 0 ? '+' : '') + fmt((b / a - 1) * 100, 1) + ' %';
      function render() {
        const V = val; const rows = [];
        const add = (stat, base, now, from, unit = '') => { if (!isFinite(base) || base === now) return; rows.push([stat, f(base) + unit, f(now) + unit, pct(base, now), from]); };
        // nutrients (game code FUN_145c3af00): a = carbs, b = protein, g = lipid as share of the bar
        const na = st.na / 100, nb = st.nb / 100, ng = st.ng / 100, NN = [na, nb, ng].filter(x => x > 0).length, sum = na + nb + ng, c01 = x => Math.min(1, Math.max(0, x));
        const nHP = nb > 0 ? 1 + 0.1 * c01(nb) * NN : 1, nBlood = na > 0 ? 1 + 0.1 * c01(na) * NN : 1, nFrac = ng > 0 ? 1 + 0.1 * c01(ng) * NN : 1;
        const all3 = NN === 3, nBleedRes = all3 ? 0.1 * c01(sum) : (na > 0 && nb > 0 && !ng) ? 0.1 * c01(na + nb) : 0;
        const nWound = all3 ? 1 + 0.1 * c01(sum) : (na > 0 && ng > 0 && !nb) ? 1 + 0.1 * c01(na + ng) : 1;
        const nFracRes = all3 ? 0.1 * c01(sum) : (nb > 0 && ng > 0 && !na) ? 0.1 * c01(nb + ng) : 0;
        const nStam = all3 ? 1 + 0.15 * c01(sum) : 1, nGrow = (st.grow < 100 && NN) ? 1 + sum : 1;
        const NUTN = { a: 'α carbs', b: 'β protein', g: 'γ lipid' }, nFrom = (k, x) => x !== 1 && x !== 0 ? NUTN[k] + (NN > 1 ? ' x' + NN + ' nutrients' : '') : '';
        const hpAdd = (nHP - 1) + V('Cellular Regeneration') + (st.day ? V('Photosynthetic Tissue') : V('Nocturnal')) + (st.rain ? V('Hydroregenerative') : 0);
        const hpFrom = [nFrom('b', nHP), 'Cellular Regeneration', st.day ? 'Photosynthetic Tissue' : 'Nocturnal', st.rain ? 'Hydroregenerative' : ''].filter(n => n && (/^β/.test(n) || V(n))).join(' + ');
        add('Health regen standing', bal('Health.Regen'), bal('Health.Regen') * (1 + hpAdd), hpFrom, '/s');
        add('Health regen resting', bal('Health.Regen.Resting'), bal('Health.Regen.Resting') * (1 + hpAdd), hpFrom, '/s');
        const stAdd = (nStam - 1) + (st.day ? V('Photosynthetic Regeneration') : 0);
        ['Standing', 'Walking', 'Trotting', 'Resting'].forEach(k => add('Stamina regen ' + k.toLowerCase(), bal('Stamina.Regen.' + k), bal('Stamina.Regen.' + k) * (1 + stAdd), [nStam > 1 ? 'all 3 nutrients' : '', st.day && V('Photosynthetic Regeneration') ? 'Photosynthetic Regeneration (day)' : ''].filter(Boolean).join(' + '), '/s'));
        add('Blood regen standing', bal('Blood.Regen.Standing'), bal('Blood.Regen.Standing') * nBlood, nFrom('a', nBlood), '/s');
        add('Blood regen resting', bal('Blood.Regen.Resting'), bal('Blood.Regen.Resting') * nBlood, nFrom('a', nBlood), '/s');
        if (nFrac > 1) rows.push(['Fracture healing speed', '100 %', fmt(nFrac * 100, 1) + ' %', pct(1, nFrac), nFrom('g', nFrac)]);
        add('Wound (locked health) regen', bal('LockedHealth.Regen'), bal('LockedHealth.Regen') * nWound, all3 ? 'all 3 nutrients' : 'α carbs + γ lipid', '/s');
        if (nBleedRes > 0) rows.push(['Bleed resistance from food', '+0 %', '+' + fmt(nBleedRes * 100, 1) + ' %', '', (all3 ? 'all 3 nutrients' : 'α carbs + β protein') + ' (adds to natural resist)']);
        if (nFracRes > 0) rows.push(['Fracture resistance', '0 %', fmt(nFracRes * 100, 1) + ' %', '', all3 ? 'all 3 nutrients' : 'β protein + γ lipid']);
        if (nGrow > 1) rows.push(['Growth multiplier (juvenile) ⚠️', '1', fmt(nGrow, 2), pct(1, nGrow), 'GrowthTimeMultiplier = 1 + α + β + γ while under 100 % growth; how the growth timer uses it is not traced yet']);
        const ml = V('Multichambered Lungs');
        if (ml) rows.push(['Stamina regen lines', '20 / 40 / 60 %', [20, 40, 60].map(x => fmt(x - ml * 100, 0)).join(' / ') + ' %', '', 'Multichambered Lungs']);
        add('Hunger decay', bal('Hunger.Decay'), bal('Hunger.Decay') * (1 - V('Efficient Digestion')), 'Efficient Digestion', '/s');
        add('Thirst decay', bal('Thirst.Decay'), bal('Thirst.Decay') * (1 - V('Sustained Hydration')), 'Sustained Hydration', '/s');
        add('Oxygen decay underwater', bal('Oxygen.Decay'), bal('Oxygen.Decay') * (1 - V('Increased Inspiratory Capacity')), 'Increased Inspiratory Capacity', '/s');
        add('Stamina use jump', bal('Stamina.Spending.Jump'), bal('Stamina.Spending.Jump') * (1 - V('Reinforced Tendons')), 'Reinforced Tendons');
        if (V('Osteosclerosis')) rows.push(['Fracture damage taken', '100 %', fmt((1 - V('Osteosclerosis')) * 100, 0) + ' %', pct(1, 1 - V('Osteosclerosis')), 'Osteosclerosis']);
        const br = num(det['Bleed resist']) || 0;
        if (V('Epidermal Fibrosis')) rows.push(['Bleed taken (multiplier)', f(Math.max(0, 1 - br), 2), f(Math.max(0, 1 - br - V('Epidermal Fibrosis')), 2), pct(Math.max(0, 1 - br), Math.max(0, 1 - br - V('Epidermal Fibrosis'))), 'Epidermal Fibrosis (adds to natural resist ' + fmt(br * 100, 0) + ' %)']);
        if (V('Featherweight')) rows.push(['Your footprints last', '100 %', fmt((1 - V('Featherweight')) * 100, 0) + ' %', pct(1, 1 - V('Featherweight')), 'Featherweight']);
        if (V('Augmented Tapetum')) add('Night vision range', nv, nv * (1 + 0.5 * V('Augmented Tapetum')), 'Augmented Tapetum');
        if (s.id === 'oviraptor') rows.push(['Nest scent range', '350 m', '1050 m', '+200 %', 'Oviraptor: nests smelled 3x further']);
        if (s.id === 'ceratosaurus') rows.push(['Corpse scent range', '350 m', '1050 m', '+200 %', 'Ceratosaurus: corpses smelled 3x further']);
        if (V('Social Behavior')) add('Group size (leader)', num(det['Group size']), Math.round(num(det['Group size']) * V('Social Behavior')), 'Social Behavior');
        const ag = V('Advanced Gestation');
        if (ag) { const k = Math.max(0.1, 1 - ag); add('Gestation', num(det['Gestation (min)']), num(det['Gestation (min)']) * k, 'Advanced Gestation', ' min'); add('Incubation', num(det['Incubation (min)']), num(det['Incubation (min)']) * k, 'Advanced Gestation', ' min'); }
        if (V('Hydrodynamic')) add('Fast swim ⚠️', num(s.glance['Fast swim']), num(s.glance['Fast swim']) * (1 + V('Hydrodynamic')), 'Hydrodynamic (game text, use not found in code)', ' km/h');
        let dmg = 1; const dFrom = [];
        if (st.bleed && V('Hemomania')) { dmg *= 1 + V('Hemomania'); dFrom.push('Hemomania'); }
        if (st.low && V('Accelerated Prey Drive')) { dmg *= 1 + V('Accelerated Prey Drive'); dFrom.push('Accelerated Prey Drive'); }
        if (V('Hypermetabolic Inanition')) { dmg *= 1 + (st.hunger / 100) * V('Hypermetabolic Inanition'); dFrom.push('Hypermetabolic Inanition'); }
        if (dmg !== 1) rows.push(['Damage you deal', '100 %', fmt(dmg * 100, 1) + ' %', pct(1, dmg), dFrom.join(' x ')]);
        if (V('Congenital Hypoalgesia')) rows.push(['Damage from heavier attackers', '100 %', 'down to ' + fmt((1 - V('Congenital Hypoalgesia')) * 100, 0) + ' %', '', 'Congenital Hypoalgesia: cut = (1 - your weight / attacker weight) x 0.5, at most ' + fmt(V('Congenital Hypoalgesia') * 100, 0) + ' %']);
        if (V('Truculency')) rows.push(['Throw off a latched animal', 'base chance', '+ ' + fmt(V('Truculency') * 100, 0) + ' %', '', 'Truculency']);
        if (V('Heightened Ghrelin')) rows.push(['Overeating capacity', '100 %', fmt((1 + V('Heightened Ghrelin')) * 100, 0) + ' %', pct(1, 1 + V('Heightened Ghrelin')), 'Heightened Ghrelin']);
        const picked = [...new Set(st.slots.filter(Boolean))];
        const dup = st.slots.filter(Boolean).length - picked.length;
        const other = picked.filter(n => !rows.some(r => String(r[4]).includes(n)));
        let o = rows.length ? table({ head: ['Stat', 'Base', 'Your build', 'Change', 'From'], rows }) : '<p class="note">Pick mutations or move the nutrient bars to see what changes.</p>';
        if (other.length) o += `<p class="note">Also active (no number to show here): ${other.map(n => { const m = byN[n]; const off = !val(n); return `<span class="chip ghost">${esc(n)}${m && m.q ? ' (quest unlock)' : ''}${off ? ' (no effect now)' : ''}</span>`; }).join(' ')}</p>`;
        if (dup > 0) o += `<p class="note">⚠️ ${dup} duplicate slot${dup > 1 ? 's' : ''}: the same mutation only counts once.</p>`;
        if (diet === 'omnivore') o += `<p class="note">Omnivore: carnivore and herbivore mutations are both listed; check in game which ones your species can pick.</p>`;
        $('#mc-out').innerHTML = iconize(o); wireTables($('#mc-out'));
      }
      box.querySelectorAll('.mc-seg button').forEach(b => b.addEventListener('click', () => { const k = b.parentElement.dataset.k; st[k] = +b.dataset.v; b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); if (k === 'tier') box.querySelectorAll('select[data-s]').forEach(sl => { sl.innerHTML = opts(st.slots[+sl.dataset.s]); }); render(); }));
      box.querySelectorAll('select[data-s]').forEach(sl => sl.addEventListener('change', () => { st.slots[+sl.dataset.s] = sl.value; render(); }));
      const syncN = () => { box.querySelectorAll('.mc-n').forEach(x => { x.value = st[x.dataset.k]; $('#mc-' + x.dataset.k + 'v').textContent = st[x.dataset.k] + ' %'; }); };
      box.querySelectorAll('.mc-n').forEach(x => x.addEventListener('input', () => { st[x.dataset.k] = +x.value; syncN(); render(); }));
      const gr = $('#mc-grow'); gr.addEventListener('input', () => { st.grow = +gr.value; $('#mc-growv').textContent = st.grow + ' %'; render(); });
      const PRE = { spawn: [5, 0, 0], full: [100, 100, 100], none: [0, 0, 0] };
      box.querySelectorAll('[data-pre]').forEach(b => b.addEventListener('click', () => { [st.na, st.nb, st.ng] = PRE[b.dataset.pre]; syncN(); render(); }));
      const hun = $('#mc-hun'); hun.addEventListener('input', () => { st.hunger = +hun.value; $('#mc-hunv').textContent = st.hunger + ' %'; render(); });
      $('#mc-clear').addEventListener('click', () => { st.slots = Array(16).fill(''); box.querySelectorAll('select[data-s]').forEach(x => x.value = ''); render(); });
      $('#mc-share').addEventListener('click', () => {
        const link = location.href.split('#')[0] + '#/dino/' + s.id + '?mut=' + btoa(JSON.stringify(st));
        const done = () => { const b = $('#mc-share'); b.textContent = 'Link copied'; setTimeout(() => b.textContent = 'Copy link to this build', 1500); };
        try { navigator.clipboard.writeText(link).then(done, () => prompt('Copy this link:', link)); } catch (e) { prompt('Copy this link:', link); }
      });
      render();
    }).catch(() => { box.innerHTML = '<p class="note">Could not load the mutation list.</p>'; });
  }

  function mutationsPage(p) {
    const t = p.blocks.find(b => b.type === 'table');
    const note = p.blocks.find(b => b.type === 'p');
    const head = t.head;
    const idx = (n) => head.indexOf(n);
    const TYPES = [['Generic', 'Everyone', 'var(--accent)'], ['Carnivore', 'Carnivores', 'var(--carn)'], ['Herbivore', 'Herbivores', 'var(--herb)']];
    const pretty = (v, desc) => {
      const n = num(v);
      if (!isFinite(n)) return esc(v);
      if (/no value/i.test(desc)) return '';
      if (n <= 1 && !/vision at night|Recover a small amount of water/i.test(desc)) return fmt(n * 100, 0) + ' %';
      return /group size/i.test(desc) ? 'x' + fmt(n, 1) : fmt(n, 1);
    };
    let h = `<h1>Mutations</h1><p class="sub">All ${t.rows.length} mutations from the server's mutation list. Base = first life, Entomb 1 and 2 = after each entombed life.</p>`;
    const card = (r, color) => {
      const name = r[0], desc = r[idx('Description (game text)')] || '';
      const vals = [r[idx('Base')], r[idx('Entomb 1')], r[idx('Entomb 2')]];
      const noVal = /no value/i.test(desc);
      const hidden = /^NHJ/.test(name);
      const mx = Math.max(...vals.map(num).filter(isFinite), 0.0001);
      const cleanDesc = desc.replace(/,?\s*no value\s*$/i, '');
      return `<div class="mut" style="--c:${color}"><h4>${esc(name)}</h4>
        ${hidden ? '<span class="chip ghost">Hidden, likely an event mutation</span>' : ''}
        <p>${esc(cleanDesc)}</p>
        ${idx('Game code') >= 0 && r[idx('Game code')] ? `<p class="mut-code"><b>In game code:</b> ${esc(r[idx('Game code')])}</p>` : ''}
        ${noVal ? '<div class="flag">On / off, no value</div>' : `<div class="mut-vals">${['Base', 'Entomb 1', 'Entomb 2'].map((l, i) => `<div><span>${l}</span><b>${pretty(vals[i], desc)}</b><i style="--w:${(100 * num(vals[i]) / mx).toFixed(0)}%"></i></div>`).join('')}</div>`}
      </div>`;
    };
    const sec = (key, label, color) => {
      const list = t.rows.filter(r => r[idx('Type')] === key);
      if (!list.length) return null;
      return { n: list.length, html: `<div class="diet-head" style="--c:${color}"><h2>${label}</h2><span>${list.length}</span></div><div class="mut-grid">${list.map(r => card(r, color)).join('')}</div>` };
    };
    TYPES.forEach(([key, label, color]) => {
      const a = sec(key, label, color);
      const b = sec(key + 'Exceptional', key === 'Generic' ? 'Special (everyone)' : `Special (${label.toLowerCase()})`, key === 'Generic' ? 'var(--warn)' : color);
      if (key === 'Generic' || !a || !b) { if (a) h += a.html; if (b) h += b.html; return; }
      h += `<div class="mut-pair"><div class="mut-sec">${a.html}</div><div class="mut-sec">${b.html}</div></div>`;
    });
    const ti = p.blocks.indexOf(t), xi = p.blocks.findIndex((b, i) => i > ti && b.type === 'h');
    p.blocks.filter((b, i) => b.type === 'p' && (xi < 0 || i < xi)).forEach(b => { h += `<p class="note" style="margin-top:14px">${esc(b.text)}</p>`; });
    if (xi >= 0) h += '<div class="mut-extra">' + blocks(p.blocks.map((b, i) => i < xi ? { type: 'skip' } : b)) + '</div>';
    return h;
  }

  function lungsWidget() {
    return `<div class="panel lungs">
      <div class="lungs-top"><h3>${hexIcon('bubble')}Stamina regen thresholds</h3>
</div>
      <p class="note">Stamina only comes back while you stand above the stand line, walk above the walk line or trot above the trot line. Resting always regenerates, and it gets stronger the longer you lie. Multichambered Lungs lowers all three lines by 5 points, Entomb 1 by 10 and Entomb 2 by 15 (game code). Unlock: burn 6 to 8 full stamina bars.</p>
      <div class="lg-pick" id="lpick"></div>
      <div class="footviz"><div class="lg-left">
        <div class="stfoot" id="foot"><div class="stfoot-fill"></div>
          <div class="fline" data-base="60"><span class="fl-pct"></span><span class="fl-txt">regens while <b>trotting</b></span></div>
          <div class="fline mid" data-base="40"><span class="fl-pct"></span><span class="fl-txt">regens while <b>walking</b></span></div>
          <div class="fline low" data-base="20"><span class="fl-pct"></span><span class="fl-txt">regens while <b>standing</b></span></div>
        </div>
        <div class="lg-mut"><span>Multichambered Lungs</span><div class="seg" id="lseg"><button data-l="0" class="on">Without</button><button data-l="5">Lungs</button><button data-l="10">Entomb 1</button><button data-l="15">Entomb 2</button></div></div></div>
        <div class="lg-dino"><div class="lg-sil" id="lsil"></div><i class="lg-sl" id="lsl"></i><b id="lname"></b><div class="mutcalc lg-wrap"><div class="mc-top lg-ctl"><label>Growth <input type="range" id="lgr" min="1" max="100" value="75"><b id="lgv">75 %</b></label></div></div><span class="lg-max" id="lmax"></span></div>
      </div>
      <div class="lg-cards" id="lcards"></div>
    </div>`;
  }
  function wireLungs() {
    const seg = $('#lseg'); if (!seg) return;
    const S = { cut: 0, sp: 'Tyrannosaurus', g: 75 };
    try { const o = JSON.parse(localStorage.getItem('lungsW') || '{}'); Object.assign(S, o); } catch (e) {}
    let STA = {}, SPR = {}, SIL = {}; const NID = {};
    const mm = s => !isFinite(s) ? '–' : s >= 3600 ? Math.floor(s / 3600) + 'h ' + String(Math.round(s % 3600 / 60)).padStart(2, '0') + 'm' : Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
    const maxSta = () => { const id = SPR[S.sp]; if (!id) return 1000; const s = id, g = Math.max(1, Math.min(100, S.g)); const r = g <= 75 ? s.base[g - 1] : (s.prime[g - 76] || s.base[74]); return r ? r[2] : 1000; };
    const render = () => {
      try { localStorage.setItem('lungsW', JSON.stringify(S)); } catch (e) {}
      const cut = S.cut;
      seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.l === cut));
      const ms = maxSta();
      document.querySelectorAll('#foot .fline').forEach(m => { const v = +m.dataset.base - cut; m.style.bottom = v + '%'; m.querySelector('.fl-pct').innerHTML = v + ' % <small>' + fmt(v * ms / 100, 0) + '</small>'; });
      const t = 60 - cut, w = 40 - cut, s = 20 - cut;
      const f = $('#foot'); f.style.setProperty('--t', t + '%'); f.style.setProperty('--w', w + '%'); f.style.setProperty('--s', s + '%');
      const id = NID[S.sp], sb = $('#lsil'); if (sb && id) { const m = SIL[id]; if (m) { const st = m.stages, cur = S.g >= 75 ? 'adult' : st.length === 4 ? (S.g >= 50 ? 'subadult' : S.g >= 25 ? 'juvenile' : 'hatchling') : st.length === 3 ? (S.g >= 25 ? 'juvenile' : 'hatchling') : 'hatchling'; const key = id + cur; if (sb.dataset.k !== key) { sb.dataset.k = key; sb.innerHTML = `<div class="sil" style="aspect-ratio:${m.w}/${m.h}">${(m.human ? ['human'] : []).concat(st).map(n => `<img src="img/sil/${id}-${n}.png" class="${n === cur ? 'on' : n === 'human' ? 'hum' : ''}" alt="">`).join('')}</div>`; } const sl = $('#lsl'); if (sl) sl.textContent = ({ hatchling: 'Hatchling', juvenile: 'Juvenile', subadult: 'Sub adult', adult: 'Adult' })[cur] + ' · silhouette sizes from the game, person for scale'; } else { sb.innerHTML = ''; sb.dataset.k = ''; } } const ln = $('#lname'); if (ln) ln.textContent = S.sp; const lm = $('#lmax'); if (lm) lm.innerHTML = 'Max stamina <b>' + fmt(ms, 0) + '</b>';
      document.querySelectorAll('#lpick [data-sp]').forEach(b => b.classList.toggle('on', b.dataset.sp === S.sp));
      const v = STA[S.sp]; const box = $('#lcards'); if (!v) { box.innerHTML = ''; return; }
      const p = x => (x > 0 ? '+' : '') + fmt(x, 2) + ' %/s', pts = x => fmt(x * ms / 100, 1) + ' /s';
      const card = (h, b, i) => `<div class="lg-c"><span>${h}</span><b>${b}</b><i>${i}</i></div>`;
      const spr = -v.sprint, rest = v.rest;
      box.innerHTML = [
        card('Sprint', spr > 0 ? '−' + fmt(spr, 2) + ' %/s' : p(v.sprint), spr > 0 ? `full bar lasts <b>${mm(100 / spr)}</b>, from the trot line ${mm(t / spr)}` : 'no drain'),
        card('Trotting', p(v.trot), v.trot > 0 ? `${pts(v.trot)}, only above ${t} %` : 'drains or stays, no regen'),
        card('Walking', p(v.walk), v.walk > 0 ? `${pts(v.walk)}, only above ${w} %` : 'no regen'),
        card('Standing', p(v.stand), v.stand > 0 ? `${pts(v.stand)}, only above ${s} %` : 'no regen'),
        card('Resting', p(rest), rest > 0 ? `${pts(rest)} at the start, always works, grows the longer you lie` : 'no regen'),
        card('Empty to stand line', rest > 0 ? mm(s / rest) : '–', `rest this long from 0 before standing regen starts`),
        card('Empty to full', rest > 0 ? mm(100 / rest) : '–', 'resting the whole time, at most this long (the rest curve makes it faster)'),
        card('Stand line to trot line', v.stand > 0 ? mm((t - s) / v.stand) : '–', 'standing still')
      ].join('');
    };
    seg.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { S.cut = +b.dataset.l; render(); }));
    Promise.all([load('page-stamina.json'), load('page-mechanics.json'), load('silhouettes.json').catch(() => ({}))]).then(([ps, pm, sil]) => { SIL = sil || {};
      const T = ps.blocks.find(b => b.type === 'table' && b.head && b.head.includes('Sprint'));
      if (T) { const H = T.head, g = k => H.indexOf(k); T.rows.forEach(r => { STA[r[0]] = { stand: num(r[g('Regen standing')]) || 0, walk: num(r[g('Regen walking')]) || 0, trot: num(r[g('Regen trotting')]) || 0, rest: num(r[g('Regen resting')]) || 0, sprint: num(r[g('Sprint')]) || 0 }; }); }
      const pt = pm.blocks.find(x => x.type === 'tool' && x.tool === 'pounce'); if (pt) Object.entries(pt.data.sp).forEach(([id, s]) => { SPR[s.n] = s; NID[s.n] = id; });
      const names = Object.keys(STA).sort();
      if (!STA[S.sp]) S.sp = names.includes('Tyrannosaurus') ? 'Tyrannosaurus' : names[0];
      const DG = [['Carnivore', 'Carnivores', 'ca'], ['Herbivore', 'Herbivores', 'he'], ['Omnivore', 'Omnivores', 'om']];
      const pk = $('#lpick'); pk.innerHTML = DG.map(([d, l, c]) => { const ns = names.filter(n => SPR[n] && SPR[n].diet === d); const col = { ca: '#e07272', he: '#8cc66a', om: '#e0a84a' }[c]; return ns.length ? `<div class="lg-grp"><span class="lg-gl ${c}">${l}</span><div class="cg-chips lg-chips">${ns.map(n => `<button type="button" data-sp="${esc(n)}" style="--c:${col};--sc:var(--game,#4fd1c5)">${esc(n)}</button>`).join('')}</div></div>` : ''; }).join('');
      pk.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { S.sp = b.dataset.sp; render(); });
      const gr = $('#lgr'); gr.value = S.g; $('#lgv').textContent = S.g + ' %';
      gr.oninput = () => { S.g = +gr.value; $('#lgv').textContent = S.g + ' %'; render(); };
      render();
    }).catch(() => render());
    render();
  }


  // Preferred food per species, as the in-game Status Report shows it (α / β / γ nutrient sources).
  // The game builds these lists in code, so they are collected from the Status Report screen.
  let DJ = { diet: {}, names: {} };  // data/diet.json: food per nutrient for each species
  const dietSrc = id => id === 'allosaurus' ? 'our in-game Status Report screenshot' : 'Evrima Quick Guide (evrimaquickguide.com), checked by our data validator';
  const dietName = k => DJ.names[k] || k;
  const NUT = { a: ['α', 'Alpha', 'alpha'], b: ['β', 'Beta', 'beta'], g: ['γ', 'Gamma', 'gamma'] };
  const PRIME_C = [
    [1, 'Visit a sanctuary as a juvenile', 'Just walk into one while you are small enough to smell it. Herbivores go there anyway for the food.', 0],
    [2, 'Hatch from an egg', 'Get nested in and hatch.', 0],
    [3, 'Perfect diet', 'All diet nutrients filled. Easy for herbivores with mushrooms.', 0],
    [4, 'Visit a mass migration zone', 'Still in the code, but mass migrations are switched off in the current game, so you cannot get it right now.', 2],
    [5, 'Visit 2 migration zones', 'Any two migration zones (species or individual / group).', 0],
    [6, 'Visit 4 patrol zones', 'Still in the code, but patrol zones are switched off in the current game, so you cannot get it right now.', 2],
    [7, 'Never malnourished (never infertile)', 'You start with it. Lost if all three nutrients hit 0, or if you become infertile from 25 % growth (eating your own species counts too).', 1],
    [8, 'Never had muscle spasms', 'You start with it. Lost the first time you get a muscle spasm.', 1],
    [9, 'Reach 50 % growth', 'Ticks itself when your own dinosaur reaches 50 % growth. Community lists call it "raise children to sub adult", but the game only checks your own growth.', 1],
    [10, 'Play Beipiaosaurus, Deinosuchus, Hypsilophodon or Troodon', 'These four start with it when spawned normally (hatching resets it, but then you have #2). Dryosaurus does not get it.', 0]
  ];
  function primeChecklist() {
    return `<div class="panel prime-req" id="primeChk">
      <h3 style="margin-top:0">How to become Prime <span class="pc-count" id="pcCount">0 / 5</span></h3>
      <p>Complete <b>any 5 of these 10 before 75 % growth</b> (4 and 6 are disabled in the current game, so really 5 of 8). At 75 % the result is locked: eligible stays eligible even if you lose a condition later, otherwise you become a Frail elder. Tick what you have; it is saved in your browser.</p>
      <div class="pc-grid">${PRIME_C.map(c => `<label class="pc-it${c[3] === 1 ? ' pc-free' : ''}${c[3] === 2 ? ' pc-off' : ''}"><input type="checkbox" data-c="${c[0]}"${c[3] === 2 ? ' disabled' : ''}><span class="pc-n">${c[0]}</span><span class="pc-t"><b>${esc(c[1])}${c[3] === 1 ? ' <em>free</em>' : ''}${c[3] === 2 ? ' <em class="off">disabled</em>' : ''}</b><small>${esc(c[2])}</small></span></label>`).join('')}</div>
      <div class="pc-foot"><span id="pcMsg"></span><button type="button" id="pcReset">Reset</button></div>
      <p class="note">From the game code (0.22.198). 7, 8 and 9 come for free, so most players only need 2 more (1 more if hatched or playing one of the four species in #10). Tested on our server with an Allosaurus: sanctuary, perfect diet, never infertile and never had spasms, plus reaching 50 %, gave Prime.</p>
    </div>`;
  }
  function wirePrime() {
    const root = document.getElementById('primeChk'); if (!root) return;
    const def = PRIME_C.filter(c => c[3] === 1).map(c => c[0]);
    const off = PRIME_C.filter(c => c[3] === 2).map(c => c[0]);
    let st; try { st = JSON.parse(localStorage.getItem('primeChk') || 'null'); } catch (e) { st = null; }
    if (!Array.isArray(st)) st = def.slice();
    st = st.filter(x => !off.includes(x));
    const boxes = [...root.querySelectorAll('input[data-c]')];
    const cnt = root.querySelector('#pcCount'), msg = root.querySelector('#pcMsg');
    const save = () => { try { localStorage.setItem('primeChk', JSON.stringify(st)); } catch (e) {} };
    const upd = () => {
      boxes.forEach(b => { b.checked = st.includes(+b.dataset.c); b.closest('label').classList.toggle('on', b.checked); });
      const n = st.length;
      cnt.textContent = `${n} / 5`; cnt.classList.toggle('ok', n >= 5);
      msg.textContent = n >= 5 ? 'Done: you will be Prime if you have these before 75 %.' : `${5 - n} more to go.`;
    };
    boxes.forEach(b => b.addEventListener('change', () => { const c = +b.dataset.c; st = st.filter(x => x !== c); if (b.checked) st.push(c); save(); upd(); }));
    root.querySelector('#pcReset').addEventListener('click', () => { st = def.slice(); save(); upd(); });
    upd();
  }
  function dietWidget(list) {
    const play = list.filter(s => s.playable);
    return `<div class="panel dietw">
      <div class="dietw-top">
        <div class="dietw-pick"><label for="dietSel">Your dinosaur</label>
          <select id="dietSel">${play.map(s => `<option value="${s.id}"${s.id === 'allosaurus' ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div>
        <div class="hexcluster" id="hexc" role="group" aria-label="Filter by nutrient">
          <button data-n="a" title="Alpha"><img src="img/ui/alpha.png" alt="α"></button>
          <button data-n="b" title="Beta"><img src="img/ui/beta.png" alt="β"></button>
          <button data-n="g" title="Gamma"><img src="img/ui/gamma.png" alt="γ"></button>
        </div>
      </div>
      <h3 class="dietw-h">Preferred Food:</h3>
      <div id="dietList"></div>
      <p class="note" id="dietSrc"></p>
    </div>`;
  }
  function wireDiet(list) {
    const sel = $('#dietSel'); if (!sel) return;
    let only = null, loc = {};
    const draw = () => {
      const d = DJ.diet[sel.value];
      document.querySelectorAll('#hexc button').forEach(b => b.classList.toggle('on', b.dataset.n === only));
      if (!d) {
        $('#dietList').innerHTML = `<div class="diet-none">Not collected yet for this dinosaur. You can check it in game on the Status Report screen (Tab).</div>`;
        $('#dietSrc').textContent = ''; return;
      }
      $('#dietList').innerHTML = ['a', 'b', 'g'].filter(k => !only || k === only).map(k => d[k].map(f => {
        const l = loc[f] || (dietName(f) + ', Located: unknown');
        return `<div class="diet-row"><img src="img/ui/${NUT[k][2]}.png" alt="${NUT[k][0]}"><span>${esc(l)}</span></div>`;
      }).join('')).join('');
      $('#dietSrc').textContent = 'Source: ' + dietSrc(sel.value) + '. Locations from the game file DT_FoodLocations. Click α, β or γ to show only that nutrient, click it again to show all.';
    };
    Promise.all([load('food-locations.json'), load('diet.json')]).then(([x, dj]) => { loc = x; DJ = dj; draw(); });
    sel.addEventListener('change', draw);
    document.querySelectorAll('#hexc button').forEach(b => b.addEventListener('click', () => { only = only === b.dataset.n ? null : b.dataset.n; draw(); }));
  }


  // zoom and pan for map figures: wheel / pinch to zoom, drag to move, buttons for touch and mouse
  function wireMapZoom(root) {
    root.querySelectorAll('.mapfig img[data-hi]').forEach(img => {
      if (img.closest('.mz')) return;
      const box = document.createElement('div'); box.className = 'mz';
      img.parentNode.insertBefore(box, img); box.appendChild(img);
      box.insertAdjacentHTML('beforeend', '<div class="mz-ctl"><button data-z="in" aria-label="Zoom in">+</button><button data-z="out" aria-label="Zoom out">−</button><button data-z="reset" aria-label="Reset view">⟲</button></div><div class="mz-hint">Ctrl + scroll to zoom</div>');
      let s = 1, x = 0, y = 0, hi = false;
      const MAX = 8;
      const apply = () => {
        const w = box.clientWidth, h = box.clientHeight;
        x = Math.min(0, Math.max(w - w * s, x)); y = Math.min(0, Math.max(h - h * s, y));
        img.style.transform = `translate(${x}px,${y}px) scale(${s})`;
        box.classList.toggle('zoomed', s > 1.001);
        if (s > 1.6 && !hi) { hi = true; const im = new Image(); im.onload = () => { img.src = img.dataset.hi; }; im.src = img.dataset.hi; }
      };
      const zoomAt = (f, cx, cy) => { const ns = Math.min(MAX, Math.max(1, s * f)); x = cx - (cx - x) * ns / s; y = cy - (cy - y) * ns / s; s = ns; apply(); };
      const local = e => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      box.addEventListener('wheel', e => {
        if (!e.ctrlKey && !e.metaKey && s === 1) { box.classList.add('hint'); clearTimeout(box._ht); box._ht = setTimeout(() => box.classList.remove('hint'), 1200); return; }
        e.preventDefault(); const [cx, cy] = local(e); zoomAt(Math.exp(-e.deltaY * 0.0022), cx, cy);
      }, { passive: false });
      const pts = new Map(); let last = null, lastD = 0;
      box.addEventListener('pointerdown', e => { if (e.target.closest('.mz-ctl')) return; box.setPointerCapture(e.pointerId); pts.set(e.pointerId, local(e)); last = null; lastD = 0; });
      box.addEventListener('pointermove', e => {
        if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, local(e));
        const p = [...pts.values()];
        if (p.length === 1) { if (s > 1) { if (last) { x += p[0][0] - last[0]; y += p[0][1] - last[1]; apply(); } last = p[0]; } }
        else { const d = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]), c = [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2];
          if (lastD) { x += c[0] - last[0]; y += c[1] - last[1]; zoomAt(d / lastD, c[0], c[1]); } lastD = d; last = c; }
      });
      const up = e => { pts.delete(e.pointerId); last = null; lastD = 0; };
      box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
      box.addEventListener('dblclick', e => { const [cx, cy] = local(e); zoomAt(2, cx, cy); });
      box.querySelector('.mz-ctl').addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return; const w = box.clientWidth / 2, h = box.clientHeight / 2;
        if (b.dataset.z === 'in') zoomAt(1.6, w, h); else if (b.dataset.z === 'out') zoomAt(1 / 1.6, w, h); else { s = 1; x = 0; y = 0; apply(); }
      });
      window.addEventListener('resize', apply);
    });
  }


  // interactive Gateway map: layers on/off, markers, cursor coordinates (Lat = Y, Long = X like the spectator teleport panel)
  const MAPL = [
    ['water', 'Highlight water', 'img', 0], ['veg', 'Vegetation', 'img', 0], ['roads', 'Roads', 'img', 1], ['walls', 'Walls, fences, pipelines', 'img', 1],
    ['buildings', 'Buildings and bridges', 'img', 1], ['dome', 'Dome', 'img', 1], ['tunnels', 'Tunnels and underpasses', 'img', 1], ['caves', 'Volcano caves', 'svg', 1],
    ['zones', 'Migration zones (A to L)', 'svg', 1], ['feeder', 'Swamp food spawners', 'svg', 0], ['sanct', 'Sanctuaries', 'svg', 1],
    ['mud', 'Mud wallows', 'mk', 1], ['salt', 'Salt licks', 'mk', 1], ['names', 'Location names', 'mk', 1], ['areas', 'Area names (game spawn areas)', 'mk', 1], ['places', 'Place names (VulnonaMAP)', 'mk', 1], ['gates', 'Fence gates (VulnonaMAP)', 'mk', 0]];
  function mapPage() {
    return Promise.all([load('map.json'), load('map-tiles.json').catch(() => ({}))]).then(([m, tl]) => {
      app._after = () => wireMap(m, tl);
      const poly = (z, cls) => `<polygon class="${cls}" points="${z.poly.map(p => p.join(',')).join(' ')}"/>`;
      const svg = `<svg class="mp-svg" viewBox="0 0 4065 4065" preserveAspectRatio="none">
        <g data-l="zones">${m.zones.filter(z => z.kind === 'main').map(z => poly(z, 'zm')).join('')}</g>
        <g data-l="feeder" hidden>${m.zones.filter(z => z.kind === 'feeder').map(z => poly(z, 'zf')).join('')}</g>
        <g data-l="sanct">${m.zones.filter(z => z.kind === 'sanctuary').map(z => poly(z, 'zs')).join('')}</g>
        <g data-l="caves">${(m.caves || []).map(p => `<polygon class="zc" points="${p.map(q => q.join(',')).join(' ')}"/>`).join('')}</g></svg>`;
      const mk = (x, y, cls, t, l) => `<span class="pin ${cls}" data-l="${l}" style="left:${x / 40.65}%;top:${y / 40.65}%" title="${esc(t)}"></span>`;
      const caveLbl = (m.caves || []).length ? `<span class="pin pin-name pn-cave" data-l="caves" style="left:${2982 / 40.65}%;top:${1199 / 40.65}%">VOLCANO CAVE</span>` : '';
      const areaLbl = (m.areas || []).map(a => `<span class="pin pin-name pn-area${a.w ? ' pn-water' : ''}" data-l="areas" style="left:${a.x / 40.65}%;top:${a.y / 40.65}%">${esc(a.n)}</span>`).join('');
      const falls = (m.falls || []).map(f => `<span class="pin pin-name pn-area pn-water pn-fall" data-l="areas" style="left:${f.x / 40.65}%;top:${f.y / 40.65}%">${esc(f.n || 'Waterfall')}</span>`).join('');
      const PCL = { a: '', o: ' pn-water pn-ocean', w: ' pn-water pn-small', l: ' pn-land pn-small', s: ' pn-site pn-small' };
      const places = (m.places || []).map(p => `<span class="pin pin-name pn-area${PCL[p.t] || ''}" data-l="places" style="left:${p.x / 40.65}%;top:${p.y / 40.65}%">${esc(p.n)}${p.s ? `<small>${esc(p.s)}</small>` : ''}</span>`).join('')
        + (m.gates || []).map(g => `<span class="pin pin-name pn-area pn-gate pn-small" data-l="gates" hidden style="left:${g.x / 40.65}%;top:${g.y / 40.65}%">${esc(g.n)}</span>`).join('');
      const marks = places + falls + areaLbl + caveLbl + m.zones.filter(z => z.kind === 'main').map(z => `<span class="pin pin-z" data-l="zones" style="left:${z.c[0] / 40.65}%;top:${z.c[1] / 40.65}%">${esc(z.label)}</span>`).join('')
        + m.zones.filter(z => z.kind === 'sanctuary').map(z => mk(z.c[0], z.c[1], 'pin-s', 'Sanctuary', 'sanct')).join('')
        + m.mud.map(p => mk(p[0], p[1], 'pin-mud', 'Mud wallow', 'mud')).join('')
        + m.salt.map(p => mk(p[0], p[1], 'pin-salt', 'Salt lick', 'salt')).join('')
        + m.zones.filter(z => z.title && (z.kind === 'main' || z.kind === 'sanctuary')).map(z => `<span class="pin pin-name ${z.kind === 'sanctuary' ? 'pn-s' : 'pn-z'}${z.label === 'E' ? ' pn-l' : z.label === 'B' ? ' pn-r' : /Highlands|WestCoast/.test(z.name) ? ' pn-sl' : ''}" data-l="names" style="left:${z.c[0] / 40.65}%;top:${z.c[1] / 40.65}%">${esc(z.title)}</span>`).join('');
      const imgs = MAPL.filter(l => l[2] === 'img').map(l => `<img class="mp-l" data-l="${l[0]}" data-src="img/map/${l[0]}.webp?v=${DATA_V}" alt=""${l[3] ? '' : ' hidden'}><div class="mp-t" data-l="${l[0]}" data-t="${l[0]}"${l[3] ? '' : ' hidden'}></div>`).join('');
      return `<div class="mp-page">
          <div class="mp" id="mp"><div class="mp-in" id="mpIn"><img class="mp-base" src="img/map/base.webp" data-hi="img/map/base-hi.webp" alt="Gateway terrain"><div class="mp-t" data-t="base"></div>${imgs}${svg}<div class="mp-mk">${marks}</div></div>
            <div class="mz-ctl"><button data-z="in" aria-label="Zoom in">+</button><button data-z="out" aria-label="Zoom out">−</button><button data-z="reset" aria-label="Reset view">⟲</button></div>
            <div class="mp-xy" id="mpXY">Lat – · Long –</div></div>
          <div class="mp-side" id="mpSide"><button class="mp-hd" id="mpHd" aria-expanded="true"><b>Gateway map</b><span>Layers</span></button>
            <div class="mp-body"><form class="mp-go" id="mpGo" autocomplete="off"><b>Find a spot</b><div class="mp-gorow"><input id="mpLat" placeholder="Lat (Y)" aria-label="Latitude"><input id="mpLong" placeholder="Long (X)" aria-label="Longitude"><button type="submit">Go</button></div><span class="note">Paste your location as the game copies it (e.g. 282,500.966, 38,562.604, 20,320.89) or type Lat and Long from the teleport panel. Short values like 172.5 are read as thousands.</span></form><details class="trk" id="trk"><summary><b>Pack tracker</b><span>share your trail with friends</span></summary><div class="trk-in">
              <span class="note trk-warn">No live sync: this site has no server, so friends only see where you are when you send them a new code (and you see them when they send theirs).</span>
              <div class="trk-me"><input id="trkName" maxlength="16" placeholder="Your name" aria-label="Your name"><div class="trk-cols" id="trkCols"></div></div>
              <div class="mp-gorow"><input id="trkPos" placeholder="Paste your location" aria-label="Your location"><button type="button" id="trkAdd">Add</button></div>
              <div class="trk-btns"><button type="button" id="trkCopy">Copy pack code</button><button type="button" id="trkUndo">Undo</button><button type="button" id="trkClear">Clear mine</button></div>
              <div class="mp-gorow"><input id="trkCode" placeholder="Paste a friend's code" aria-label="Friend code"><button type="button" id="trkLoad">Show</button></div>
              <div class="trk-list" id="trkList"></div>
              <span class="note">Add your spot every time you copy your location in game. Copy pack code puts your trail and every friend you have loaded into one code: send it in your Discord group, everyone pastes it and sees all trails in each player's colour. Paste a newer code to update. Nothing is sent anywhere, the trails stay in your browser.</span></div></details>${MAPL.map(l => `<label class="mp-tg"><input type="checkbox" data-l="${l[0]}"${l[3] ? ' checked' : ''}><i class="lgi lgi-${l[0]}"></i>${esc(l[1])}</label>`).join('')}
            <p class="note">Built from the game files (0.22.198). Scroll or pinch to zoom, drag to move. Click the map to copy Lat / Long for the spectator teleport panel (Latitude = Y, Longitude = X); the teleport puts you on the ground below that spot.</p>
            <p class="note">Swamp food spawners are 4 extra plant spawn areas around the Swamps zone F (EPS_Swamp0_AdvancedFoodSpawner1 to 4 in the map file). In our server logs a migration was never sent to them.</p>
            <p class="note">Mud wallows and salt licks are the placed objects from the map file. Vegetation shows where the map file places trees.</p><p class="note">Place names and fence gates come from <a href="https://vulnona.com/game/map/" target="_blank" rel="noopener">VulnonaMAP</a>, a community map of The Isle (credit to its author). They were set for map version 0.21.7, so a few may sit a little off. Small names show up after the second zoom in.</p><p class="note">Area names are the official names of the player spawn areas in the map file (BP_SpawnBounds). Waterfall names sit where the map file places the waterfall sounds. They show up after the first zoom in (+ or the mouse wheel). The game files have no names for rivers or lakes.</p><p class="note">Tunnels and underpasses: GUTS tunnels, monorail parts and spots where a road dips a little under the ground. Most tunnels are blocked inside and have no way through. The three short pieces high in the volcano are caves.</p></div></div>
        </div>`;
    });
  }
  function wireMap(m, tl) {
    const box = $('#mp'), inn = $('#mpIn'), xy = $('#mpXY'), base = inn.querySelector('.mp-base');
    let s = 1, x = 0, y = 0, hi = false, cen = true; // cen: keep the map centred until the user moves it
    const loadL = el => { if (el.dataset.src && !el.src) el.src = el.dataset.src; };
    inn.querySelectorAll('img.mp-l:not([hidden])').forEach(loadL);
    const D = () => Math.min(box.clientWidth, box.clientHeight);
    // a bit of freedom past the edges (about a third of the view), so you can drag a port or the coast into the middle without zooming; NaN = center
    const fit = (v, size, view) => { const c = (view - size) / 2; if (isNaN(v)) return size <= view ? c : 0; const m = view * 0.33, lo = Math.min(view - size, c) - m, hi = Math.max(0, c) + m; return Math.min(hi, Math.max(lo, v)); };
    const apply = () => {
      const w = box.clientWidth, h = box.clientHeight, d = D();
      inn.style.width = inn.style.height = d + 'px';
      x = fit(cen ? NaN : x, d * s, w); y = fit(cen ? NaN : y, d * s, h);
      inn.style.transform = `translate(${x}px,${y}px) scale(${s})`; inn.style.setProperty('--s', s);
      box.classList.toggle('zoomed', s > 1.001); box.classList.toggle('z2', s >= 1.3); box.classList.toggle('z3', s >= 2.2);
      if (s > 1.6 && !hi) { hi = true; const im = new Image(); im.onload = () => { base.src = base.dataset.hi; }; im.src = base.dataset.hi; }
      clearTimeout(box._tt); box._tt = setTimeout(tilesUpdate, 60);
    };
    const TN = 8130, TS = 1024, sets = {};
    inn.querySelectorAll('.mp-t').forEach(el => { sets[el.dataset.t] = { el, have: new Set((tl && tl[el.dataset.t]) || []), on: new Set() }; });
    const tilesUpdate = () => {
      const w = box.clientWidth, h = box.clientHeight, d = D() * s, deep = d > 4065 * 0.75;
      inn.classList.toggle('deep', deep); if (!deep) return;
      const c0 = Math.max(0, Math.floor(-x / d * TN / TS)), c1 = Math.min(7, Math.floor((w - x) / d * TN / TS)), r0 = Math.max(0, Math.floor(-y / d * TN / TS)), r1 = Math.min(7, Math.floor((h - y) / d * TN / TS));
      Object.entries(sets).forEach(([k, o]) => {
        if (o.el.hidden) return;
        for (let ty = r0; ty <= r1; ty++) for (let tx = c0; tx <= c1; tx++) {
          const id = tx + '_' + ty; if (!o.have.has(id) || o.on.has(id)) continue; o.on.add(id);
          const im = document.createElement('img'); im.src = `img/map/t/${k}/${id}.webp?v=${DATA_V}`; im.alt = '';
          im.style.cssText = `left:${tx * TS / TN * 100}%;top:${ty * TS / TN * 100}%;width:${TS / TN * 100}%;height:${TS / TN * 100}%`;
          o.el.appendChild(im);
        }
      });
    };
    const zoomAt = (f, cx, cy) => { cen = false; const ns = Math.min(Math.max(2, 8130 * 1.3 / D()), Math.max(1, s * f)); x = cx - (cx - x) * ns / s; y = cy - (cy - y) * ns / s; s = ns; apply(); };
    const local = e => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const toGame = (cx, cy) => { const px = (cx - x) / s / D() * 4065, py = (cy - y) / s / D() * 4065; return [Math.round(py * 300 - 609600), Math.round(px * 300 - 609600)]; };
    box.addEventListener('wheel', e => { e.preventDefault(); const [cx, cy] = local(e); zoomAt(Math.exp(-e.deltaY * 0.0022), cx, cy); }, { passive: false });
    const pts = new Map(); let last = null, lastD = 0, moved = 0;
    box.addEventListener('pointerdown', e => { if (e.target.closest('.mz-ctl')) return; box.setPointerCapture(e.pointerId); pts.set(e.pointerId, local(e)); last = null; lastD = 0; moved = 0; });
    box.addEventListener('pointermove', e => {
      const [cx, cy] = local(e); const [la, lo] = toGame(cx, cy); if (!xy.classList.contains('cp')) xy.textContent = `Lat ${la} · Long ${lo}`;
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [cx, cy]);
      const p = [...pts.values()];
      if (p.length === 1) { if (last) { const dx = p[0][0] - last[0], dy = p[0][1] - last[1]; moved += Math.abs(dx) + Math.abs(dy); cen = false; x += dx; y += dy; apply(); } last = p[0]; }
      else { moved = 99; const d = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]), c = [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2];
        if (lastD) { x += c[0] - last[0]; y += c[1] - last[1]; zoomAt(d / lastD, c[0], c[1]); } lastD = d; last = c; }
    });
    const up = e => {
      if (pts.has(e.pointerId) && pts.size === 1 && moved < 6 && !e.target.closest('.mz-ctl')) {
        const [cx, cy] = local(e); const [la, lo] = toGame(cx, cy); const t = `Lat ${la} / Long ${lo}`;
        (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { xy.textContent = 'Copied: ' + t; }, () => { xy.textContent = t; });
        xy.classList.add('cp'); clearTimeout(xy._t); xy._t = setTimeout(() => xy.classList.remove('cp'), 1800);
      }
      pts.delete(e.pointerId); last = null; lastD = 0;
    };
    box.addEventListener('pointerup', up); box.addEventListener('pointercancel', e => { pts.delete(e.pointerId); });
    box.querySelector('.mz-ctl').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const w = box.clientWidth / 2, h = box.clientHeight / 2;
      if (b.dataset.z === 'in') zoomAt(1.6, w, h); else if (b.dataset.z === 'out') zoomAt(1 / 1.6, w, h); else { s = 1; cen = true; apply(); }
    });
    document.querySelectorAll('.mp-tg input').forEach(c => c.addEventListener('change', () => {
      inn.querySelectorAll(`[data-l="${c.dataset.l}"]`).forEach(el => { el.toggleAttribute('hidden', !c.checked); if (c.checked) loadL(el); });
      tilesUpdate();
    }));
    // find a spot: Lat = Y, Long = X (game units); short in-game values (e.g. 172.5) are thousands
    // accepts "Lat 123 / Long 456", "123 456" (Lat, Long) and the game's copied location "282,500.966, 38,562.604, 20,320.89" (Lat, Long, height; checked against the terrain heights)
    const NUM_RE = /-?\d{1,3}(?:,\d{3})+(?:\.\d+)?|-?\d+(?:\.\d+)?/g;
    const toN = s => parseFloat(String(s).replace(/,/g, ''));
    const parseLoc = t => {
      const ns = (String(t).match(NUM_RE) || []).map(toN).filter(isFinite);
      if (ns.length >= 3) return [ns[0], ns[1]];
      const la = /lat[^-\d]*(-?[\d,]+(?:\.\d+)?)/i.exec(t), lo = /long?[^-\d]*(-?[\d,]+(?:\.\d+)?)/i.exec(t);
      if (la && lo) return [toN(la[1]), toN(lo[1])];
      if (ns.length === 2) return ns;
      return null;
    };
    const num = v => { const s = String(v).trim(); if (!s) return null; const n = toN(/\.\d+$/.test(s) || /,\d{3}/.test(s) ? s : s.replace(',', '.')); return isFinite(n) ? n : null; };
    ['#mpLat', '#mpLong'].forEach(id => $(id).addEventListener('paste', e => {
      const t = (e.clipboardData || window.clipboardData).getData('text'); const r = parseLoc(t);
      if (r) { e.preventDefault(); $('#mpLat').value = String(r[0]); $('#mpLong').value = String(r[1]); $('#mpGo').requestSubmit(); }
    }));
    $('#mpGo').addEventListener('submit', e => {
      e.preventDefault();
      let la = num($('#mpLat').value), lo = num($('#mpLong').value);
      const one = parseLoc($('#mpLat').value); if (one && (lo === null || ($('#mpLat').value.match(NUM_RE) || []).length >= 2)) { la = one[0]; lo = one[1]; $('#mpLat').value = la; $('#mpLong').value = lo; }
      if (la === null || lo === null) { xy.textContent = 'Enter both Lat and Long'; return; }
      if (Math.abs(la) < 1000 && Math.abs(lo) < 1000) { la *= 1000; lo *= 1000; }
      const px = (lo + 609600) / 300, py = (la + 609600) / 300;
      if (px < 0 || py < 0 || px > 4065 || py > 4065) { xy.textContent = 'That spot is outside the map'; return; }
      let me = inn.querySelector('.pin-me');
      if (!me) { me = document.createElement('span'); me.className = 'pin pin-me'; inn.querySelector('.mp-mk').appendChild(me); }
      me.style.left = px / 40.65 + '%'; me.style.top = py / 40.65 + '%'; me.title = `Lat ${Math.round(la)} / Long ${Math.round(lo)}`;
      cen = false; const d = D(); s = Math.min(Math.max(2, 8130 * 1.3 / d), Math.max(s, 4));
      x = box.clientWidth / 2 - px / 4065 * d * s; y = box.clientHeight / 2 - py / 4065 * d * s; apply();
      xy.textContent = `Lat ${Math.round(la)} · Long ${Math.round(lo)}`;
      if (window.innerWidth < 700) side.classList.add('shut');
    });
    // ---------------- pack tracker: trails shared by code (no server), stored in this browser
    (() => {
      const COLS = ['#ff4b4b', '#4bb3ff', '#ffd24b', '#5be37a', '#c07bff', '#ff8f3d', '#3de0d0', '#ff6fb5'];
      const KEY = 'packTrk1', T0 = Date.UTC(2026, 0, 1) / 60000;
      let S = { me: null, fr: {} };
      try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
      if (!S.me) S.me = { id: Math.floor(Math.random() * 4294967295), n: '', c: 0, p: [] };
      const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
      const svgNS = 'http://www.w3.org/2000/svg', svg = inn.querySelector('.mp-svg'), mkL = inn.querySelector('.mp-mk');
      let g = svg.querySelector('#trkG'); if (!g) { g = document.createElementNS(svgNS, 'g'); g.id = 'trkG'; svg.appendChild(g); }
      const toPx = (la, lo) => [(lo + 609600) / 300, (la + 609600) / 300];
      const ago = m => { const d = Math.max(0, Math.floor(Date.now() / 60000 - m)); return d < 1 ? 'now' : d < 60 ? d + ' min ago' : d < 1440 ? Math.floor(d / 60) + ' h ago' : Math.floor(d / 1440) + ' d ago'; };
      // code: GW1- + base64url of [id u32][colour u8][name len u8][name utf8][count u16][base min u32][lat m i16][long m i16][dt min u16] per point, repeated per player
      const enc = list => {
        const parts = list.map(pl => {
          const nb = new TextEncoder().encode((pl.n || '').slice(0, 16)), p = pl.p.slice(-60), base = p.length ? Math.floor(p[0][2]) : Math.floor(Date.now() / 60000);
          const b = new DataView(new ArrayBuffer(12 + nb.length + p.length * 6)); let o = 0;
          b.setUint32(o, pl.id >>> 0); o += 4; b.setUint8(o++, pl.c & 7); b.setUint8(o++, nb.length); nb.forEach(x => b.setUint8(o++, x));
          b.setUint16(o, p.length); o += 2; b.setUint32(o, Math.max(0, base - T0)); o += 4;
          p.forEach(([la, lo, tm]) => { b.setInt16(o, Math.round(la / 100)); o += 2; b.setInt16(o, Math.round(lo / 100)); o += 2; b.setUint16(o, Math.min(65535, Math.max(0, Math.round(tm - base)))); o += 2; });
          return new Uint8Array(b.buffer);
        });
        const all = new Uint8Array(parts.reduce((a, x) => a + x.length, 0)); let o = 0; parts.forEach(x => { all.set(x, o); o += x.length; });
        let s = ''; all.forEach(x => s += String.fromCharCode(x));
        return 'GW1-' + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      };
      const dec = code => {
        const m = /GW1-([A-Za-z0-9_-]+)/.exec(code || ''); if (!m) return null;
        const bin = atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), u = Uint8Array.from(bin, ch => ch.charCodeAt(0)), b = new DataView(u.buffer), out = [];
        let o = 0;
        while (o + 12 <= u.length) {
          const id = b.getUint32(o); o += 4; const c = b.getUint8(o++) & 7, nl = b.getUint8(o++);
          const n = new TextDecoder().decode(u.slice(o, o + nl)); o += nl;
          const cnt = b.getUint16(o); o += 2; const base = b.getUint32(o) + T0; o += 4; const p = [];
          for (let i = 0; i < cnt && o + 6 <= u.length; i++) { p.push([b.getInt16(o) * 100, b.getInt16(o + 2) * 100, base + b.getUint16(o + 4)]); o += 6; }
          out.push({ id, c, n: n.slice(0, 16), p });
        }
        return out;
      };
      const draw = () => {
        g.textContent = ''; mkL.querySelectorAll('.pin-trk').forEach(e => e.remove());
        const players = [Object.assign({ me: true }, S.me)].concat(Object.values(S.fr).filter(f => !f.off));
        players.forEach(pl => {
          if (!pl.p.length) return;
          const col = COLS[pl.c & 7], pts = pl.p.map(([la, lo]) => toPx(la, lo));
          if (pts.length > 1) {
            const P = pts.map(q => q.join(',')).join(' ');
            const sh = document.createElementNS(svgNS, 'polyline'); sh.setAttribute('points', P); sh.setAttribute('class', 'trk-shadow'); g.appendChild(sh);
            const line = document.createElementNS(svgNS, 'polyline'); line.setAttribute('points', P); line.setAttribute('class', 'trk-line'); line.style.stroke = col; g.appendChild(line);
          }
          pts.slice(0, -1).forEach(q => { const c = document.createElementNS(svgNS, 'circle'); c.setAttribute('cx', q[0]); c.setAttribute('cy', q[1]); c.setAttribute('r', 12); c.setAttribute('class', 'trk-dot'); c.style.fill = col; g.appendChild(c); });
          const [px, py] = pts[pts.length - 1], lastT = pl.p[pl.p.length - 1][2];
          const pin = document.createElement('span'); pin.className = 'pin pin-trk' + (pl.me ? ' trk-mine' : ''); pin.style.left = px / 40.65 + '%'; pin.style.top = py / 40.65 + '%'; pin.style.setProperty('--tc', col);
          const lab = document.createElement('b'); lab.textContent = (pl.n || (pl.me ? 'You' : 'Friend')) + ' · ' + ago(lastT); pin.appendChild(lab);
          pin.title = `${pl.n || ''} Lat ${pl.p[pl.p.length - 1][0]} / Long ${pl.p[pl.p.length - 1][1]}`;
          mkL.appendChild(pin);
        });
        const L = $('#trkList'); L.textContent = '';
        Object.values(S.fr).sort((a, b) => (b.p.length ? b.p[b.p.length - 1][2] : 0) - (a.p.length ? a.p[a.p.length - 1][2] : 0)).forEach(f => {
          const row = document.createElement('div'); row.className = 'trk-row'; row.style.setProperty('--tc', COLS[f.c & 7]);
          const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !f.off; cb.title = 'Show on the map'; cb.onchange = () => { f.off = !cb.checked; save(); draw(); };
          const nm = document.createElement('span'); nm.textContent = (f.n || 'Friend') + (f.p.length ? ' · ' + ago(f.p[f.p.length - 1][2]) : '');
          const go = document.createElement('button'); go.type = 'button'; go.textContent = '⌖'; go.title = 'Show where'; go.onclick = () => { const q = f.p[f.p.length - 1]; if (q) { $('#mpLat').value = q[0]; $('#mpLong').value = q[1]; $('#mpGo').requestSubmit(); } };
          const x = document.createElement('button'); x.type = 'button'; x.textContent = '×'; x.title = 'Remove'; x.onclick = () => { delete S.fr[f.id]; save(); draw(); };
          row.append(cb, nm, go, x); L.appendChild(row);
        });
      };
      // own name and colour
      const nameEl = $('#trkName'), colsEl = $('#trkCols');
      nameEl.value = S.me.n || ''; nameEl.oninput = () => { S.me.n = nameEl.value.slice(0, 16); save(); draw(); };
      COLS.forEach((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.style.background = c; b.title = 'Your colour'; b.className = i === S.me.c ? 'on' : ''; b.onclick = () => { S.me.c = i; colsEl.querySelectorAll('button').forEach((x, k) => x.className = k === i ? 'on' : ''); save(); draw(); }; colsEl.appendChild(b); });
      const flash = (el, txt) => { const o = el.textContent; el.textContent = txt; setTimeout(() => el.textContent = o, 1500); };
      $('#trkAdd').onclick = () => {
        const v = $('#trkPos').value; let r = parseLoc(v);
        if (!r) { xy.textContent = 'Paste your location or Lat and Long'; return; }
        let [la, lo] = r; if (Math.abs(la) < 1000 && Math.abs(lo) < 1000) { la *= 1000; lo *= 1000; }
        const [px, py] = toPx(la, lo); if (px < 0 || py < 0 || px > 4065 || py > 4065) { xy.textContent = 'That spot is outside the map'; return; }
        S.me.p.push([Math.round(la), Math.round(lo), Math.floor(Date.now() / 60000)]); S.me.p = S.me.p.slice(-60); save(); draw();
        $('#trkPos').value = ''; $('#mpLat').value = Math.round(la); $('#mpLong').value = Math.round(lo); $('#mpGo').requestSubmit();
      };
      $('#trkPos').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#trkAdd').click(); } });
      $('#trkUndo').onclick = () => { S.me.p.pop(); save(); draw(); };
      $('#trkClear').onclick = () => { if (!S.me.p.length) return; S.me.p = []; save(); draw(); };
      $('#trkCopy').onclick = () => {
        const code = enc([S.me].concat(Object.values(S.fr)));
        const done = () => flash($('#trkCopy'), 'Code copied');
        try { navigator.clipboard.writeText(code).then(done, () => prompt('Copy this code:', code)); } catch (e) { prompt('Copy this code:', code); }
      };
      const loadCode = v => {
        let list; try { list = dec(v); } catch (e) { list = null; }
        if (!list || !list.length) { xy.textContent = 'That is not a pack code'; return; }
        let n = 0;
        list.forEach(pl => {
          if (pl.id === S.me.id) return;
          const old = S.fr[pl.id], newT = pl.p.length ? pl.p[pl.p.length - 1][2] : 0, oldT = old && old.p.length ? old.p[old.p.length - 1][2] : -1;
          if (!old || newT >= oldT) { S.fr[pl.id] = Object.assign({}, pl, { off: old ? old.off : false }); n++; }
        });
        save(); draw(); $('#trkCode').value = ''; xy.textContent = n ? `Loaded ${n} trail${n === 1 ? '' : 's'}` : 'Nothing newer in that code';
      };
      $('#trkLoad').onclick = () => loadCode($('#trkCode').value);
      $('#trkCode').addEventListener('paste', e => { const v = (e.clipboardData || window.clipboardData).getData('text'); if (/GW1-/.test(v)) { e.preventDefault(); loadCode(v); } });
      draw();
    })();
    const side = $('#mpSide'); if (window.innerWidth < 700) side.classList.add('shut');
    $('#mpHd').addEventListener('click', () => side.classList.toggle('shut'));
    window.addEventListener('resize', apply); apply();
  }

  function page(id) {
    return Promise.all([load('page-' + id + '.json'), load('species.json')]).then(([p, sp]) => {
      if (id === 'mutations') return mutationsPage(p);
      if (id === 'stamina') {
        const ids2 = Object.fromEntries(sp.species.map(s => [s.name, s.id]));
        app._after = wireLungs;
        return `<h1 class="ih">${hexIcon('foot', 'big')}Stamina</h1><p class="sub">${esc(p.subtitle)}</p>${lungsWidget()}` + blocks(p.blocks, { link: (c) => ids2[c] ? '#/dino/' + ids2[c] : null });
      }
      const ids = Object.fromEntries(sp.species.map(s => [s.name, s.id]));
      let h = id === 'lore' ? `<div class="ae-head"><div class="ae-bar"><b>AE</b>AE_Software_Archive_Viewer <span>ARCHIVE (7) // LORE.DB</span></div><pre class="ae-boot">AY59Pro R2.33 ████████ ApolloE Inc.
AE Plug and Play BIOS Extension v1.0A   Copyright (C) AE Software, Inc.

&gt; Access to Archive (7) ............................ OK
&gt; Clearance level <span class="uv-off">3</span><span class="uv-on">5</span> ................................ VERIFIED
&gt; Files found: LORE.DB, INCIDENT_REPORT#████, FILE_RECOVERY#█████
&gt; Access to Global AE Research Database ............ <em class="uv-off">VERIFICATION REQUIRED</em><b class="uv-on uv-ok">ACCESS GRANTED</b><span class="uv-on">
&gt; Classified layer ................................. <b class="uv-ok uv-vis">VISIBLE</b><b class="uv-hid">HIDDEN</b></span></pre><div class="uv-tgl-row"><button class="uv-tgl" type="button"><span class="uv-tgl-on">UV LAYER: ON</span><span class="uv-tgl-off">UV LAYER: OFF</span></button><small>Show or hide the decrypted records on this page.</small></div><div class="ae-join-row"><button class="ae-join" type="button">▶ JOIN AE SERVER</button><small>Apollo Engineering Link Server // Gateway</small></div></div><h1 class="ae-title">${esc(p.label)}</h1>` : `<h1>${esc(p.label)}</h1>`;
      if (id === 'migration' || id === 'migration-data') h += `<figure class="mapfig"><img src="img/ui/gateway-relief.webp" data-hi="img/ui/gateway-relief-hi.webp" alt="Map of Gateway" loading="lazy"><figcaption>Gateway, built from the game terrain (0.22.198), with buildings, roads and the dome from the map file. Scroll or pinch to zoom, drag to move.</figcaption></figure>`;
      if (id === 'food') { h += dietWidget(sp.species); app._after = () => wireDiet(sp.species); }
      if (id === 'aging') { h += primeChecklist(); app._after = wirePrime; }
      if (id === 'migration-zones') h += `<div class="panel">
        <h3 style="margin-top:0">Migration zones on the map</h3>
        <p>The shapes are the real zone areas from the map file (0.22.198). Letters match the table below. Species migrations and individual / group zones both use these same 12 zones; the 50 patrol zones are switched off.</p>
        <figure class="mapfig mig"><img src="img/ui/gateway-migration.webp" data-hi="img/ui/gateway-migration-hi.webp" alt="Gateway map with the migration zone areas" loading="lazy">
        <figcaption><span class="lg lg-mig"></span>Migration zone (A to L) <span class="lg lg-empty"></span>Swamp feeder zone (in the file, never used in our tests) <span class="lg lg-san"></span>Sanctuary (7) <span class="lg lg-bld"></span>Building <span class="lg lg-road"></span>Road <span class="lg lg-wall"></span>Wall, fence or pipeline <span class="lg lg-tun"></span>Tunnel or underpass <span class="lg lg-dome"></span>Dome (about 1.5 km wide)</figcaption></figure>
        <h4>Which species can migrate where</h4>
        <p>Each zone has a list of species in the map file, and a species migration only goes to a zone that lists that species. Our server logs (144 migrations) never broke this rule.</p>
        <table class="stbl"><tr><th>Species</th><th>Possible zones</th></tr><tr><td>Beipiaosaurus</td><td>B C E F</td></tr><tr><td>Diabloceratops</td><td>C F H K</td></tr><tr><td>Dryosaurus</td><td>A E F I</td></tr><tr><td>Gallimimus</td><td>A B C D I J</td></tr><tr><td>Hypsilophodon</td><td>B D F G H J K L</td></tr><tr><td>Kentrosaurus</td><td>A C H K</td></tr><tr><td>Maiasaura</td><td>C E I</td></tr><tr><td>Oviraptor</td><td>B G I J</td></tr><tr><td>Pachycephalosaurus</td><td>B D G I J L</td></tr><tr><td>Stegosaurus</td><td>B C D F J</td></tr><tr><td>Tenontosaurus</td><td>A B D E G H K</td></tr><tr><td>Triceratops</td><td>A B C D</td></tr></table>
        <p class="note">In our tests only these 12 herbivore and omnivore species got species migrations. Our carnivores got individual zones on the same spots instead. Our herbivore test (Kentrosaurus) got a species migration (zone K, at 47 % growth), not an individual zone. When the species migration ended, it was moved to an individual zone (F) right away. Both kinds use the same zone spots.</p></div>`;
      if (id === 'migration') h += `<div class="panel compass">
        <h3>Compass icons (current game)</h3>
        <div class="cmp-row"><img src="img/ui/mig-species.png?v=2" alt="Species migration icon"><div><b>Species migration zone</b><p>From time to time the game sends every player of one species to the same area. Your preferred foods give more nutrients there; what you can eat does not change. In our tests only herbivores and omnivores got this (12 species).</p></div></div>
        <div class="cmp-row"><img src="img/ui/mig-individual.png?v=2" alt="Individual / group migration icon"><div><b>Individual / group migration zone</b><p>Your own zone where preferred foods give more nutrients. After 15 minutes in a group the leader can share it; members lose it when they leave or the group breaks up. In our tests every carnivore got this kind at about 50 % growth. Our herbivore test (Kentrosaurus) got a species migration instead. It uses the same icon the old general migration zone had.</p></div></div>
        <div class="cmp-row"><img src="img/ui/sanctuary-icon.png?v=2" alt="Sanctuary icon"><div><b>Sanctuary</b><p>Only juveniles can smell it. Gateway has 7 of them.</p></div></div>
        <details class="more"><summary>Older icons still in the game files</summary>
        <div class="cmp-row"><img src="img/ui/mig-mass.png?v=2" alt="Mass migration icon"><div><b>Mass migration zone</b><p>Not used in the current game. The texture is still in the files.</p></div></div>
        <div class="cmp-row"><img src="img/ui/mig-oldgroup.png?v=2" alt="Old group zone icon"><div><b>Group / patrol zone (old)</b><p>The two "eyes" on the compass. A smaller migration with plenty of herbivore nutrients (lipids and the rest), so a few other dinosaurs show up there too, but fewer than at a full migration. In this older system the icon also filled with color as you got closer: a fuller icon meant a shorter distance. Replaced by the individual / group migration zone; the map file still holds 50 of these zones.</p></div></div></details>
        <p class="note">Facts checked against Evrima Quick Guide and our test server; icons are the game's own HUD textures (NewUI, © Afterthought).</p>
      </div>`;
      if (p.title && p.title !== p.label) h += `<p class="sub">${esc(p.title)}</p>`;
      h += blocks(p.blocks, { link: (c) => ids[c] ? '#/dino/' + ids[c] : null });
      if (id === 'lore' && p.glossary) { const prev = app._after; app._after = () => { if (prev) prev(); glossInit(p.glossary, app); }; }
      { const tq = TOOLQ.splice(0); if (tq.length) { const prev = app._after; app._after = () => { if (prev) prev(); tq.forEach(t => { if (t.tool === 'pounce') wirePounce(t); if (t.tool === 'fight') wireFight(); }); }; } }
      return h;
    });
  }

  // ------------------------------------------------------------------ easter egg: AE terminal
  (function () {
    const K = 'OLYMPUS', P = 'OCk1Lj84NiY/NSw+MTY9';
    const dec = s => [...atob(s)].map((c, i) => String.fromCharCode(c.charCodeAt(0) ^ K.charCodeAt(i % K.length))).join('');
    let open = false;
    const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
    const tbtn = document.getElementById('aeToggle');
    let globeSet = false;
    const globe = () => { if (globeSet) return; globeSet = true;
      const put = u => document.documentElement.style.setProperty('--ae-globe', `url("${u}")`);
      if (!CPACK) put('img/ae-globe.webp'); else load('page-lore.json').then(d => d && d.aeGlobe && put(d.aeGlobe)).catch(() => {}); };
    window.__aeGlobe = globe;

    // ---- AE sounds: game UI sounds (FModel export, © Afterthought), quiet ambience in the AE theme ----
    const SFX = {"type":["data:audio/mpeg;base64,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","data:audio/mpeg;base64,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","data:audio/mpeg;base64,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ciY0AssQPoa9GYoZyYinSOSLHqzsXDV2dVWJaPQ6xX/4agGLotPFRI5MGqC7CcnkIpIXIrFLSsEyWiFSayLiI0AUS1BCFQzBeHFQbHzUjTeZpev5v5Wa5mpVVjil+ev/+G9ma+4mFDkBUPaYWFrWRjbfN/68SNr4Hw8sn/8t/+hf7P+hOdVjqaYJkxApcIVTGeF6guESYv/zYsR1GbI6KATCUD6Wic/lqanyW1EUUlMsSLGg0Ermnbe1GwSNVT7n7PlP//T5V6zonJGonYdebLb6ef68+cr6bBI3Z/rZhI49E5ZFAkbc0+VLXv+HFqJG2idaJ7GdXIgoP///JHjzv1p/3UxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/82DEnhs6VegCykwgVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/82LEbwAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV","data:audio/mpeg;base64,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","data:audio/mpeg;base64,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","data:audio/mpeg;base64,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","data:audio/mpeg;base64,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","data:audio/mpeg;base64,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","data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//NwwAAAAAAAAAAAAEluZm8AAAAPAAAACwAAB3IALS0tLS0tLS0tQkJCQkJCQkJCV1dXV1dXV1dXbGxsbGxsbGxsgYGBgYGBgYGBlpaWlpaWlpaWq6urq6urq6urwMDAwMDAwMDA1dXV1dXV1dXV6urq6urq6urq////////////AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQC/AAAAAAAAAdyTxqxWwAAAAAAAAAAAAAAAAD/82DEAB3r1nDBQygABCBi30CAAAAAYGBgbn9RPiABBwAAgpOfIc5/qSc8hGOHA4T6HP+Q53QgcDgoocFGU5zn6EIQjf6nDgoT5yEahCEkITOdA4AYHF5GqcjaCAcFGITOd87/nI1aEIpCN//qQk5znec//nP1IRpzh852QhCaiYcDhyCCZUIIEAKwIwAQwjtsXCZDuIUyPjlF0bH/82LEFyUrUso1j0AATJxUGserWpQ7E6gQBIBYFR0ALiOgdOExq4oJQ/Mk0Oh0Gkm04hg3PFhYaKgp7emMF8hHoQryckWmkTp5v9Jxdp7GSMFv//+PjNHih1PUK3V3tx1zc/y79mVS2kTcxq/XtDNtfEd/r29//wlX//3/Now4LhzPap4C3741UHyVJGWl4IGEQWOgis0XJULiYERD//NixBIk26bKrclAASPLpw3EnspNWhGjjrr7HVKFFiKcw08yTShqHCo0cU9UzqSYdqOZhosSKwHxKXS5TiKz1/VXW20rxfNLTXZNC1i1k0zc86wyrDQVa+2v//XNf+3/8N1zVx/EN1/DfrXDS0mwLMSaMBqJAXFgKigAwfgClgAQ4ADCGEIwWGnEoxKHKoomKJ4A6gtec28TS4ULSf/zYsQOIxs2uiNGMAGxmPMNZNIjKFwnU34Z83Ta2tyjWdqhFIjQSlNUbQ3l06BN4vGczxhxpI0gDoAMeMWoehbflGlZ//WPU0pap/tpXm9nqdmkZSlnh2fUE0LMPQd2uv7zs7Z2uHLj/f9h6LKcouL+X98P+zsWxZU335WHquusGDnn6jH//kW15+MVke/+n0kTScLbcT1uiESDywj/82DEESOD5spdj1ABS/dxrPnN9EZ4ebRCyiGcgGBQiAYc4hJkIgLBsNDTD2nmoaKijCXdihOhMpOPRbFQMxPIyxNNmnpXMIiNh6PiUrOZq/PZmVT1Q5GPZCa2dbm7e36MYSFCUjRyBu+yPO/Vqet/Xzz1uz57qc2t7VVP/7o23/7mow6WGpc9l48leXWExEpywhOKIgQUSWFgoOH/82LEEiRilsr/xkgAADDiSRlE2YKd5OJHvZjHKTKjDiZ6kpeUutuepe6lKt3+9r5vjWyuMH5GU+luRqVSiyzNmV58ZRJ1KCbLOyQpTjUopIhSME4lIm4wRQPiULB88zJpDU1FpzZImzzWpP3FrjaGBYlLNEmX5KLRKMvNWhqdfo0A1KlfDpg20sffrrUpASPAaFJafaPrxHXnS5Hr//NixBAfM86VaUwYAQuZjPU31Z2OQwYDN9hQMUjk1hk2jOVXMi4agm3NCG2b6Ww+GXmq7GXT1KQ+MaT4vb+prGdRmFEWb7CxIq7TVtSak2WXVy8+8JfVp9XLzv7NT7xtPUu6l+ubbeWuWXnLnP1uzOoCFDcRWMIKCpkCrqta+9YYoYAkKujx7TtlGeE2WR8asPMMGoQhCcPGh8IBgv/zYsQjJxvuiZWPQAEoTDxQ+R1mNZg0g8ceOw4NpgwDebFYEotsIh4iB6sQLCC3BvDOLxSwg51Y9BorSq0tLXdWHg5aqEMuVXhzVHVcmT1MO3ct6DmQcxhlmGf7TKTvNbFb3r001/xE1P11tU2lQmu9QM5uUlHh0UWX9e+/12b/+uo7P7P06hhv/b///d9LXNLoLdbcqY6LCYtWwAr/82DEFiVbVvZfhVgCCxMYuUkgdRs1Ed42IjyiaqOSfZuWQasaxE1oP4E5BigJLc1pJttRh7J72vNzW0nTDYnbX5UakZRqAEBiPsXDne74/4vMDpikqSTMlk0wRHaXf8uv//////qbk7e11NdTV5/3f//3/t//+/zrmk0hgcFSqBsrB5Z4W0EQEdaV/VVBuAo3uRIkSVVVa5EjW+j/82LEDxzp/kgDxkAAkSBiRIVNVeuuChYWFjhZm2hsoWBUC4GqmyoqbB3qSKipjB0awdCwfFHFNRKkiqrW18M1xc1szMzL3+q8bbMULCxoKhqIgVBVwiPKXrK50t9JFnBWCoKuh08t2IgaqHHuVOrksRIGAA1DVgaClpNSNZ+ayka0mpNUP//1pNbkSbiYiOoD5KtNmWLTZRJulciq//NixCsdK5X04hpHSQNCkaIx0VHD6EM5Q1pZrHJtqjLDWywyZZDL/zaoaxyaf5q1v/9kMpSNZDWZf/lKRrSP//Ow1jksNZSP/5SNaR/DUMCFiWmKoZUVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ=="],"open":"data:audio/mpeg;base64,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p3/T/x9P9dX5lSYorUFSulZA0YXHGbbefRhYBbWrWynyWyNt1Gmo2xyKsOm3jtmVvlWYYFY+AkOEokibt7f8bOWY6+cn//lH9zP9/fp///qqIAACBAjurdqtJmoUS0ihIuDQNHtbpVbm1Dg7/lj/+1LEiIALMN8apNH4wUKbotjENXhKCrzp4lI/BW2Jf8se+WeCv4LIqApV0NQVWd+dh2WVAELVffIyM7LZZZZb//LZZ////Lz/st/sstl61BAwcEgef/ULC4qwVFWxYWFxUVFRUWFlCwuz8WwKFRUWTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7UsSRAIkJBxAGGOvA8ARh9BGIKFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//tSxKyDx4CmrsCAaEAAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+1LEoYPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==","close":"data:audio/mpeg;base64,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VVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//tSxKGDwAABpAAAACAAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+1LEoYPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7UsShg8AAAaQAAAAgAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//tSxKGDwAABpAAAACAAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+1LEoYPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7UsShg8AAAaQAAAAgAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//tSxKGDwAABpAAAACAAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+1LEoYPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7UsShg8AAAaQAAAAgAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//tSxKGDwAABpAAAACAAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+1LEoYPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7UsShg8AAAaQAAAAgAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//tSxKGDwAABpAAAACAAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+1LEoYPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7UsShg8AAAaQAAAAgAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//tSxKGDwAABpAAAACAAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+1LEoYPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7UsShg8AAAaQAAAAgAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//tSxKGDwAABpAAAACAAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+1LEoYPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==","off":"data:audio/mpeg;base64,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CQUApJnyAXAgEJH//44AE2hABmf///AiAQCyqAKACFKI6EoSj6AlCMTo2TExWuCgEJRYkSJYcSJV5NnZNIzjHEsBoOlTvw11P/ESgaeVOiUNQaUDVZ1f///kt5YOxP/7UsSZAAqYnze1hIAKW5zk1zbwArVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//tSxIEDyMxc1lzDAAAAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU=","click":["data:audio/mpeg;base64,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","data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//NwwAAAAAAAAAAAAEluZm8AAAAPAAAACwAACJEAKioqKioqKioqPz8/Pz8/Pz8/VVVVVVVVVVVVampqampqampqf39/f39/f39/lZWVlZWVlZWVqqqqqqqqqqqqv7+/v7+/v7+/1dXV1dXV1dXV6urq6urq6urq////////////AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQDqAAAAAAAAAiRf8XjWgAAAAAAAAAAAAAAAAD/83DEACPjtlwVSTAAwAgEEPtKIIkYAAMBhBD+EF0aNGj2GLgAIw8mTtoJk07v+Iu7Tu733d3/EZd3fiIcgQiGiM8RERn/7QQIECGWQIEIiCCGd7u9aIu9/e+x5MmTJk07vPd3fbO93d74smTJ34jP+0RGeM73d3v/73dsTJ3rREPEPd32i7v//wTTv/+IJp3Z5MnbEyd84JwfgmH1/6SaUSrdarSBQKMCKGBeDKAWyGB5mVh2nv/zcsQZLAumyl2PWABQGE6HB6hrk6BMNGkARS05Y2CREfySSR2HjUvBMN1yeSSwlMs2RlQ4HsCMN3H5onMas86TDSmGlG8NRKj5UaudKMOs3uJec3ks6pJrTHHvlWdOKo/n7Y99vfdZsvxUOURdLTqaCcHuoaeUjuvfeybl9sY+pp3UNbExdI1c8265v+o85//9sYb3vvv20zuuJSSuDYcFK77VKiKXQxgIhiBYcJufoorISt0/Bv/zcsQSKpvunAGMSAHsSk6G8jlSnSN6FaXPKRg+V7il2iYjjfmrr0NJJm0gGMjaS6Fg7SoszaU730UcnEZ1yxxMxT4zuHuebOcmVrEMk3RhNjUXSyE2Yd0FJNbnSVtgiI5IpV17dOKfQzVQ6qhnKMmtuEI3HJVXuOz+F4iEXOIcDODAVAu3K9z49b5PLnUbjG//dS9w2H9yl88eQIPkayqRRwH1/TW1W3aazSbTV5utRlsatS8I7//zcsQRKYvbBl+MaAOdXa9eIgsPbyeUaHpbGoXcFbC5iWkEkjBBMRgTAoKJpKrpTYlCUMkS6xjRpOYMiJ+MGXR6mToq3rj0NGQQQfMjE1Zda7K6mMy+blxBqKOipJL2u/9lIMZl83JQuGhuqpaJip1f//ts9A3TNx4IIOgh/ooqSSWivpIJUW11qRZX6ZmbrTdOykGTT1MmnWiYpGyUIqC/bqpAVECYCMqVMwaM8ey6JyoS3ST2hf/zcsQUJLMmiinPMAEKNeNae1bSWK0oKvm7km6Z6ajpfdl99TMy/x0d1mfJfGOJJPDWlnoppmPJlJmoVbrzKrM2pdu8o2VMclQMSJJSrJ/8ydTVVN515+PmZOadWv6xqr0cSqcnJxq31VEiVGkSVEiRJI44kRRnzSUEii2bS51RMTt2pU2uGwn/4riWgQkAI4Rch3vCnOAQ4kate4UOUauITMkEIcjknuzOD5weKeBDgyJJsKTiWP/zcsQrLnPmbYJ6TR3eLqNTmmw03QqEJoZMRporAmxooWyORaRmdtY5MUwIXDxCgRJK5bGEzaZRpEYOHYzcWEJCqrIsTMyyaODSsIqEQy2ZSbTrJR9zVPJJu+Ul706EcQt5jveuiYSL5nKKTd0Cll2epnPzI06HPZmucLzUWX7XuPXnKyXHFjWZRJJ8Zjnq0WbNT03ai00jEiY4HiQg2onWCGEJ4P1TRDJw+t11tz0Jeou68m2hIf/zcsQbIxOWbABhhvxTPaFzu3FEWkq61ZECYke50zRj4V0nIt1r+Fqa4r83mIFnXJBy5x2jYmEbJF6oCL5RpZL5iCI7ltCHCk5Xa/OmxqRsISYtQjgYTCFnKPhT6Jhh10NCAlVLqaTac3zLIizl6xnYluhoocZe+OWFVbp84moAJoAw7JbMrTFTASTUch2OYrrTF8quckaReZ/O2ZOqqJJTBLP3mZY6Wr+uwMRlqeTSKNPlOjJuS//zcMQ4I1OWVWBhhr1RhRMoCawCFcNlCiVIMYCSqtCgJNWqw1+KqoBDgIkEAqArNes37MsWNQEmqqrGpaxQEmOquqr+GHVmarG9Vh1VL21Rmb/WMarwCoKCsmlQX/FQn2hJagUGib4hqfO4EbqBYzsGcFYpkxN6tmKhqNUusoUZmW5punglUjJiZksWkFEAw4iuIHQ28S3aWQMY419rDyXhVD+ChJM6OEdRCPzHEhYYw6GFG214//NyxFMge74Y8nsGAAVgqDBYTicKUFU0MCh3KGlbyFTFFGWdL8iAgw+X+FVgH/7MwRhjIGNcsCOlQEvXBKkAYsFMZsr8BEqmmXi0TryW2W1EkaXC0TrynfNlrmn2cp8p8/3/+Tik0Trytl8qWeNNfKfKfKa8p8///122W7tstsnQuWeFkRRiRsJGmJETY3Kdtl//2tEGKWRKua2XynhctevlPFS2UXCRsJG3LbPp/5a0auainyny//NyxHsiY5nYAMIMIZ9fKeEpoouEiMpJXuUxRUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NyxFUAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV"],"tap":"data:audio/mpeg;base64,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","press":"data:audio/mpeg;base64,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","cancel":"data:audio/mpeg;base64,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","hover":"data:audio/mpeg;base64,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+UBL+Y3pQxnp0DP+Iv6gbBYS1acaidBKXVqPpSrE5m5AFPFjeY9lkmQQ20BNiz0ObQ6Wc3NZjsVRQ9Shtl00B8UwtRzqwtLc//NyxDUgI05ERMJQPDmlQGTM08VaZUkRaY4qzhqh6tXKzFqu/8NVT3DxKWzbdrbNf94zbrG0U8DVu0tR0rU0f8N8Xc1/xf8TPwv9/tfnROw2gKEcfPZ+jpV0pibA2gihckNVrCrMOcw4l9wUCgbIU7M3tWJG6Fdu8eIzRoL17HtF2ymKm6okO5NGfOAxwMtRuHa8pGkGaEcrDldFwlJKiKL+MP+fu+48zP25mfVVptbfCS/ra5Ej//NyxF4i604oDHmLPIjFeqJJW75ktXec/cijjVU13NI5RK/RO5lLUxpn5XyzGDxlAIGHu9Ya4iPfb0o/1N8RdzG0Asfh9Aanm8lRSMPX9uVFcM3zqN0EWrMPIkJGEDRLs4FmQsisVJHCcrsFSVlFP5xEKsbVEqrMiLARYVFnioVEyJqco1BoNQTJXXW7AvnyD0w4PQg9FArPbRWKgGUUKHUZOpxV3r3Wwr7us9tvfX/7p0fvVU+T//NyxHwim04MAMJK3PlFQ0OC6LloJfNLilv9dRRa832W2G9gZuSn7rGGhUJgapQCQZsjNJFXBys3Ny+ci7W7PlGIlLZ0OKu2flgkNec7no8zz6W8MmL4kyI3b/TygO2nZ1c/+9I+5825C9/JpTa2FbxyIztM0L2dr3Ive50+/7BVRV4LvDsnKki+xMzQL9FkR2ya0ioCRKIGmAcqYUCG56VhJWklSVgJASAkfhWmwSoGARI0AoAw//NyxJseC0YMLMJGTVf0DEcNCTEjUSkWJUcSJEqkjmzlPhpEolVHAIKk0ii285JgYlVTnaZc1FtNz9zcOJJdzcrexLQ6gRTpIRDzsFREJSoCDuJeVEQNQ7EQFOnsGgqDR47ELlA0PBqGhEDLix4riLW5R6InlfVV4CY00ClRxgXCgkSPQ4DIxQSqC+2kOW6j5vy/zsui9UByiVzEljkTFghNBaJIFFCgMw9iwIDMMuLxIicWWZcb//NyxMwjCdXoAMMMLJuUcXF52dvubNScaaUfF47XublScaBAQsxNDc3M3NkkaKAwMo5Ds7P8plRP//mVFqioikdjFMFCgolVVcNUGJU0000TLBNNUT///5VT6v10////00VKTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//NwxOklGrU0qsGE/aqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqo=","slide":"data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//NwwAAAAAAAAAAAAEluZm8AAAAPAAAANAAAJdoACQ4OExMYGBwcISEmJisrMDA1NTk5Pj5DSEhNTVJSVlZbW2BgZWVqam9vc3N4eH19goeHjIyQkJWVmpqfn6SkqamtrbKyt7e8vMHGxsrKz8/U1NnZ3t7j4+fn7Ozx8fb2+/v/AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQCxwAAAAAAACXaKxqhKAAAAAAAAAAAAAAAAAD/83DEAB5xUlQFTGAAFcCAiHmr169evWLDAwMDAwMDAzP169edksSwbgQAgDQRDBZSiwzMzMzMzMzfw7X/jCxzmzA8c1tevXr1ixYsWLFjlJmlKUpN1iynBAEPl3/wQOLB8H3ygY/KAgCAIOy5/7wffR7w///wQB8HwfB8CAgCAIBgHwfB8H1KqptT6aXmN22BshhiG1mDmxpqjEwjTGWOoJGLs4i9G1x6YClhpRZN0OsnaaThwP/zcsQvMVsWmZeYeAKgL0bKk0cWyTpwojWLsmClCfULE2p5yTSEvaQ1xGfMpPAQJummWKrYwvo7ipX+ncjtzvI3wm5gpdiZWSHRaZYzg0oBWOceNZogyx9wrw8V1FUDdbcqk1JBpfu5YcDMfDJSu9dyc2txgtmt3+64iX3XEsL7zEpjVKv8MG6dylzetLWjbgMTfLjW40seJ6VgNHWqtVOlv/LqTvETQFmPYc1kar23o4FuPRKGn//zcsQTJVpCgAfYYADYHa3Ac7A7ruXB8lor3LiUt0JTkj62bkp52fV3nDgWIZUE4AMdwiJpbQ1x6VzVEoYbudRaYJGciSPFckRDmvaY9Od4171c3UJyh2S0d0/ZLXzkqPmmTs/e8dPyGlb2c7WXt7PyZ2iwhmE4AXvE7DgkGoQcFo5Y4dJi4TjKBYVvDKClFQU5SlpBTFjqerH3TgZ34AWiy5TSHobi8Uts3qu5kxuKRWkzdJIxlP/zcsQnKhPCgAbLBYq+NDJ4RVq0ENUFnKmicTj0CRuR1IBXJH2qPi7lShmo/JYnEpRLt0fY41WfNVbTkBiNZ3JWEQv0OWqxacRQEyrqGfGZOVtFKKCuZmVtbdv/f3BzlYiqy0Q9lanq7EIts53b03f6PWna1Psc5NEkOzWoyoqqiuRT6Nc6f1qcghT+QaaVEW5WNGg+xqpI4MNrXDeFMlK0QNX6mcz+esFlW1WXS4SMdZVxiMrcXf/zcsQoKLumlCZ5i5ObY0aSF1axzrh3RsyMIuqKhH+r1e1HREcZWXsNV06TCijzlGg6KhoJ01lpPRq6Q++D7ujBrkP27RDaz32evUFN4hsqO29vjfyIpya30HSx+9Tldtye9qylR19Dy703QizpOZisd1MPYOHOdzEyEu6MrntheKIERwA/ngIGTOiBrDvzcEVMBBEwILYCwkvYtF17aZCtrbL9Va6iCRMxpMJfV2JleMBl1m1V3P/zcsQvLcpChAbDzRR4z36oICjkIiw5lEpG1FGA4wzuCBECBVHNADpYkKbU4rTFRx/JdVq8gqEKtAKZuZjSUZoi4mQcRzoBW9nJbdvYI24p9q6ivVkeFyziRyfAxKzNxPLJW7B93KmV5/8+U+5mf9RqKicpfWrFxUQpiwfWCizTmlXB08hu1N9Q5I6QEzCTTgZVYfdIVSk5cz0MLAuJIEIgBQdRFnKEx437ZWJJiJSx7TMtX4N0kf/zcsQhKXwOpKbLEH/1jNCWLzeDsLide+s5ymss15t4rluLmTAdF7u0lMWH+l1lgoLKHXB7GmOSgzvrhpeJjgQ2r+P//+YBXApIklxHgcL/Xfjf4QXMPavquldraub3/lbezVtNEdMz/i7q1rjp3FJPItmqHpkWRHVYUtrfqIvs0isYznQxk2qKPQkuXHhwQaXMUNOSodDoEFEgNurCvJ930iX1HciVLSOXAcjdKzx/IiUKEsV2kv/zcMQlJXwWsC7KSt46PwQR0lbWpSVwlkduiaE0AgJ8egXjdQXOaq0xFnqJ+L8xdhq2YbkILZsRQVUniEDDRGzu/TerowvI6jlIdFVa033FzOqu6KzZpcn1KpSK6sZj3N7mVnppqjXZlR3ac7uydf781ySsV0VqNQvV0OVlHwlyVbA3+cxy0gMEPCLlYerc0Z+28c2Dm4Oo6zjhAVcGJXNUAoWbZOCUtWnTDUMdq2x2nPzZDUsJ//NyxDglur6sDssGv8yhOymsPDeDYVuU1Osfs9VfSFYxf/s9+OAnkbUmQWnQYSUgg7lz+Zq4yQ65ZeXn3/+Yys8i0s3v8e255URBzxOg88XeO0Z8R342xvB98oj+O/+k+Lwx3AXko4qzldgQEIzkubkHEC4RH14vg6epj4vgbJAVCcPyR+zCkpnKclunbC9KkgA8PzGsl+v3h4Gjg4Y48e7G7Fj5pBsj2vSaNqIv6SCdra255W/E//NyxEskvBa4NssQHhm2PWnWahGSuGRYHq7us6fO7PMW8A3H2UpHrLj644WYr/iP+9//r/+p5j/odK8oR9PCS0fPFzPf/PT8b6Q11TQmz1Y6JyJx9wZJpy3eNiDKrevQuZe+Aeyx5JiZeeBWlxQJHh+C6kSum0MSDLAyEuaQyYUjVQRTTSvx6ilLqbhQdNqtZjY4yJ/FRb7kZSpVCjKIndlMpiGMsCorNdejqtGKKy7tZSOVb5HX//NyxGIjUrrAVsJKv2BpCvRaFZ+k2lnIlRl1d8Jypbfy2uG0eczLNH9z7e7/+5PI416hyphVHkUVGLTcuXwbACBqAdn0ZfbTywcu1sMCUzgDymjUT/WZdFziSAks6lNXFSg5nze3V2w6P9Y0qRG1nXu6g95WrqUblTD7rMqUmjc5lSGc9/29VQ1EQJeQiFO5GcqjG3Bi4YqO4avUkpund1p5La+TV1W91Mv9fdfjIZylIdszJRcx//NyxH4jc7a4NsJE3z2tN4NjjUdnMB5gTNEInDUKl3GVHVgbMFmViZWy8mWIEFpUJxgKECFjGwS/YU0YFDWcxFUw8B016vdlHGjNWcCIQgdPHSazqEaRnTeq9CUPhclLgvEHTqD8sTZ6VhsGhI2FUyg/CxF3yEx/uyFGNCh50szUpc2GF6+lKd55nPpfQQqwiKgEukk0nSNPFlVqtn1Xmnmniou9t7T9mo8+YvmxbeUSWpyXOg1k//NyxJok+k6gDsJHDFiJxPw0jOTopvymQo2gCd0KxfRljO2v3YpIlANxpgmIGEIH2WUnpzmYjutm3uAiSnRwqFVh3bu3afqBByNX/NpCnEwdHG3NaeDgKSUe/3fhQlg1CCZTCw158RZfgtc3rZyWZ0PI66mIKhHmdrfu5eTdav6Mk3aJf/33Hn8/8ByMTkATlfAZJTXCaknqShjfJSM0gCMYRWgxQhFIemzXl8yIgYKka4wRdCVw//NyxLAj0q68FsGG9zXhx1QF7AC1NQQFCBl+wY4aiz7NdruN2ZJH1A3HkMxO8gJ1ITqtPRikr7rXK0Xnr1J6gRE5YyGHNwEXA+awwwkSozLHKZXTM1yd25wInxCj24gOUNtPGQmj/z75qQas+LjnLg/dOW2+iKfv6Ign2Ez4neJ21QtU5LJcOCb6W4r1bTFuSukqFqCAyhUjR5b+cWm48Lf2xF2o0zsisfA0KjMFjTsJzc5khOJ5//NwxMolCe6gBtYGmC5GwjXU+qwz+c+YhsFGNXbNTFnwt6ZuchEaddc0I5wtJln7MUzVF9Ecyk67lXM+Foi1zgQj4RZ0+1i2QNCUjeruSJmVdK/NPQINB8CBkQHBO8LqDCzRf8nPtIVKJMY6bNeHMgvCCZITNSnMaBNUQNuSOxLN8rN4NEQczNIRigT6cyhdwyqjCEK3EkztZM+kBTpUDrzHjLBZmSAMtfJiK9lV3RXSvIv01lf/83LE3iQbIsw2wkby6zHkPtwiME8INInDlJCqPNIy05DUzyj4mC979u/zNu81bEuX91O3UUFbBNe/t2ame9W8NUGizFiKYSa6lxAoFhQuD7AO9y4daBh7OsseKyTmFW+z+tEVDT9BigXYIDZ+hgWFHJMhRsc8sdWAaVCaEiHCjNEDGEgu0OC5NHUBRA97cyywnGGGoA5eYkEaZiFjxEMMEJFUwgGmGBgYwgpD7ouK/ynUrlMBu/D/83LE9yniBqAG1kyUap52120Tsv/bfiS1atBnbtZ2DyNHrrwacWl6R5llxtJFbqSt6XspJY0pIt6BtLLWtHDDeTGKgkSRoIwq0SGMGlUyAqX5l+ZGX1TZf47IkbUEB0JSR6VYMt4Kg6IclS4uSgo7j2qRYvHuhtOsGh5QOvpMQRp3WEni+HRGMUNIDTQYuGIg4gwDxwchONiE54wgYReBD4GRe0BUuSAD0Bi71MkalhgKAq1drO3/83LE+S/i0pQG0YdswoLnZhFEiqCpZC8OEZQbbJoQkyx1wRn/lSP6ZSlDPu2aw0RrorV7WuZ3b5obyfnsZw6nfk/+/l///ZVmptl4oM4eSD1x6GhGcQDj68j9Sk8j9aLfjkxBTUUzLjEwMKqqqqoRk3IKBGlcMwipIOKUwT1WqoMgOfItGOqAA4yiy5LJ0YkWmTEQKgzfwe5bElevzEmdUrmxYKAzkLIjyM6t+JqjTJHeRp8cFSH/83LE4SMCxqAOykcIeo65tL+FsY00NqXpAiBjlIYrsrdlRhTPFgIcQCTUs6+b/1fInIp04ttI08iTcsyv9antci7w8+dJPKEmU9qVyqbMc6Jb0Tdiew5Ls9fd7/5tsrbmhynaOWDW1ThAw0+aUUYFmYl2eXOdmeZG2Z9cPbBF6ObTMEaNUugEImGhXmBRAgAQA2MhUOEIzEoTEB4PdSqmG05OwughayNAAyRDRWhyn4YK77Oo807/83LE8ic7XpwWykcPZYmGShOJiMVtCAmehMEiJpdy7aKS7fd2mvL/LIRFBhawlWU8gVCslMwBxw+WRmRIi1J2z1vbP/4mSFN/nzsM1/f71/58FZPTsXz5/xfMFzO3YfQLPR+MT53c/d7ze7qf9LIuTFgAFUhrsSYgMOhEMzfkMkgpkZkkAXYXjmUNGVIBP4CGmLhw0iZhA8HRgge0w2YcwZceip0jptx3dbZpEDrJUrXevdwGaUT/83LE/y2rLoQG0kdJz1847Yed04dYiJEiFJzkIqPtTtq5qw7Z0ImxEcnYyDrzOSmIZDU23LtBrsinlt7E1OKLOFUNyJuEf863nlz8mOZ/3XPYMKC4cGvjoqmKuPwqLq3hj17KiFBAaE3qAlTS1TlNxYY4S0YEBVADEhBZhNmE2X2LXAgk1iVDjRANU0xfzZkIaAg0xCRLUvqWzTUe1Pm6j3Ard0jXcgYwJgvLqYomRWUGRnVfAkj/83DE8ioaqogG0kdEYz2+VtH/9u0vs63nPKTNt5QrYZeQF6VdFLhfs4+vaiueHdnVZ+hVfOF9qr26VjclirZoThE4pl3fDBQTrmWDhYwOLCtwRRE9oBYpr2pRuyAxYge569RI6ROCpdC0mEjWiqoO3jLJupDVBFkOmAQYQBnEYI1CApFYyijGRN0I6WDCxDUvkJIjHmEPJ6CScWUIHI4LjWcpurans5jYZO/LEWJQfqAoJieUvv/zcsTyKonWmA7WWB4hg7Fqfkvau5Vdi9u3PKGQaGrvAIKFABJkQqIEBuAwy1pmZmuWysbaoZUmaEsMiPY75fz/7/mFXRc9LbW0iceIzQNCQmTCoskYbuKC7UnSQx1FnKARhwPyUqtBQLa6BkgotOtbCE4C1iAAY4eCAAswMCKMMRNUPCEyxjHEVXGNMIamFNQ2YsMVRTwGAFNHTQQEKQMIHGhdKgy3SAZYhPdhvnZnH2JqnRmvWv/zcsTxKSI+jAbOhphbNjUmF88RnpVQFWFxPa85aJu9H4/qntDLTS7M91SGYlcikKiEMYr3aRkCIazMiWs/Tl21OdEp//6Ojs0WUhKhHfY8zsoqGYgziqCKwopNUu6ZntbkrkxBTUUzLjEwCcow2epZrOHqIx5CKHi2JM2dG5oOG+QLHgFM3mz6bCzIPAB2xgGmWKqkWAShZrS9izzzJMLoh5us9YVA8n/FqMSlUIcn5BMesSn4sv/zcsT2KHLugAbTBSzLjGGwsxgSHPCk44VzIgzOFEsbiiK2kLCJTfegeyESILgAnLuU0hvlEKTzyOSZboMDKmomnEzoSIiVNi2k7SQtYuXIoAYYbILlbB/MnhUT5NmWZHNqAKpfgH2JwrwVQZAEYERpgGLEpgRWYWvCwcYKWGKoZoJeZCWGKkRhTSYkSoSCGiUA6Qs4OpY2djn0LDwU0QBVat9/nZb+2ppFIiqGgcVxGnQHWeCvhP/zcsT2KBJKgAbLByT1S5X7BdjGvy0EjEWJQkBo7zr6MnLNKoXJIMdijTbc4cxcqFZTmJvPfCaDaSJVHivvZq3WRcYDYAEVRF5MbeLP6gCZDGZ0dtIiAoXqAMBiiJF/KLzyxOkKAqAtaQFKIR0YjmxmwfGYgIgFMJgcwwHQSLjHJHBxTMdBQxsEgKcbdxMEKHGNKIUgNGnOQIhRIsmdwYyCZDJAaslbT6sAomzOiyFtdRaAG5Na5P/zcsT/LEIOdAbeDLS+ahufvQmmtzueVmhp6TFYBErFspstZnBjMMMzYeDPmVZqNBSXRmtQg25ntKzMZ0lT+lSY9f/Mj63+f3y8srn+oVSMzXv560jhF55L3jyv6kdSexU+N93/yGDbcl8tC8zXuykqC8z9hN+hz/X00QAM7HgawGXlhMcFrDNloKkxmQyKCphsmDtU4J7MTBBQTMSFDMRQDIaZ5esRIoVFAuDAoCMyCS1RIFo3Mv/zcsT4LFOmdAbmRn3FNWLM3WM5LqLqkzSHeljYH2abQNmd6GYlQTcugyiu1Szikq8uxpoMniv+Le0dpNqTZEn5mSOAdfOFK+GRPc7C1Xqo8rOzLWhUMs78rqVbXTcxqtve27MR8YyypYTLFwE0iitKBKfSTvPMqNU3eS/xSiXQIEqaPqRk4pg4YmJgSBhaFxqYLBgWAZicKBgdCBCYjJRkQYGQicGI0KjAyqHzAQxIGtjJR1YC2v/zcMTwLaK+aATZhWxUBpzaoyAHotetrZiTuxF/56SwiHXFp4anLkB1ZNekN+huSWlt3JfUr57v25uRYVpZncylFLT3LETl+rertcY6plnY2pcpOaE2S6seTHXoGeWpKdKZFTp/7gb065y5c37//v2mWZ8adv+f/86KUzpzaajfS2anXl+qKcBpx8bjKh2aZsnoqmNhhjwGZSCgxBMHBygMAxWYEqgBVMTRDEywVUjCioBEBEDa//NyxOIsc1JwBuYGvaDRA8JOIFKJqA1AKIZSF3UxWZMojMfbWCn/eaJCXSAKAqOgIJyZ5eaGZaSFnrH9mXD4heX0/pEOLTc0RyaQWsoxSz7tO/k5Xn6GFJecrn8vK9prNNZU8nmzvP//9n5Z/KibQg1AdyJaWKqJDCIyar2NSJjxcXDZI5ESXba6KmBh34RZhlliJEIsJGNhJCOmXg4IAXeMmDTECcy8rNAUTAlEzkOAIgZQRGSh//NyxNorIk5sBt4SrKZIPAECWgHAclGiYxoKTHS9Fg5JYRAxEDtPbizyJtaarA0uAygDImgNGjUtwKoC4KTcaB90Lx2kLHxeaxLS3wqGfFZ1KxAwJ+QhVZ4Z0u9KUFVoJDGQ1BSW/9DVVGMKP/7f8pDNUTyLy/qr/GP6KGF0/RoKjSQgrD/3CpbDGqUMZ0kwKHTCgpHg+YjBBnBomWMsPMuJMWYOc5NCtBqYwgYFahATNIfAy81w//NyxNcpusJsBtpFLRQsBw8GkQMEcUSHFYouUpunOrKtp2nmdLcStyZ5ywHCEIeGjXEIXPUeHpIkEHBwQztj755PRBWq2uTKrPgXW53/0hLlqjZE3SpaY9oHq0TDJy9T//G8Ug+HvqZ4+YpvrrjHDFiSENB9e0QHvIbiauV///qQKjZmWSmjBgbPpJu9IGFgIASmJAsMQJjYuhjLKgVFjiYzNBqA5GrhmZjTJkYwggtg0DmJiGYd//NyxNoo+r5sDuaQPCSMjAK9P/gXwX8j+HrJIK6BARJyzlLYFUqgprpfd7YCWY9aroov2ddOll9LJH7krqyOlsFg00TsWZUcXmdUaaOI7ZjFj0sem1dXr8gzeZKKu1lRhueqRZHfKMG6ccAzmyghGjbBKJQ0tk2eL7QVYVPKf5BVNFCSn///6lVhgpCpjnk5lOrBkAg5gkLoVCMwtEcxgBAkAsxgFNYQxdHs5UMM+mQN1GzSBrPo//NyxOAsaepYBuYS0HQMppaUDUYxJMBIkawHmAp5hiSBgMwoYIgxoQ6El/FHErUnYcTrT7L1lsEUa6ONOt9IxZ6czN2cM+eyWuYyFhVSVwEITweeSKTCDjw6FwqKjxqgaDSGLy+28mOxURwPGD14zbULCre9m71yL3BrRGNQChZcPGlEmFhIcBHNLNnJBRihjTznqoSSclfvWNWtDB1ETKVOjiASDJkmDCgVDFEXjB8CTJIWhkDD//NyxNgu4c5MAu7Sfg2EwwYF8xTDYxgE4yQCQiNswUsKyjLQTEJwucMlRGCBABKM44TMWPKDZlgyHcDAAKGGA6xFmploBnfcsvalqmiyljb+x5eMCwBnC60di0ScfG8/JOODC7QZaHsBoACRIVVdjVxGdE577G1V6U1KM395cr1H+f1XdMkx5kui4nA4a1299FFvPOf3t7pdCq4DLxbOygwwYxBQQoTRYEGIgQYpB8YAwfMLBEvW//NwxMYp8epUBO6MmErMy7o1aIymEwBE4hI240EJzGpQNBFEjBmsmSCGAEvIXMRsLxO03WGKJfjpKKvM8sHyuNUVJK605M8hqkxt3rWWQZUFObu5NA8Hg44IyIk/bqeVKmsPGXxnauXDa/Mx+dc/uXbdf8UEptdcVFlAUWLMZ7P/59wDtXletaowAAA2DopvTRQFjMopguBZg2FxhaIRjIEJhGFRlw+ZKMmWF5rrYYbRGnphwpz/83LExyZKYmAO5oZ8EqEZOEiz6YuPBlGhwDCQz8oCxIHJ5bQGgoGFUojABAoFWuqXEIAj6y1lrPn5X1Grzl0cSgKdA2IE+fNjcKC4xJEHbIZ10oUpGhwrLDippRyt6pIzXN+abMvvi64P9cM5OPnmPZG7jiZvuZd13X7dyaVD8BQK/eL8alQAZ1MpyAbG1QEYEL5koDAIPtdJR6AS+hLABoMuio2AoyP426ogZGtlC/sPGEVR0TH/83LE1ylSSlAG7tZdgwGjRkQRFSEcgHX2EE3sURV7DUNwzDrJn8W80q1MMwl0vkMbpnrmb9JdmIjKsaVFOCaWTMkfOH+RRsZmnYZ3yoyKf+6dW/c2Zj+mis/d/Gqvd/fOzv/n/850TIPJgc7nzq/uQYA0OY7PEYVGOZBhAYOAyYhhCYYjGYIhSZSgKBlCMKiEMWRmMDgfMEymMdw4Me0NWqP6uM1DAqU1p4xJA34oBbwQ3MoODnT/83LE2yTyRlQG5ox9QijUFRoGYEAYIMhKZUggQjbAq5O6VqucGJVWxu3AEehpqr2tjgRbczTvNASBt0pIWhO8jJQaKTEoLCrrgZisggebikytasekkt3X2WsgjZio9WDH3Z3lf2smSrYwNMfL5uTqj5u4/76qwYL3ackwmYZo4CSKMjAoFQ6JBbMORuMhwHMVhfMOQ9MSA9MahfMvhGMQAGFyJot5rjZgjhm7Rc0McGPaEUMRkTP/83LE8Svh6kAC7pKbSEWdgR6FSywwQiMeFL1uSFBKYVlToBAlH1L2ORJxY219p0RmobjEDPsu1ZDYoah0UklRRokrFJQWNF3E6IJrhtCKBwii3Fc01M9B0aRuSuTiE8vTbKNrnJsW3nyaEVD4CKjVAkWWOBNAmj2oKIa88r/vgZuKmaebkaApSAj5MVQSMORHMHRfASgAocDAgCzBghDK8MTKUKzEcLDHQBTFITcFzimRMOI1hnz/83LE6yzB2jwC7pKYOa4qZweGHRENMu8MKBCFZW4ARJCeVAzRW1LbqQclNR+yIGtNQl+W4NCnJBCarT3acSBllJ7w7DT7kCOa+ERyyEok4sFIIVWhDE9AaZwQpR6vQ6/ZRpD1KYatPJ9m/sYS8avJOrHb0Tc4T6lyf/tMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqqqqoAk3L9+CBwetsIAASaDIWwcaErSX9LuPwnsW/a4uL/83LE4imB5jwC7pKZB21qMGRGac3db0qh90W6vmxp64/Fsjk99CCj1lsyEs9y3TIHksLQ6ccqXqtVktcTvMeq15MlmeEov6rA68PkUhtwAMpWPSBYBeWSPQwf/9/ez/rqTEFNRTMuMTBLXmSxOYVmhnEPkSaMtBoCAMCgzgGTTyzjgjSNDSDjcODCiDHGlKjWkQliGIwYfCIBkAplggsXBR8HFzRBQEUMkblatjitYTqS+SKhLIX/83DEyBxRjmhe1gwctoaAmUS4D7otOzQeykhGKcuDoYnaenpoFdF673zktr0UP2Q2bWadspvZreyfy8qq2mZZcFjgIpLvhxwUeC4uo+FmMMMSdt+S0PYAkf/8RHv///y1MUpnOSFDCIAEiSMsAWM1xqMXQUFSHMJh7MdTvMVg4AR8mFhUGipbmTAdmHJHGHQ0AgczOozkFTQCTVNQAKFfQGbGfqnDLmSdD4I05AwpdPpgAgFgZf/zcsT3KGmWPAbmmDwAZosULAV1rgXmnWiEv+NwHFHWTFY43CrCGeFgC4EFsGjTrxieu01VrsRf1gLNaHJaUBP6/E/aoKXlaHnlQYcTBgCqMjwx6RPk2Qzbc2uQ5BRFi6GbMu3F9VKduq/WX7U6pYiXLsWtvu9KMijHNZIxM3iBMADDBycgQKDCsWQ4dwCHkKMaRtDk3NyuNiNP9FKKR7aRgi5NnOyNFNwiECgAFKhUEDAIQjMuUf/zcsT/L6oqIADukrx0DAJ1TCgi9zcn6T7EAFBdGhAAvCnxZLGmnUdV7lOLb/OOulmj7vRSoQRRCYlXIWGFxCMJjyEHEQGYmkSYIoWAHEqIqviaRp+MRI5ozi2SnIVswfFnWGkBMVMsKyYoiWJkiV5Pveo3LqT1kZMMsEsDsxgnzDoFCxFEAGMrHAyoyjE6fMnEEyCdzLyjNLs4yiUDPpPNrIk0mXwUwBoGBhxPpJMkXDsIKiG3AP/zcsTqKYHKJADuknwXEmVFmsIFwQheli/yvEykkW2CoZdKv3iZIXSahB6wr/LVTUyjDJKdnzSa0Pyx3pXAVuYldughqGGDDyIGDQqJwprhEKpisiXGQyeR7SEyXULqECE+DbHpu06giSXjWu3E41mbkc2vd3lKAZr2NTvSv65hljtnUpefoC50SRghitZ2BZ1gJihxiJQORF5DPHDTojP8htuY0MCmRwRiAMmQmJCGnbM4CwQwwf/zcsTuLXIiHADmktTMiWIA4JGMbCBBdxWE+iBqE9BCxODgaTIczjSJxGejoycPpD4qSJm6S8RRq2EooUd/hu1RMo2GxwoLU23mcIEKZSuDdDzGmxjyUtFe6rTOo+NXpmaJogCIKkmlxUWqx4UoFkSTyP6qMIY9NSstMZSoM+wSMRwwUFEY2mHIomSQ3GKZACELjIAGjQsKjDMSDA8QzojBSadKGb0MdwQbQ6dFcbZCxoqBDElB1v/zcsTiJ6HCIALmnh5q9AiEyBsxwsHAX0AoAxIUFCU1UvUgXuRBcTQGiD4UyUMJJqEwGMfRcwJQw1SSEmaVcTmPJDVYyMztpOFaPxldD5ZEMztKuKegMz1iojmZyYrwWxuZ4jzbaswtwMwK2mmhQ4m7e+IP3859vr/FooKqZu6KMPXM70+TpwtBJAMNhswcLDAAXAR7AA0MxhOwvEQg2aUIAGlpGPJGtoHJaGMEmaJAEEYoIYkeov/zcsTtLWIWCADunpCI+jsEEAxpTtlsVSAdFpDtLya00Z6JC2dpsaTGeBvYaoycCItOEI6DQX1MgmomHP8sjXH8S4GxOPXF54qR4wZLWnzE9i/WsuueltC+ci/K5Obd7XZizxou1KB89TgGHMBZI8GeDOBxMlGcSShhkXGJRSCj4ITYZlAICMActm2Yp+nid8+gRmNDdzm1wwQJMfEiYQNBUDBSMBCCAIRgYqJmMArDHPRuLLJrF//zcMThJKnKCADmmFxZdSCVACm8gs9cOl5QMEtq0p335st1ZqyppRgIIkKnS7MQLRWEIjgCqjoyBJGe6WTpTbVqZ5c8OKocSyVUTRkZHx1HCpMl56VidAuVVZ73ZhPa6txduTi40VBWWHiUN895NbwMMxN4bApwzZQEpzmCTq1DUbxXkYC8b1aNfBKMPLTSjjTOQDAMCrGXxyIArhjgKOZ2ZQ5ivFicwTRakssv9IlR5k6lqPTG//NyxPcr4eHgAObYfBj6xXik8txsP9AUPvy7Urf2GF1IYqOsEc+TCYUkSaSU8VUPkq03oUnsrJsNIk1HsrJ5LJRq8lHMlGErxEqnCbMrhKN40Cws8KmUgsLgKWEqMBC5k7/6v9RMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//NyxPEnueGcBNZStKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq","hit":"data:audio/mpeg;base64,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","dino":"data:audio/mpeg;base64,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","flip":"data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//NwwAAAAAAAAAAAAEluZm8AAAAPAAAAGAAAEdoAFBQUFB4eHh4oKCgoMzMzMz09PT1HR0dHUVFRUVFcXFxcZmZmZnBwcHB6enp6hYWFhY+Pj4+PmZmZmaOjo6Ourq6uuLi4uMLCwsLMzMzMzNfX19fh4eHh6+vr6/X19fX/////AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQCfQAAAAAAABHafv/i2AAAAAAAAAAAAAAAAAD/83DEACIhPiABT2ABpSlKf4eM8feWM5y3nW+Q9VtRbBbBNCEIQ3gCAAAcEQwc5gwBuDcSxLMz9evfWUpRhYsWcxTtvMzdZTpyixYsMzMzXr1688PeAAAGHh4eHgAAAAAGHh4eH/gAAAGHh4eHgAAAAAGHh4eHgAAAAAGHh4eP8AEf/xw8eAAAAAAYeHh56AAAHf///6VN1YJABI6Ye+2SgC3q7cllaka5+TDyWMAK4uEsYFLJlf/zcsQgLZr+cjeYeAHtZOxyFjDmFrMURcXBYkKs03ZDzlVLS6Z3FbWEIou2ZIsqXmb2NXk8mVGFWfi23x2CV9RCGBQI9WO0E1ud3ORVOOlhT23HUcfce+47ZGUE9medcXZqPfBxvLLDYDrd7pDjv4+Il2A4HjqPLI63SBmiuZbt+2C1FcqYUbH3/fESPTWf//82hSb3n7+Pj/LXI1tsVsneiX0q228qUJrdirUhtet2oFMKLywd1//zcsQTKtvKwl+MWAJMA1LmDwS42hwdJRDWPh4bKQHwvByZogCFjAPjcNh5QtNQQCxhDjoHefH9AeSRbjRUmm7zdjiZcPemenJg+TSZ9h9knI8xVdvW5XJA7DjG0vpoE+KYo3ckgtDnXVRVZesfi33H7GlJqtT02MbCyy+/nlqW53/wyj50/J90IT8U95PZcLmldM2vn/////////////85nIup0xUCOIAARqMqR/99h4HkEZM1TP/zcsQRKasmue+LeAB5NAKOBPR8YQglB+m4Z9mMnwsBKzRHMOI3EelxencZBOkUytClhvlMiialjWDrPxXFGh0NwLwLoWTm/Tzw/zZQouCqumy/sZuuOEIoyqd+tYZdvIdt6141rb//8Xz7//1TP3S39L7vr///2+8/W9fN963m8+vv2+tf6p3+38mv////8euf//7a///9MfwNO6HtGQ1b/Lq8UxAMk3M1k3zzOkP7Y9Ng0iP8lv/zcsQUKIsuso/ZWABuvzk3K55+IKbi4z+zMouw9brEFYfQMgQhqUtpb7SJw3FxuajtD6CaCKWDyXEMarysPBwnEMCcmqbmySFaN3JJKRpQgnInGb2zG5zrqpfemfYzfcOrnqv+K6/jXdEbuKmVeFI2MZ997+qqeZ/+PiP/+Z5qpRp3VfFTLEnHg8YegNVtrqZUBDI51LFpEJiKVQ4ADbk79OuZph1LCGWeqNzdvGW2WuKhKaVVmP/zcsQbKyPGqVdPWAEQpC1RAJBqmwqUPHos+aG5sxWnqlIgTYrOE81A8CKdMDxuAiRh6JyJcNA3E9Ekky0ETVEbuotAzTH2D9xCiScpUidSKRKCwDRqNpqO4xI50tRJWtNUeThj9XTWYXbd8owcbDnQq59Tz8bUrmq7mp+2tn2c8f1/1x/P/zXx/9///X88xzv/o7FWytI5cnqY5EX9pWJEEhv24xSfiXqhKLRxvs6lMljOEV442P/zcsQYK6sGqMuPeABN0JhPqVUm4jlKpjubWVzbXarUSGQ66b3rc4Msu9sD5qiqtv3pilTzhHUEFII1r3TUOSPGb4Nl985qOe6OP1uPK2t3xv21aPrXp56FgLGkC+gx3TKzoXE9vWnvnFNfOt4r901nd/rc6kq9gQ47hO+e03841/j///5/z/bf///xGjVxCiU1fMUVDz9F9/t0sMdUucIDBfD6TWqaBTeoJbpkNIThgHYNbFY9R//zcMQTJBQCtY/MKAFWqsR4/zrd3+YDWFBhTqQxbIYriZjB8fRWuc4owWZBxxw4r2HCIiJGOqKKOAo1jCMeVjB5WEnGC5JVSMVSlo9LbFXdHtf0rb/RJlMQyOeu8mjWYl3VVUjznbctSauiMU+7fQivrarom4gjnipyGY4uYcOFCyDgiroLsRRZaioICQBPDafFouwXZ0mkwQChRZ2Ian8voQUC4/FDImTC7D0uh4gIyDFjWpwn//NyxCsistKlZHpGvGityWxh9gqRGgqZAMaAyYVZJVERGy6SRpXKaeh3fio39Y6kSpRIEOpbL65r9NFMCpy+WhG3DNC+5wVnfLiYPNr5Eed0q8a4IcaqPPK0DEJfca77FAW1JGeoNDB6RVaQcg5VkEqxAYb5DjtKM2svGQvyrWHJ85dSRLRsjB/JYeSG4SWf4u5zZgshT5tWxc4U+EcmZ3mVyDK7NqVuCc5VYik9nLzld+1lRSux//NyxEoe29KgVnmEnb2Qv1ahnpofbVEcj73unZjf/bzPRqzZjFahjbt0mM69HmM1ZnM5R3fQiBm6pomFHbFVAOYSVSWY0YxGgd9ZWrSuly5LSrRpo7LYGDkSUYjCSdwpC+i2E4L+vsujVv5rCapmrvajd85G9WkU7lQhvcxh6pulKnRLMqIz/P0SWWY0qrou2u2arEV0Z9d2J9nko9v/26f0/scio8tjohNyKZXZ2Z2DmAHRzgBX//NyxHgfy/aZlsGEnSiwkg5FcRIqEEDIgU91UglHV4JtqqwO2heKiD42Xas9eclkwJSaOa0q0f7ikKXcUokSKopyHlU9j4pNxHTB0KCL281ICLZiDCs21pUoHBo32r1SP+GTf9PzOxr1qTUvM8ttSaN3b6xkbLbTUp/////////brXZHZL6gyjPYMyHACi2V1rb6IQg+ubEwyLmWbgUrHuq3l6UZRZAS9fSNzYUOqRbYpiHjj7cJ//NyxKIhe/qEJMMGcZCBQhEqHEZqSpa9aWl1bipQ9OW5LZWw1Le1JP/KlWYck+7GrjLAzL+Sie2N0BCkrQ1X87w/2Oc2N7sc1ps30jWlWfzC0uqkJjS663UuqX///////////7ydscKTGHBi0ruwqLP4AAEFVm1pCeq+KkxBTUWqqgwfkUt2AdlhzxLukjLUOaDS0IZFDNuzGpbIkk7AA4sEX94eTg2uhqbFkSJRI9D++81eHrxK//NyxMYii554FMJGnVj492KAQtVPPq/8pLGs5+3yRj1DHbGY4fc09jfoliPPtht3pGc0MLVy0OrCsM8p2kZ////8//+///+7Cah/WK6eBwjBKoimZGKlcgVBqplQ+85BQ2pMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqoAMEy//a5gQzJlaEUfArCVkEMxZLQyIyneMTc24VVZ3z+uqX6un+PuXbjjO4GdQvoTVjKrNMV2U7KQ//NyxN8iVA54/sGGmdlYyVKzlE1oZ21IZ5noUqHZEfbpVppl+paPkYu/ZpbPLuxfQyP/////p/51C28fjMlrm22s2dZkgUOqhVVEsgQK/E0C2qzRIFljavPt9hA0ljExlVD4IpWlDIuawIG2rZlN6VTESczaZgAIpqg+0ZWIt3OtRkIBBA4mb5DEeBYhHXgZrSt3bV9pFnd5la+lxs1L+VLW7/////o/////////p/////////7O//NwxOQjW/ZpvniTXYFHznJdL4qxqLq3spcNbdh84g/TdodCAiEjKFSMtZbK0kmJKwRIMgrCWpUpdhkyxlVm8SZXitNGNlbSU2ILWEgB7Wvo7jBVVUuGASJTJ52dM6QerQ1DCkxBTUUzLjEwMKqqqqqqqiKSSwAUjlQ84SPxfYyZ03QI0I4aFGKhiECY4lDk5HH1poIh1X0bfyH8s5mBa9mXS7uPP//7///67tf/Rnu89d5f/l7/83LE/yscFiwA2XFcv/+x//Y8X+X93Jf/z////k8WsbzXEdzOVoTaGwWFaULAOZOma2niK8ZxL1whysV64jyRU6eCDO1tWGI3VXM3LayXZHBxF6HGlGdNuDYxq1Ul5JSfW0xBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqoBm43GwGXMw9AEVgN5QBDBYALKAPbwBhA30ujXPGhsQAmhYjQvEGWpyLH1Gq//83LE7SYEFjQ+0F9cv/1NLmf0S/7//X9c///38uXvO3//+vLD//3//L5mZmdxqq+BdWhkufcEYrNqxFWllDJxgrXCUtO1w6mWny60Q9AyLpaYqpORPHxeWIVERy0Snh9T1UxBTUUzLjEwMFVVVQN7/8JTViMOsFjaex1yBgExfA0QgOAiMgxJ6W15FakhZdD0/IMcdX9/3u/53PmX97+Of/4zdz3MSPIz9EmOTNiwmZs7YGKGRqL/83LE1yBMFjRemFlcVgE4JeZnRiMA95gQGoBmqgbUuZu7G+cAUQ/UwtPKW0lMzMzOwFovs1qozAdPdJ3l1aPQDQWdK0a1BA4jiEBVZk4xoLn1qFXCVRk5GgC7rBaUM1gV+nrAlYx5S0uclcKEhoOb7CYpwBhBHaNkUJryA0VENEtu1ArHGvRuHW4vxLpuet01fdPGL+Evw1e52vU19nSZlYkZKBtme2ZzaVurM+s5bC9QTpyctur/83LE8ydsFiBU0Flcj9YYWdeWhWVCT0nJcXlFGh0cIeEjrq9c0g5LwxcJIsi5ie7rHmIpxEzphZu5BflWUSPMQIp4DlLRuQczW54XCMdU0RbvOY4fjnZlNJLr8ldmc1alVO7tC12JOmmC8T8tJXS4UvfnCncFyq844UPw4kM58wVRLogdcry0zgsFaIulkTfrpkkriC7p+gl30ESlEDw63NRgAmYOFgmVDJjHg/yDlUdlpsGRV+f/83LE/zfkFfwM0bFcCJkSRRUmHdY4BAx2nFVpM44Ql1ETTZySNMzmv4Bqdp19KCrRNCYs3KOSOkpelkUpY1F+4BSJT2N1tk/3ay0fO97vHLrMC7pg9o+9pdM5a182BczR7Nd+V1WWT2kwuvWh3oJZ/zndqpgXI4VyO9VLsxx2bmrlrIzmb963tmfq1+fC7b2D5a1HbIMXdkM3YfMti7Wk5ouGkDNSa9DWlW1jy3d11yoSQBgNGgr/83LEyTCUFfA0wZjcgiZAYDSERAaNCEETIiA0yIgSNFQRMkQJMkQqNKikysKmVhU0mhZSRM0iatWPWj5SZhUKic1MMhYVCiEzCjDJzU//uYZHIU1LJ///+eEMQoRQhiaq2qkzVWqqTNq2q7NVaqW3l0v1+ls2qxVgZqArAqwCFUBLARoBCqAiYFEwCFUKSkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/83DEsCH0DcwISEd1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/zcsRVAAADSAAAAACqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/zcsRVAAADSAAAAACqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqg==","feather":["data:audio/mpeg;base64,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","data:audio/mpeg;base64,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","data:audio/mpeg;base64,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","data:audio/mpeg;base64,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","data:audio/mpeg;base64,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","data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//NwwAAAAAAAAAAAAEluZm8AAAAPAAAALQAAHEMACwsRERcXHBwiIiInJy0tMjI4OD09PUNDSEhOTlRUVFlZX19kZGpqb29vdXV6eoCAhYWFi4uRkZaWnJyhoaGnp6yssrK3t7e9vcLCyMjOztPT09nZ3t7k5Onp6e/v9PT6+v//AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQC/gAAAAAAABxDVQ2h4AAAAAAAAAAAAAAAAAD/82DEAByz1nFRQxgBkAID7XP0d3f9EdziACE4AAAAAm7uibu7nu7u5+jufp/+iJ///+hfXf3d3d3Pc9ETiO7/+ju7u7v//+6IiIieiIiIiE7u7u7uiIhf7u7u7u4AIROu5/u/xHc+InoiIVd3RERE//7+ju7u/oBgYf/+AAAAIXl6R6U7G0/TY20mtEENsEKLi56LvDfFeC1MD1n/82LEHCcjXrr9j0ABoEQ4IxBHDgbFGh3ZIpFnkiSQFREEIHTwjEVFF5cWQZBlkizjrH1dU6GQYbBIiVQ6bHXMLbxTpExCqOGxNXcV3bDNHZqiIpXVIbv5Teblo0//uIrr60RKquYumrq1t5bm25vP0e4TeI/vsbFT/abHxs8vYYO/WH9aKvSDpQA5XTpFqGIjmekok4JvSsZL5+5J//NixA8jY+qy0cwwAd3bXp7LG/aYpSmfUWnd33V+wQeVkEtHvPlBXN3YQ+GeGx33M9fI/c567fHvvviM3t31qQZpnH3Sb+IroN/sZm3423vM0n47emz5y91/da0v7/+Prf6W2eE8/102zb7Rt3tbHe6i93fhPfOqs/YrE2ps+b/UN5Ty8nw96pp+vUWMtlX/6SJKUc69Gh4XNVSBzf/zYsQRIykGxvzD0llItoBqON1I5sU7i/IOTgQsoCzciS5HAuB9mgUJMicqY6U+r1YqEQOzZfFJGbsj3o5rQbMals6tk9kUMoKPAp9CgKQMVcyRYNvp2/ymVd0/776p7l8oVf/6ZeTf/fn7Q2n18tNUCg2R389838K/b+/n/4sPjiZ4a2F+JibSipZFB+DBSRwUWasOYFJoohJE4Un/82DEFCI0BqYIMEdh0nPkspLJd0CjSjgqjiVJEpeVO0ZiFJ9IimGhNMdprDXO+qwUwEFARJKq6gTIGaxm9UY2MthyPPi/aXn+CY+5/qFVYq4pukXHKezUSq1VCiT+Nm+9XUqtehSzYwb2qq4ZoRyErX8lDKoMc9bqpEqkW5cp0S6WkhS2tAwmjOClckgVaAwotZJphKy8gomfSt3/82LEGh+jqqIASYaVNKBD8XTmK3EEg1yxCuyamhEbV509E9p3yNN4rdu9yMXrXbW0OCnV1YlnCF9YY/hOdnlYmXmhH0/p/SqF5ZG6TdKZnOzc1NZlL5k5GVJa6RQVP8cY8JRmU0cIHhxVsi9k6df7XZrMwtQguCMAslsagojNV2y6w2KiQscIXB8WBYYzdLDnEQWhFkni4vIoiG2h//NixCseIcamSEoG0eZUkWSj5kCBk6B3daxKm9KZx3Q8+w010adu38HuLfTf6iU33/tv3Q51v2k5zOiwE++p83qtW29qb+9/rr9S8yqf/y65xRbTfuztD0xhqoV1QaxGn0Z01NjxQIaS8x0ySNzORlQuRAwoKBQyuKyOewBADAACQFyfanV2jbogQNo9PRAhaJK7vUT82Ljm7BABNP/zYsRCIEGGutJ6RpWQgg0I06dFlumfnvnANbpU+4an35j7cca7f/u32+RH9v3P5nd0MegEQ6BFntuuXxpPb2Z+D8La7dIn/y699fuBEAFBhk2XJeY1sl0KJUUukibFLlVZrNazSJmpEQiFSyy77cJCQlFiMkZnJ9G8o46hpQKmJguycwUNVfkNJUFoUHpOY3uNgri7TT/+v6Yv/rf/82DEUR0o8rLIekwd5vnco/1SjSl/f3/1ibr+c93/Va2+18066/+7/4r2b/2za0+VWVNDhKVoAWEGcApC4nCm2hpcENRawxhxW02I0Zve3iVwbC4gs54Y297NmZLKeWMkz6v5Bc5E7ibp6MPsNfnl7R/MWLfjJeaCIb8zZx1l/3zz3w2flva1NKN59/7e6ShoR/mWF//vnAvp4r//82LEax1hQq7wekwBuiIyf64n9bK+jVVWSyRJEJiv1VrSu5u9nKJS7kqht4Ac5RBZqfzbmWj+W6dOZLbWQzMiHqDyan5cNzR6dd20d9F/2/pqfv3ZEGYq26SzPztTBm+5nkiHQ/MqdKnf9Dr5OSfl253cvjsVfkj2Zzq60q+2VcyIyJMhej7+l+29EB97NDBX6ZfOjK6VGGZDkbcr//NixIUfk1KuMMGGmW6RBBz+dwkraRmiO4ksG2L020jhJ7N6gjLa+YU2U6feOV4TpBc+z9bB6y6RWeTOzJW1z7XQ1cxZFo+TEogtFoKqRdoNXI3PuR5wk/h1ZnuOR953z1vCYZC6t+/6crGTmXPP3P+aV58/88uf/P/4XP80iaddzqvMITVTCla6pWnUmBc09jnyv9bSORGR1OVwbv/zYsSWIBv6yvx5hp2EommIc5MiOKzXfjaCi781LUmWZrM81VGMPGMp5qurkchFchwgdWVxYtXdW3dXLOjSLkojdrNW7THVavdtCHe8jbS3NKju7IZxIwHiTlNeRfqm9tiloTESliweQMRJwntjVdow1RaSkcFCOrPhkghEoBpmmEzCYQkiXDlApiRZkLNh6Iiia0Tn9tWGwkfP8pH/82DEpR5qlspSwkpcS0W7xX8/O1OiWQSqfeXK9C4L2WK00tKa//vMaNvR6/Jrv3HCNMCsYsJplxzk+Pqe7xr8f1xYb3luLG6h0suUPf34j2q2bkqpmTIqFgoqLldIiZDMHhcLNKYiclgiE7Ak2QlPECy0Xg9YmCaIrmWITaDPo8JeK5/ayQzsyulevAnahgk9nc7/rw/Y5VX6bu//82LEuh4JLsIIwYwBvyTl/jcd5sBllcy9Tw/0n/JevsvM19AxakOEYv9PdKXXyQON6JqRQHpZvlzm9FUMHIAEEgF45E/7/Ve401NbpuSCS24fjfKeJz8BAAIkwAGRTB0pEHaqzZbaK0rJLdb5ts3+1/b78iT0H6dTBT8hjp9AwEOqMs9NkE+CEIOL3uhFve3/Jbo3M82zPh+fU3zt//NixNEcQXK9aMGGGetDkJfMi4RZm9tzK9t9YsY8zaGXSaf8htVWpLmuWartcv1sE1izbrcxmiDgCAEWo6lupT7pbPzdJSVolB8VtP9KbsRlrvP1J1iIVAkyMoSVEkcJmW7j0ttImmyIYzbeS5PUsekp/dLT2D1o37aSXsaRuJXocMpt1LEOwyJCkRGtGSXwXh98vtNXuf56amWKYf/zYsTwInPWugDJht0eRaiGtbzEGKGATVRqiSuIITD/RWzjGpkTdKxllPkvnWTsKqNVDEsRnaLaA1LRqRTrkc+jQQG+yio5UbdVywtDDYORQJuJPoipFQFjDZgpFJISiFETEjl9emgyePS3KJclYMb3XFFwgStDDYOPouJCTBytKecym5ec1XOtFyVEUtQ3UJKwi3w69lvaqZbts7f/82DE9iej7qig0kb/BKWzTna+cx05RfZ/BTQSdVOz1s1cvFTDXCW71nzy4k5zW+U+y9fdn0U+sXmm9itrZQmp13lGWnu8W3l2j5mopOqp1QQyHxCrGqmrbbbZ0j0gJFBOVQE5pEwxV2vFhnSyCIoe8GLFsZUyNaqoxMhMRlHi+INTp1OCGN2kvxwTiTZEimSglGGLK4+RWbfflf7/82LE5iZr8qAA2kwBXvBGVszk+UFP6ly/ORb6VLllVpXh7kZvzrlGG/szhmRw+LlCKueQ3xqvxWF7Vsiqay0qEJAQdK2GgjYEAmPq1IAX6ryWWvar6IM1ZjTNgf55ECRGQjudEk2kJx9GIzqdTmkIKlKpqMWmVf9istJS6oih24+8EKQiQxxh6zwxEFA1KGxuGJXcz+ITyESXXJEi//NixNwfi56lYNJGHQ1Dg+g2OjnXJT2e5RSYJGUu50jEER6UzZjY7K9y20LpxVcP1SonkiWTRO3s3PTPRaRm1iEivkdi6zQdYwRLDk+ZBCgPJozD8OxHGvTRrGNSdgbyP/RyqrS2KezflGM3oMo9BiJx8VcJHkpOTSiDDyo9lPs0b5ON5D7Wx9bGfXdaF3hTsbuxNs/Y1OS4A9LpU//zYMTtJrv2nejaRrl0a2RhiWR00Rfwj/75iUrcroCEUnf1PSCK7DoQuVhAduIjvMHneLQSeb5vAWnDNJPgNjkNXFkpYEaJggMj5EVc2vwY0jYVAGWtOYPIwNpG0EzBWDsSJKg04imxWcgWvRAuLuEBihhbiiFnc0rnZ9QsXlMjWxSKPg0Gi5u+mrqZ5u4dKeZH9iwkpHSqHd0yhP/zYsThJWuGqCjZhv0SQjKF2I6HTJ05kZQ6pCyWEynQR7KxKxMoJ0lJyb/z7KRlHx+eUprIxRuF5GJIcTK3La4nsBeqJyoZXSAe2aFhavXa+MckEmbMPIWGIpJnGbFO9UdCZUulicB5KmbGWDr2ldYiEoMkm9raVmY4CxQo+zZprSre5cVKVIZ+PCl2LLWFM2wZLkYh20bND5cjtKn/82LE2yDT3rTgwYYdGFpMckJ1WGZk0pLx739WrFC2XSPmzrFcorFxQZZGcFiCurl0ibuqA0m6DpVrASCa3A/27Uqq3DR4/EVQIkKJIuWRsBsBCMMUjMCdDTmkJ1ByxWC8G9YkJFidXCA3Vn6yPHlzhORqOIZVmOoRDDnNFQ9c8IRO28hexb10r8Qjz+nrGhwkfnXstTs7Fmn71NLu//NixOcgnAqtaNGGWIcIosI1pZ01Snog3ttM8pZNoSZKSGOy8J7vwyYk5GyQskySqhCACG4UVk96XTlS3L5+XxQ2BZQAAlAsyaBAOE59VGWA2b0oSIGDpvJozrSri0FlGIJJroqenWkASUSUN/IzOVGomBvzucdn/OqdzNKXLsrGgQxZkvLk2r0i8oRZDmx0in/hXcvJ+xGm0KGh3f/zYMT0IduOpMDSRl2jkqzJq562NxLwltViLYncfJROUnVVzkNuCzZB+sZHFN1wpAvBI7X0M1Ku1ZZTlE2PvqSTp49kplmx0feZBUJR+XR1WsGK1zly56FDsuuypW40dM0XPAVJRJd1jGxx4tVkXUiCuQqXQrqbiSBbGgUqDQS+eJeaPKh10I06o+Ti6YkQ5iXxNFAxBMhZ+0jLu//zYsT7IytqpejCRn2beWOZGbW+wiCNiDiiBno7x4gJzyFkQkKrovtMnBSnqRy2mEZ4Y3d9iNpBCqpBCgnL+V4Kj87jL6aUSSarwNK5PT0solm4fsIVg/lnhhCuEihBpiOKglaN0VCWP0izFMva5+mxVaorzb3GTBl/cMI34k9FVUYrBdKJYlgATGySmqn0WdMiMjPYlhlSkHrNDM3/82LE/iaMDqCg0wZ9HdWgZLHUYlbIw8I0qudWu2cNNeL36BUipEbpLlmxp7oaMr5aEeevZFD5DU6EmwkhVaUEDSHRoIfp5TEMJ2tMxgLREZVNQrh01I6CCzyZESr6ymyRMq2SUkbjk6iUfkHuLTg5UdDKwh9g8BPatYoaNqNNwu4cL40IiPuThdHqqnQbVYK0FoKJrvqsUl1rRtqM//NixPMky9aYyMGG3VkcKI6Tlg1DFFKocf5wd8qTtrSxzMj8jbvJ2+WixGUzstYcLwWxFUpwILX45hWQAQrj5ziQ4sGa8VyisaN7y8aNqWBRnkZnOHAq5QHLUQCcuciWfmxZWf18aWqsf+N/x8/g2Nqk9fTMffZHe8y+Q+t32abT0cx4pNW1ssKU+/dZHYn/f/9U3N9ah755qe9N1P/zYMTvIxOimWDCRn3WK7GR/Vpo6xHCeTCTLZpDJCkJmhd8m63opxfI1KF+/htqY7E3i3VlIA58BXprzjZMTqHLXfY8VonQiixpXHGHYkUyyUKuVwUz7n7unceL1ynLq3wx3uT3TlEzMuTZkqdKOSiHw2bqp74jT2pvDVf4cVulPzEvdQ9Olc9vZ+LGnc7pSo3ULZvFxkvkbfema//zYsTxImPOlWB5hx3kTaOpNU183NQzkgfDtbKmEc3bW7+Y+rNLbOn7lp8pPJ7uzMyF/xr+Nf5dsyCErKoQgBKtyAEtTcpeDKNUstv9f3kcgabikNxhnzc2NNLaQwtpDI2QFmEV0QEOYoEXLXoy9aDXFN06F7q4YOxBk6mjEGns4EcfAJgMLYiDoO4wMyYfrI3FEeXPUzLCRLMCeBb/82LE9yWMBoigykwTVS2xR1w4wfcQ29K6kaOwRtSYsUFTsOkbpdT/0dKGnsCcpuDfphLKGyU18by01QG0jmzya01Ko9ybK5iXkDzbSEoY/hXIjJ5qRwswDLzqlmNEkrWqBoAFagCwZksWQlFQ0gJdgoKBRiMnDcVxPbKLZM88O0Pyx9ufykSDpq3Md9ThPFfH3eY/FPtAZLWo2vPH//NixPAs0/aSUMsHRf7034EjK0+h+EDxcarm7Te72edfmup/be3fzk712c+W+9sFH/4uG79Io9GEik/5Gb397mctuX/5FYogB2tmypcuTeFNyW9a08DSoelUkpOUsVmcc6921jLqsipFiGtNSDRB5PmJk4IXPxtSMxCbxkKOdvlr80UVjdBNNudpW1GVmXaEfi1tubPXdUhGpyOrmf/zYMTMHPkGmjDCTBVAW470eW0OT98ycehI0k2JRZkCQs74MPcu4ljEZNRZOYT0JzGimRkiEa6dMt+cEuYxp4KJQ7Fu+0ssKQcnJe21UaJ7VAFnbbSKxZehAIiRRGMkgASNFQSSkdQfoX1KIVsCGLwcDIVLrfNVzOzOf+qyka9LOpD6SkZQ5GMjVaayqTN9v5syrY/ULXy4eR1Ktf/zYsTnJePukWjJhxkmcbksXjGZYlB/0ENFhZmS9cpdOi6AwrmrcVgqHW2C/y3G0PKsOX+8OVUgCA+uIZt2uVKpqCgyBJhg6j0iCUCrPiz0a5BpYpvNmzVajBYG6dea7Og3potX9MZ319mGdsxmhyo3PbWXeO8s9fMaIlzqlsqG5Kyvt9nenl/O9vu1h1fSS2fZ7HdqJJ95fy1gWI//82LE3x4SupooeYYd85zjsN74i9qip14tto1vvzSm3PHZDaNZ22MvtJj/cjk5vMfLbsWJPQhLyukgCUiKWNa7S3efQz1rGGdSyWSykleNE8q/RC6hG5tJ8bTRdD1SAjJCBWIBUJMywRzqa2+MYptLrpWvF6STFISJKTafnik208peOpfM3WpeLSQWFA2SF4gKhBlUejKEPNdic0Ow//NgxPYkc959YMJMEZDyZhubsjkFx6fmaA0gNIG3zQmWHOSonJDUMZyg4VrAtzKukMIREbpnNaHLMbO3RCt8xTdniJVAWq2ZoEmMzIhQJCELjwIAQGALHyYsMAgkoKLDDEEbQoJGAuBZpAeQHmLgkgCb0k0QzVmzfSg1WKUzNkI1IiIjudKSknn0ZEd+E6G0XFzNYObMZeeH0Vbt//NixPMms659gMJG3ZFPzZG0I3pWqJhV3LRlVVtbsIvyo3z2Ihjpy8YvyGLGx4/kbZGRZk1KnkSAsdExCKvxKnwCDXOgCBCiQQyTRxNTGhkw8ugRts0kmnt0ogiKDUmlYRg+U7Q6jti12FatAY24YnS7eieRHUBhS1dbBWg9WSzShS9e6K0VB41VLFUKQZ1gfhCuZo1ZQaaMHLsZav/zYsToIpvWeKB6Rl1QSyrnUDEZMv+1qNYZbGRI97lm7eaWz7DGzL41VK16twrquffebhyvMSEqPdUJCByVrUcMKSgYpUhJSFlCuGjjpKRxUGoi2LhPn1baLnMzdu7O1klVcvnZKfJWtbFzj6z2TL2EpN+2/1nLw53s/wvHQNgpJFFrvTthfdWX9ed8R/WFO2t63aflFpeq1Ftl+kn/82LE7SJLknVIMwZdG4SOcunIlB5N2d+XOUfqN3m7nfKeTf99c6pK3aeDkitxLLmZpLxBlA/OqBKJhuHowSr+ayBG0xE4VA2oZE4JDRIHk1jZVUwKSZwhsUTNERxu0fdrmEmmSJGVEgsYRQSecp+U+4+pPOMa5A3Vmz7CSi4rbnJMJ+amFnJa8q7/akirMndQxMvgypiTPp4VVW+T//NgxPMlG7ZdSDJMaaqrQuPDBmhds10jfiTm2es0UxKqpVSUm6vGUsmM5YxnS7apfxQbNc+N5RjqAQSiGigqGBVn/6aIobFZONFz4Mh4eF1WuKZEUIpGibJqkoibyIeI1jsVtstDtB1qEc8u5Osr4FDcQw7wkEO+Rg2vEIO9oo0X7MoTaWVjImeJYp04TVHqpVPZrx+FhV6TA/bB//NixO0j8+5UAEmHNcE+77gp0K5306Geec4qdNYqQotr9yFqv/+sXqV92vu553+vRmRabXWutYPnR5EV4eSIPQJD6QhwJATHZweX1cdMj4TSyqkqj0IRcTDvT6EHYIx7RLiIU1g5IJBTro3LyedD0rooEp64jrAuqhuN1SvrYVB9Lx0etul+m0g8+uiZTEtpkpIfEU2WWaULxHgJyf/zYsTtH/pmUWpJhyW5qQyqBs6ZnajZpuXG85c7uJ98Ngyc/z/XNu2JAoxCv1Fqj4mOqxm35WVjHayGp8zo7GOVjO0xjh1jPXmdRFWGnydPNGQlGK3hSBESR/ElaTYj2AydYSGTiDdKx5JRPGT5jEclrgqUoo5KqskL4NPq6lHfpZvNSgGHPwCRRonPIqO1pvQX+G8FL9WEkTCJS0v/82LE/SrUFjBUYYvINf3WsqsoCxZSssrZS/yoYqGqVk0MKMBP/ro/+VOmgMTQygLtqv9KDuXous1+tiLOFU9MQElh0pDsuXLmz1klCMuS0wNeX9TpNmp2hItay1muyikRGkp0VFm4XZCyitlFUlRSw9cApgmtYHQZtEVcHgawhh+rmbBGSp6sQjAGprJoSatImvLprsxxrGvHVbZ6//NgxOEd6yocAGGFNFJoTUhRORLSzWM3q1Kqq8qMcOMrR5nZqs/nyrGtLUmqGal0m2pWksZ3EmVLVqJmOK15bZyqf//+pNOPQHAoEmRNi0a+faNhaJ0s75T5T5VWokbC5bKLUSNQCgUSQWjT5Uuz5r5Rr5Xk61EilkQYWgOInGLmpqWLeNzvlGmmCxLUmrrDWOTRljkyyOTLHEtD//NixPgnU9X4AmJHHS+w1pMqGpM1Q1n+TLDVrS//9qTUmtKZSk2d/JgswTKDViVbhMRb7/7dTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zYsTqIKuFwAAxhv1VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU="],"cluck":["data:audio/mpeg;base64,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zWn6pZRj+W4ei0ts1KG1EZyJMOZMPk0FwGggIQfTbK20LV9d2pNSHJq9lHTUmrXlNcr02O96vb/j1JtSlpumWzPX6tablNUDxy2f/Ur19tPsoDC5SLer0///d7PQCSBolTtJWLOtJTFVKglQee6legCmRaBAVaVA//NixJofut6AtsILVosgJIgTAGE0fUpABECI6rVgNi1Zcck2BoQi1sATCKsEp85MSSCINSUJR88wMvH5xJ8/9VrsSeZmrI4ajziU5VJNEoiBqdhrzudBX+tywVW/Kgsp+V8FXf8r//2fEpmpF9USUsjnVjG2L6QSa7eR9ajK1TLt/En1mR2dJKhhD3JQZaASwEgGB06gXSVLFQ8Ro//zYsSrHsl+UA7DDLR0s2KIhGjiNiaOQoKFBOhxQwMGjx0Mv/9QwUKEdDI1ZrH+WT/2sl+WUFHL////+y/1gYOWWWA6GaxVv//t4qKN1Cv/1inFlUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/82DEvx1SjdAAekcIVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/82LEbwAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NixG8AAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zYsRvAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/82DEcAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/82LEbwAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NixG8AAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zYsRvAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU=","data:audio/mpeg;base64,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u03sXFSBFrT+nmJlYChCiyNaloSfkSTpf1GbJnVtxJPdo+TdjTI3//NixK4dQopQAMPE0D7fqN13u+VlNRFZWkOM5Talqht+gWugp9qCd2QOxHK4mDI//1b44VddWMKX6//+3b/4VP4OTEFNRTMuMTAwqqqqqhuIRhyJwBhNAyPSCJJScVLWDJsxcPmm4vq09q0GJ+GoYVcwEmZtjUjvtqSwV8WNsZVapqWqlDUSAk1IBECgozH/xr0T98tY1VDGOUyuX//zYsTJG3NSRBDDBNRH5vsUvyoyP+t///9QFjf3XyifoolM1v//6PtM+gq2pC4xysRurlp0VSkUjtY/E8tahhpPurjkrEEglRfF9jEchSQR4MzxXFH3z9Z6hgYNHI1DBQwIOh9hyZSw1DBrLKhrf7HJo+biREGEiRBOPRooDAzLz6aKEgZh6C82ap27SxZRT/7JIFFChZicXm5//2f/82LE3huz5jQWYMT8///+zUuzt+7O8XmzTs15s0aUW8b8oicJEiCaGupq0sE0DlgmmIt//TVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NgxP8l23WUCGDNTVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NixG8AAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zYsRvAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/82LEbwAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NgxHAAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NixG8AAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==","data:audio/mpeg;base64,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qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/82LEbwAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqpMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//NgxHAAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//NixG8AAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqg=="],"cidle":["data:audio/mpeg;base64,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qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//NixG8AAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/zYMRwAAADSAAAAACqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/zYsRvAAADSAAAAACqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqpMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/82LEbwAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq","data:audio/mpeg;base64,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","data:audio/mpeg;base64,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","data:audio/mpeg;base64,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","data:audio/mpeg;base64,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","data:audio/mpeg;base64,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"],"flap":["data:audio/mpeg;base64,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VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NixG8AAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zYMRwAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zYsRvAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/82LEbwAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NixG8AAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zYMRwAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==","data:audio/mpeg;base64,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VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/82DEcAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/82LEbwAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NixG8AAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zYMRwAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zYsRvAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/82LEbwAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NixG8AAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zYMRwAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zYsRvAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU=","data:audio/mpeg;base64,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qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//NixG8AAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/zYMRwAAADSAAAAACqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/zYsRvAAADSAAAAACqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqo=","data:audio/mpeg;base64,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82LE9CVkFhgAQNN8s7O7Szs7XuVJxpRZkXC0TjSixIoDKPMPgeSqqqK0iVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NgxOses8k4DClNPVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NixG8AAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zYsRvAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/82LEbwAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NgxHAAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NixG8AAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ=="]};
    const snd = { on: ls.get('ae-sound') !== 'off', amb: null, gest: false, last: 0, vol: (v => isNaN(v) ? 0.25 : Math.max(0, Math.min(1, v)))(parseFloat(ls.get('ae-vol'))) };
    const sfx = (name, vol = 0.4) => {
      if (!snd.on || !snd.gest || !snd.vol) return;
      if (name === 'type') { const t = performance.now(); if (t - snd.last < 45) return; snd.last = t; }
      const list = SFX[name]; const src = Array.isArray(list) ? list[Math.floor(Math.random() * list.length)] : list;
      try { const a = new Audio(src); a.volume = Math.min(1, vol * Math.pow(snd.vol, 0.6)); a.play().catch(() => {}); } catch (e) {}
    };
    const ambSrc = () => CPACK ? load('page-lore.json').then(d => d && d.aeAmb) : Promise.resolve('snd/ae-amb.mp3');
    const ambSync = () => {
      const want = snd.on && snd.gest && snd.vol > 0 && document.body.classList.contains('ae-theme');
      if (want && !snd.amb) {
        snd.amb = 'loading';
        ambSrc().then(src => {
          if (!src || snd.amb !== 'loading') { if (snd.amb === 'loading') snd.amb = null; return; }
          const a = new Audio(src); a.loop = true; a.volume = 0; snd.amb = a;
          a.play().then(() => { let v = 0; const f = setInterval(() => { const top = 0.07 * Math.pow(snd.vol, 0.6); v = Math.min(top, v + 0.007); a.volume = v; if (v >= top) clearInterval(f); }, 150); }).catch(() => { snd.amb = null; });
        }).catch(() => { snd.amb = null; });
      } else if (!want && snd.amb) { if (snd.amb !== 'loading') { snd.amb.pause(); } snd.amb = null; }
    };
    const gesture = () => { if (snd.gest) return; snd.gest = true; ambSync(); };
    ['pointerdown', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, gesture, { once: false, passive: true }));
    // mute button and volume slider beside the AE interface button in the top bar
    const vbox = document.createElement('div'); vbox.className = 'ae-vol';
    vbox.innerHTML = '<button type="button" class="ae-mute" aria-label="Mute sounds"></button><div class="ae-vol-pop"><input type="range" min="0" max="100" step="5" aria-label="Sound volume"><span class="ae-vol-n"></span></div>';
    const mbtn = vbox.querySelector('.ae-mute'), vr = vbox.querySelector('input'), vn = vbox.querySelector('.ae-vol-n');
    const ICO_ON = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
    const ICO_OFF = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
    const sLabel = () => { const on = snd.on && snd.vol > 0; mbtn.innerHTML = on ? ICO_ON : ICO_OFF; mbtn.classList.toggle('off', !on); mbtn.title = on ? 'Mute sounds' : 'Sound is off. Click to turn it on'; mbtn.setAttribute('aria-pressed', on ? 'false' : 'true'); vr.value = Math.round(snd.vol * 100); vn.textContent = snd.on ? Math.round(snd.vol * 100) : 'OFF'; vbox.classList.toggle('muted', !snd.on); vr.style.setProperty('--p', (snd.on ? snd.vol * 100 : 0) + '%'); };
    const ambVol = () => { if (snd.amb && snd.amb !== 'loading') snd.amb.volume = Math.min(1, 0.07 * Math.pow(snd.vol, 0.6)); };
    mbtn.addEventListener('click', () => { snd.gest = true; if (snd.on && snd.vol === 0) { snd.vol = 0.25; ls.set('ae-vol', '0.25'); } else { snd.on = !snd.on; ls.set('ae-sound', snd.on ? 'on' : 'off'); } sLabel(); ambSync(); if (snd.on) sfx('tap', 0.9); });
    vr.addEventListener('input', () => { snd.gest = true; snd.vol = vr.value / 100; if (!snd.on && snd.vol > 0) { snd.on = true; ls.set('ae-sound', 'on'); } ls.set('ae-vol', String(snd.vol)); sLabel(); ambVol(); ambSync(); });
    vr.addEventListener('change', () => sfx('tap', 0.9));
    sLabel(); if (tbtn) tbtn.after(vbox); else document.body.appendChild(vbox);
    // site sounds only in the AE theme: typing in the search box, clicks in the side menu
    const inAE = () => document.body.classList.contains('ae-theme');
    const qbox = document.getElementById('q');
    if (qbox) qbox.addEventListener('keydown', e => { if (!e.repeat && inAE() && (e.key.length === 1 || e.key === 'Backspace')) sfx('type', 0.22); });
    const side = document.getElementById('side');
    // one listener in the capture phase, so it sees the state before the click handlers change it
    document.addEventListener('click', e => {
      const t = e.target;
      if (t.closest('#aeToggle')) { snd.gest = true; sfx(inAE() ? 'press' : 'off', 0.35); return; }
      if (!inAE()) return;
      if (t.closest('.ae-vol')) return;
      if (t.closest('.lbox')) { sfx('cancel', 0.3); return; }
      if (t.closest('a[data-lbox], [data-copen]')) { sfx('open', 0.32); return; }
      if (t.closest('.uv-tgl')) { sfx(document.body.classList.contains('uv-hide') ? 'off' : 'press', 0.3); return; }
      if (t.closest('#backBtn, .gb-btn')) { sfx('hit', 0.22); return; }
      if (t.closest('.seg button, .dtabs button, [data-tab], [data-e], [data-m], [data-w], [data-l]')) { sfx('click', 0.4); return; }
      const dr = t.closest('[data-docread]');
      if (dr) { const c = dr.closest('.docread'), v = c && c.nextElementSibling; sfx(v && v.classList.contains('docview') && !v.hidden ? 'cancel' : 'press', 0.3); return; }
      if (t.closest('.dv-x, .dv-end')) { sfx('cancel', 0.25); return; }
      if (t.closest('.fc [data-flip]')) { sfx('flip', 0.4); return; }
      if (t.closest('.fc [data-go]')) { sfx('dino', 0.35); return; }
      const sm = t.closest('summary');
      if (sm && sm.parentElement && sm.parentElement.tagName === 'DETAILS') { if (sm.parentElement.open) sfx('cancel', 0.2); else sfx('slide', 0.28); return; }
      if (t.closest('.docref, .find')) { sfx('press', 0.3); return; }
      if (t.closest('[data-dvsec], .gl, .glpop a, .glpop button')) { sfx('tap', 0.9); return; }
      if (side && side.contains(t)) { if (t.closest('a[href]')) sfx('hit', 0.25); else if (t.closest('button')) sfx('click', 0.35); return; }
      if (t.closest('.uv-x')) { sfx('cancel', 0.22); return; }
      // anything else clickable on the page still gets a quiet sound
      if (t.closest('a[href]')) sfx('hit', 0.25); else if (t.closest('button, [role="button"]')) sfx('click', 0.35);
    }, true);
    // Escape closes things too, so it plays the same close sounds
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !inAE()) return;
      if (document.querySelector('.lbox')) sfx('cancel', 0.3);
      else if (document.querySelector('.glpop')) sfx('tap', 0.8);
      else if (document.querySelector('#uvDrawer.open')) sfx('cancel', 0.22);
    }, true);
    document.addEventListener('contextmenu', e => { if (inAE() && e.target.closest('.fc')) sfx('flip', 0.4); }, true);
    let hovT = 0, hovEl = null;
    document.addEventListener('pointerover', e => {
      if (e.pointerType !== 'mouse' || !inAE()) return;
      const b = e.target.closest('[data-docread]'), l = side && e.target.closest('#side a, #side summary');
      const el = b || l; if (!el || el === hovEl) return; hovEl = el;
      const n = performance.now(); if (n - hovT < (b ? 250 : 60)) return; hovT = n;
      if (b) sfx('hover', 0.2); else sfx('tap', 0.35);
    });
    document.addEventListener('pointerout', e => { if (hovEl && !hovEl.contains(e.relatedTarget)) hovEl = null; });
    window.__aeSnd = { sfx, ambSync };
    const setTheme = on => { if (on) globe(); document.body.classList.toggle('ae-theme', on); const de = document.documentElement; de.classList.toggle('ae-theme', on); if (tbtn) tbtn.setAttribute('aria-pressed', on ? 'true' : 'false'); ls.set('ae-theme', on ? '1' : '0'); setTimeout(ambSync, 0); };
    if (ls.get(AEK) === '1' && tbtn) { tbtn.hidden = false; if (ls.get('ae-theme') === '1') setTheme(true); }
    if (tbtn) tbtn.addEventListener('click', () => setTheme(!document.body.classList.contains('ae-theme')));
    const GUESS = 'eips|eip\nguts\napollo|ae|ap0ll0\ntartarus\nreplicate|replication\nevrima\ndondi|d0ndi\namarok\nvega\nsalt\nshirley\ndean\n683920\nhelp\nolympus|0lympus\nzanorak\npassword\nduke\natlas\npleashedawndiaddtawbosauwustothagamedawndi\nthe end is never\nmpak\nhope\n69420\nintruder\nphoenix|pheonix\nbaron|beron\nhelp_\nreplicator\n1234567\n*******\nmatriarch\nafterthought\nballs\nspongebob\nagustus\nboog\npeeps\ngateway\nollopa\nwelcome to the island\njc346\nanorak\naugustus'.split('\n').map(l => l.split('|'));
    const GMSG = {"apollo": "You already said that word once to get here.", "olympus": "OLYMPUS is where the best specimens are entombed. Not a password.", "tartarus": "Staff who open restricted files end up there. Careful.", "dondi": "The director is unavailable. He is busy writing lore pages.", "amarok": "Developer aliases are not accepted on this terminal.", "anorak": "Developer aliases are not accepted on this terminal.", "zanorak": "Developer aliases are not accepted on this terminal.", "jc346": "JC346_Admin is already logged in on another AE machine.", "683920": "That is the Link System number, not the password. Good eye though.", "the end is never": "...is never. The end is never. The end is never...", "intruder": "TREX.10-S.001 is not authorised. Its calls still scramble our cameras.", "salt": "STEG.12-S.012 is out patrolling the salt licks.", "atlas": "032 [ATLAS] rests in the south swamp. DUKE keeps watch.", "duke": "002 [DUKE] was last seen near SALT.", "baron": "TYR.12 family file is sealed.", "boog": "004 [BOOG] is still practising. Come back later.", "peeps": "001 [PEEPS] is still practising. Come back later.", "shirley": "TYR.12-S.003 does not do passwords. She does teeth.", "dean": "Smarter than the average Rex, still not the password.", "vega": "Dr. Vega's files were moved to another archive.", "guts": "GUTS access is for maintenance staff only.", "welcome to the island": "So close. Fewer words.", "password": "Really?", "1234567": "AE security has logged this attempt.", "*******": "Typing the stars does not count.", "pleashedawndiaddtawbosauwustothagamedawndi": "Request forwarded to the director. Status: pending.", "matriarch": "Profile incomplete. The Matriarch cannot be redistributed yet.", "replicator": "The Replicator is watching. It did not like that.", "replicate": "Replication requires a complete profile.", "spongebob": "AE security has logged this attempt.", "balls": "AE security has logged this attempt.", "69420": "AE security has logged this attempt.", "eip": "Embryo Intelligence Profile detected. Still not the password.", "eips": "Embryo Intelligence Profile detected. Still not the password.", "augustus": "HRS.12-S.174 was entombed. Access to his file needs Level 3.", "agustus": "Did you mean AUGUSTUS? He was entombed anyway.", "mpak": "M-PAK replication tests are still running.", "phoenix": "That company is not in this database.", "hope": "Hope was a trailer. This is a terminal.", "evrima": "Evrima is the game. AE does not know what a game is.", "gateway": "You are standing in it.", "ollopa": "apollo backwards. Clever, still wrong.", "afterthought": "Unknown organisation.", "help": "Nobody is coming.", "help_": "Nobody is coming."};
    const guessOf = v => { const i = GUESS.findIndex(g => g.includes(v)); return i < 0 ? null : { i: i }; };
    const foundSet = () => { try { return new Set(JSON.parse(ls.get('ae-guesses') || '[]')); } catch (e) { return new Set(); } };
    const guessCount = () => foundSet().size + '/' + GUESS.length;
    const guessMsg = (v, g) => {
      const f = foundSet(); const fresh = !f.has(g.i); f.add(g.i); ls.set('ae-guesses', JSON.stringify([...f]));
      const m = GMSG[v] || GMSG[GUESS[g.i][0]] || 'ACCESS DENIED.';
      setTimeout(refreshSheet, 0);
      return m + '\n  [ community guess ' + (fresh ? 'found' : 'already found') + ' · ' + f.size + '/' + GUESS.length + ' ]' + (f.size === GUESS.length ? '\n  ALL COMMUNITY GUESSES FOUND. You are as stubborn as the Discord was.' : '');
    };
    function sheetHtml() {
      const f = foundSet(), ok = ls.get(AEK) === '1';
      const cap = s => s.replace(/(^|\s)\S/g, m => m.toUpperCase());
      const items = GUESS.map((g, i) => ({ t: g.map(cap).join(' / '), done: f.has(i), r: GMSG[g[0]] || GMSG[g.find(v => GMSG[v])] || 'ACCESS DENIED.' }));
      items.splice(30, 0, { t: cap(dec(P)), done: ok, r: 'ACCESS GRANTED. This was the one.', win: true });
      const todo = items.filter(x => !x.done), done = items.filter(x => x.done);
      return `<h1>Password attempts</h1>
        <p class="sub">Make sure to test with and without caps<br>Like this: LORE … lore … Lore</p>
        <p><b>Note:</b></p><ul><li>May be different for each person</li><li>Was shown to be 4 digits (potentially 5) (Wrong, this was only for his showcase)</li></ul>
        <p><b>How to access Password Screen:</b></p><ul><li>type apollo when loading into a server while the globe is spinning</li><li>on this site it works the same: press JOIN AE SERVER on the lore page, connect, and type it while the globe is spinning</li></ul>
        <p><b>Not Done:</b> <span class="cnt">${todo.length}</span></p><ul class="todo">${todo.map(x => `<li>${esc(x.t)}</li>`).join('') || '<li><i>Nothing left. You tried them all.</i></li>'}</ul>
        <p><b>Done:</b> <span class="cnt">${done.length}/${items.length}</span></p><ul class="done">${done.map(x => `<li class="${x.win ? 'win' : ''}">${esc(x.t)} <small>${esc(x.r)}</small></li>`).join('') || '<li><i>Nothing yet.</i></li>'}</ul>
        <p class="line">—-------------------------------</p>`;
    }
    function refreshSheet() { const d = document.querySelector('.aesheet .aesheet-doc'); if (d) d.innerHTML = sheetHtml(); }
    window.__aeRefreshSheet = refreshSheet; window.__aeSheet = () => sheet();
    function sheet() {
      if (document.querySelector('.aesheet')) { refreshSheet(); return; }
      const o = document.createElement('div'); o.className = 'aesheet';
      o.innerHTML = `<div class="aesheet-bar"><span class="aesheet-ico"></span><b>Password attempts</b><i>drag to move</i><button class="aesheet-x" aria-label="Close">×</button></div><div class="aesheet-doc">${sheetHtml()}</div>`;
      document.body.appendChild(o); document.body.classList.add('sheet-open');
      const bar = o.querySelector('.aesheet-bar');
      let sx, sy, ox, oy, drag = false;
      bar.addEventListener('pointerdown', e => { if (e.target.closest('.aesheet-x')) return; drag = true; const r = o.getBoundingClientRect(); sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top; bar.setPointerCapture(e.pointerId); });
      bar.addEventListener('pointermove', e => { if (!drag) return; const x = Math.min(Math.max(0, ox + e.clientX - sx), innerWidth - 120), y = Math.min(Math.max(0, oy + e.clientY - sy), innerHeight - 40); o.style.left = x + 'px'; o.style.top = y + 'px'; o.style.right = 'auto'; });
      bar.addEventListener('pointerup', () => { drag = false; });
      const close = () => { o.remove(); document.body.classList.remove('sheet-open'); document.removeEventListener('keydown', k, true); };
      const k = e => { if (e.key === 'Escape' && document.querySelector('.aesheet')) { e.stopPropagation(); close(); } };
      o.querySelector('.aesheet-x').addEventListener('click', close);
      document.addEventListener('keydown', k, true);
    }
    // ---- Apollo Arcade: Chicken Hunt (feather_frenzy.exe), rebuilt after the in-game terminal ----
    function arcade(onExit) {
      const W = 960, H = 540, GROUND = 470;
      const CFG = { title: 'CHICKEN HUNT', hint: 'PRESS 1/2/3 OR CLICK A CHICKEN | FIND THE REAL CLUCK | WRONG PICK ENDS RUN', key: 'arc-chicken',
            board: [['CLUCK NORRIS', 1400], ['POULTRYGEIST', 1200], ['EGGSECUTIVE ORDER', 1050], ['HEN SOLO', 930], ['FOWL PLAY', 880]] };
      const box = document.createElement('div'); box.className = 'aegame';
      box.innerHTML = '<canvas width="1920" height="1080"></canvas><form class="ag-name" hidden><label>NEW HIGH SCORE! ENTER YOUR NAME:</label><input maxlength="14" autocomplete="off" spellcheck="false" aria-label="Your name"><button type="submit">SAVE</button></form>';
      document.body.appendChild(box);
      const cv = box.querySelector('canvas'), cx = cv.getContext('2d'); cx.setTransform(2, 0, 0, 2, 0, 0); cx.imageSmoothingQuality = 'high';
      const best = () => +(ls.get(CFG.key) || 0);
      // our own leaderboard: the developers' names from the game plus the names saved on this device
      // a browser is one player: keep only that player's best run, under the newest name (no duplicate names)
      const board = () => { let b; try { b = JSON.parse(ls.get(CFG.key + '-board') || '[]'); } catch (e) { b = []; } if (!b.length) return []; const top = b.reduce((m, r) => (r[1] > m[1] ? r : m), b[0]); return [[ls.get('arc-name') || top[0], top[1], top[2]]]; };
      const saveBoard = b => ls.set(CFG.key + '-board', JSON.stringify(b.slice(0, 20)));
      let lastEntry = null;
      let screen = 'menu', menuSel = 0, final = 0, raf = 0, last = 0, keys = {};
      const FONT = s => `${s}px "Courier New", Consolas, monospace`;
      // ---- sound: a little synth for clucks, jumps and chomps (follows the site volume) ----
      let ac = null;
      const tone = (f0, f1, dur, type = 'square', vol = 0.12) => {
        if (!snd.on || !snd.vol) return;
        try {
          ac = ac || new (window.AudioContext || window.webkitAudioContext)();
          const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
          o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
          g.gain.setValueAtTime(vol * Math.pow(snd.vol, 0.6), t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
        } catch (e) {}
      };
      let featherT = 0; const rustle = (v = 0.35) => { const n = performance.now(); if (n - featherT < 220) return; featherT = n; sfx('feather', v); };
      // real chicken sounds from the game files (Characters/Animalia/Chicken/Sounds)
      const cluck = () => sfx('cluck', 0.6);
      let flapT = 0; const flap = (v = 0.35) => { const n = performance.now(); if (n - flapT < 260) return; flapT = n; sfx('flap', v); };
      let idleT = 0;
      // ---- background, drawn once: yellow sky, blue hills, orange water, dark grass ----
      const bg = document.createElement('canvas'); bg.width = W * 2; bg.height = H * 2;
      (() => {
        const b = bg.getContext('2d'); b.setTransform(2, 0, 0, 2, 0, 0);
        const sky = b.createLinearGradient(0, 0, 0, 300); sky.addColorStop(0, '#f2b51e'); sky.addColorStop(1, '#f6c22a'); b.fillStyle = sky; b.fillRect(0, 0, W, H);
        for (let i = 0; i < 60; i++) { b.fillStyle = `rgba(214,150,20,${0.05 + Math.random() * 0.06})`; b.beginPath(); b.ellipse(Math.random() * W, Math.random() * 220, 40 + Math.random() * 90, 14 + Math.random() * 20, 0, 0, Math.PI * 2); b.fill(); }
        const hills = (base, amp, col, seed) => { b.fillStyle = col; b.beginPath(); b.moveTo(0, H); for (let x = 0; x <= W; x += 6) { const y = base - amp * (0.5 + 0.3 * Math.sin(x / 90 + seed) + 0.2 * Math.sin(x / 37 + seed * 3)) - Math.random() * 3; b.lineTo(x, y); } b.lineTo(W, H); b.fill(); };
        hills(230, 60, '#3b78a8', 1); hills(300, 70, '#2f6b98', 4); hills(350, 60, '#2a5f88', 7);
        for (let i = 0; i < 14; i++) { const x = Math.random() * W, y = 330 + Math.random() * 30, r = 18 + Math.random() * 26; b.fillStyle = '#255577'; b.beginPath(); b.arc(x, y, r, 0, Math.PI * 2); b.fill(); b.fillRect(x - 2, y, 4, r); }
        b.fillStyle = '#2f6b98'; b.fillRect(0, 380, W, 90);
        for (let i = 0; i < 260; i++) { b.fillStyle = Math.random() < 0.6 ? 'rgba(245,110,40,.75)' : 'rgba(250,150,60,.6)'; b.fillRect(Math.random() * W, 385 + Math.pow(Math.random(), 0.6) * 85, 8 + Math.random() * 40, 2 + Math.random() * 3); }
        b.fillStyle = '#1b2a33'; b.fillRect(0, GROUND - 6, W, H);
        for (let x = 0; x < W; x += 3) { b.fillStyle = '#16232b'; b.fillRect(x, GROUND - 6 - Math.random() * 14, 2, 14); }
      })();
      // ---- menu and high scores (black screens like in the game) ----
      const drawMenu = () => {
        cx.fillStyle = '#000'; cx.fillRect(0, 0, W, H); cx.textBaseline = 'top';
        cx.fillStyle = '#fff'; cx.font = FONT(26); cx.fillText(CFG.title, 120, 120);
        ['PLAY', 'HIGH SCORES', 'QUIT'].forEach((t, i) => { if (i === menuSel) { cx.fillStyle = '#5c8f6c'; cx.fillRect(126, 166 + i * 34, 520, 28); } cx.fillStyle = '#fff'; cx.font = FONT(19); cx.fillText(t, 140, 170 + i * 34); });
        cx.font = FONT(12); cx.fillStyle = '#ddd'; cx.fillText(CFG.hint, 130, 430);
      };
      const drawScores = () => {
        cx.fillStyle = '#000'; cx.fillRect(0, 0, W, H); cx.textBaseline = 'top'; cx.fillStyle = '#fff';
        cx.font = FONT(26); cx.fillText('HIGH SCORES', 130, 110);
        cx.font = FONT(18); cx.fillText('FINAL SCORE: ' + final, 136, 156); cx.fillText('PERSONAL BEST: ' + best(), 136, 184);
        const mine = board(); const rows = CFG.board.map(r => [r[0], r[1], 0]).concat(mine.length ? mine.map(r => [r[0], r[1], 1, r[2]]) : [['YOU', best(), 1]]).sort((a, b) => b[1] - a[1]).slice(0, 10);
        cx.font = FONT(14); rows.forEach((r, i) => { cx.fillStyle = lastEntry && r[3] === lastEntry ? '#8fe08f' : r[2] ? '#e8f0ff' : '#fff'; cx.fillText((i + 1) + '. ' + r[0], 140, 228 + i * 22); cx.fillText(String(r[1]), 400, 228 + i * 22); }); cx.fillStyle = '#fff';
        cx.font = FONT(12); cx.fillText('PRESS ENTER OR ESCAPE TO RETURN TO THE MAIN MENU.', 136, 440);
      };
      const nameForm = box.querySelector('.ag-name'), nameIn = nameForm.querySelector('input');
      const endRun = score => {
        final = score; if (score > best()) ls.set(CFG.key, String(score)); tone(300, 90, 0.4, 'sawtooth', 0.08);
        const b = board(); const qualifies = score > 0 && (b.length < 10 || score > Math.min(...b.map(r => r[1])));
        if (qualifies) { screen = 'name'; nameForm.hidden = false; nameIn.value = ls.get('arc-name') || ''; setTimeout(() => { nameIn.focus(); nameIn.select(); }, 30); }
        else screen = 'scores';
      };
      nameForm.addEventListener('submit', e => {
        e.preventDefault(); const n = (nameIn.value.trim() || 'YOU').toUpperCase().replace(/[^A-Z0-9 ._-]/g, '').slice(0, 14) || 'YOU';
        ls.set('arc-name', n); lastEntry = Date.now(); const b = board(); if (!b.length || final > b[0][1]) saveBoard([[n, final, lastEntry]]); else saveBoard([[n, b[0][1], b[0][2]]]);
        nameForm.hidden = true; screen = 'scores'; sfx('press', 0.3);
      });
      nameIn.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { nameForm.hidden = true; screen = 'scores'; } });
      // ---- Chicken Hunt ----
      let ch = null;
      const chickNew = (round, score) => {
        const xs = [200, 480, 760].sort(() => Math.random() - 0.5);
        ch = { round, score, phase: 'show', t: 0, real: Math.floor(Math.random() * 3), pick: -1,
          boxes: xs.map(x => ({ x, tx: x, y: 0, vy: 0 })), shuffle: 2.2 + round * 0.35, speed: 1 + round * 0.25 };
        setTimeout(cluck, 250);
      };
      const chickStep = dt => {
        const c = ch; c.t += dt;
        idleT -= dt; if (idleT <= 0) { idleT = 2 + Math.random() * 3.5; if (c.phase !== 'result') sfx('cidle', 0.18); }
        c.boxes.forEach((b, i) => {
          b.vy += 1400 * dt; b.y = Math.min(0, b.y + b.vy * dt); if (b.y === 0) b.vy = 0;
          if (c.phase === 'shuffle') {
            if (Math.abs(b.tx - b.x) < 4 || Math.random() < dt * 0.6) b.tx = 120 + Math.random() * 720;
            b.x += Math.sign(b.tx - b.x) * Math.min(Math.abs(b.tx - b.x), 260 * c.speed * dt);
            if (b.y === 0 && Math.random() < dt * 0.9) { b.vy = -320 - Math.random() * 160; flap(0.3); }
          }
          if (c.phase === 'show' && i === c.real && b.y === 0 && c.t < 1.6 && Math.random() < dt * 4) { b.vy = -380; flap(0.45); }
        });
        if (c.phase === 'show' && c.t > 1.8) { c.phase = 'shuffle'; c.t = 0; rustle(0.4); }
        else if (c.phase === 'shuffle' && c.t > c.shuffle) { c.phase = 'pick'; c.t = 0; c.boxes.forEach(b => { b.tx = b.x; }); }
        else if (c.phase === 'result' && c.t > 1.1) { if (c.pick === c.real) chickNew(c.round + 1, c.score); else endRun(c.score); }
      };
      const chickOrder = () => ch.boxes.map((b, i) => [b.x, i]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
      const chickPick = i => {
        if (!ch || ch.phase !== 'pick') return; ch.pick = i; ch.phase = 'result'; ch.t = 0;
        if (i === ch.real) { ch.score += 200; cluck(); } else tone(220, 120, 0.25, 'sawtooth', 0.09);
      };
      const chickDraw = () => {
        cx.drawImage(bg, 0, 0, W, H); const c = ch;
        c.boxes.forEach((b, i) => {
          const x = b.x - 26, y = GROUND - 48 + b.y;
          cx.fillStyle = '#fff'; cx.fillRect(x, y, 52, 40);
          if (c.phase === 'result' && (i === c.real || i === c.pick)) { cx.fillStyle = i === c.real ? '#4be06a' : '#ff5a4a'; cx.fillRect(x, y - 8, 52, 5); }
          if (c.phase === 'show' && i === c.real) { cx.fillStyle = '#fff'; cx.font = FONT(14); cx.fillText('CLUCK!', x - 2, y - 26); }
        });
        if (c.phase === 'pick') { const ord = chickOrder(); ord.forEach((i, k) => { cx.fillStyle = '#fff'; cx.font = FONT(16); cx.fillText(String(k + 1), c.boxes[i].x - 5, GROUND - 74); }); }
        cx.textBaseline = 'top'; cx.fillStyle = '#fff'; cx.font = FONT(16); cx.fillText('SCORE  ' + c.score, 12, 10);
        cx.font = FONT(12); cx.fillText('BEST  ' + best(), 12, 30); cx.fillText('PRESS 1/2/3 OR CLICK TO PICK THE REAL CHICKEN', 12, 46);
      };
      // ---- loop and input ----
      const loop = now => {
        const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
        if (screen === 'menu') drawMenu();
        else if (screen === 'scores' || screen === 'name') { if (screen === 'name') { cx.fillStyle = '#000'; cx.fillRect(0, 0, W, H); cx.fillStyle = '#fff'; cx.font = FONT(26); cx.textBaseline = 'top'; cx.fillText('FINAL SCORE: ' + final, 130, 120); } else drawScores(); }
        else if (screen === 'play') { chickStep(dt); if (screen === 'play') chickDraw(); }
        raf = requestAnimationFrame(loop);
      };
      const start = () => { screen = 'play'; last = 0; chickNew(1, 0); sfx('press', 0.3); };
      const quit = () => { cancelAnimationFrame(raf); document.removeEventListener('keydown', kd, true); document.removeEventListener('keyup', ku, true); box.remove(); try { ac && ac.close(); } catch (e) {} onExit && onExit(); };
      const choose = () => { if (menuSel === 0) start(); else if (menuSel === 1) { final = 0; screen = 'scores'; sfx('click', 0.35); } else quit(); };
      const kd = e => {
        if (screen === 'name') return; e.stopPropagation(); keys[e.key] = true; keys[e.code] = true;
        if (screen === 'menu') {
          if (e.key === 'ArrowDown' || e.key === 's') { menuSel = (menuSel + 1) % 3; sfx('click', 0.3); }
          else if (e.key === 'ArrowUp' || e.key === 'w') { menuSel = (menuSel + 2) % 3; sfx('click', 0.3); }
          else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(); }
          else if (e.key === 'Escape') quit();
        } else if (screen === 'scores') { if (e.key === 'Enter' || e.key === 'Escape') { screen = 'menu'; sfx('click', 0.3); } }
        else {
          // 1/2/3 on any keyboard: the number row by its position (Czech layout gives + ě š), the numpad, or the characters themselves
          const k = { Digit1: 1, Digit2: 2, Digit3: 3, Numpad1: 1, Numpad2: 2, Numpad3: 3 }[e.code] || { '1': 1, '2': 2, '3': 3, '+': 1, 'ě': 2, 'š': 3, 'Ě': 2, 'Š': 3 }[e.key];
          if (k && ch && ch.phase === 'pick') { e.preventDefault(); chickPick(chickOrder()[k - 1]); } else if (e.key === 'Escape') screen = 'menu';
        }
      };
      const ku = e => { keys[e.key] = false; keys[e.code] = false; };
      document.addEventListener('keydown', kd, true); document.addEventListener('keyup', ku, true);
      const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
      cv.addEventListener('pointermove', e => {
        if (screen !== 'menu') { cv.style.cursor = ''; return; }
        const [x, y] = pos(e); const i = Math.floor((y - 166) / 34); const on = i >= 0 && i < 3 && x > 120 && x < 660;
        cv.style.cursor = on ? 'pointer' : ''; if (on && i !== menuSel) { menuSel = i; sfx('tap', 0.5); }
      });
      cv.addEventListener('pointerdown', e => {
        const [x, y] = pos(e);
        if (screen === 'menu') { const i = Math.floor((y - 166) / 34); if (i >= 0 && i < 3 && x > 120 && x < 660) { menuSel = i; choose(); } }
        else if (screen === 'scores') screen = 'menu';
        else if (ch && ch.phase === 'pick') { let bi = -1, bd = 1e9; ch.boxes.forEach((b, i) => { const d = Math.abs(b.x - x); if (d < bd) { bd = d; bi = i; } }); if (bd < 60) chickPick(bi); }
      });
      raf = requestAnimationFrame(loop);
    }
    function term(opts) {
      if (open) return; open = true;
      const o = document.createElement('div'); o.className = 'aeterm';
      o.innerHTML = '<div class="aeterm-box" role="dialog" aria-label="AE Terminal"><button class="aeterm-x" aria-label="Close">×</button><pre></pre><form class="aeterm-in" hidden autocomplete="off"><label>Password:</label><input type="password" spellcheck="false" autocapitalize="off" aria-label="Password"><button type="submit">ENTER</button></form></div>';
      document.body.appendChild(o); sfx('open', 0.45);
      const pre = o.querySelector('pre'), form = o.querySelector('form'), inp = form.querySelector('input');
      inp.addEventListener('keydown', e => { if (!e.repeat && (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Enter' || e.key === 'Delete')) { sfx('type', 0.35); inp._sfxT = performance.now(); } });
      // phone keyboards often send no usable key in keydown, so play the click from the input event instead
      inp.addEventListener('input', () => { if (!inp._sfxT || performance.now() - inp._sfxT > 120) sfx('type', 0.35); inp._sfxT = 0; });
      const known = ls.get(AEK) === '1';
      const boot = ['Apollo Engineering Link System.683920', '', 'Starting Apollo Terminal System...', 'Loading modules ........ OK',
        'Checking CPU, memory, storage, network ... OK', 'Starting User Authentication ...', ''];
      const granted = ['', '> ACCESS GRANTED', '', 'AE TERMINAL BIOS v2.3', 'Initializing Apollo Operations environment', '',
        'How to reach the real one (test branch):',
        ' 1. Join any server. While the AE globe spins on the loading screen, type  apollo',
        ' 2. Nothing? Press DELETE (not Backspace) and type  apollo  again.',
        ' 3. Enter the same password you just used here.', ' 4. You have about 30 seconds before the game loads you in.', '',
        'Commands inside: HELP  DIR  CD ..  CLEAR  DRIVES  EXIT', 'Drive D: holds logs, documents and communications.', '',
        'Fewer people knowing keeps it special. Please do not spoil it in public chats.', '',
        '> AE INTERFACE UNLOCKED', '  This database now runs on AE systems.', '  Use the AE button at the top to switch back and forth.', '', '[ESC] to close'];
      const type = (lines, done, fast) => { let i = 0; const step = () => { if (!open) return; if (i < lines.length) { if (lines[i]) sfx('type', 0.18); pre.textContent += lines[i++] + '\n'; pre.scrollTop = pre.scrollHeight; setTimeout(step, fast ? 40 : 90); } else if (done) done(); }; step(); };
      let tries = 0;
      const unlock = () => {
        form.hidden = true; granted_ = true;
        type(granted.concat(['Community guesses found: ' + guessCount()]), showNext, true);
        const first = ls.get(AEK) !== '1';
        ls.set(AEK, '1'); setTimeout(refreshSheet, 0); if (tbtn) tbtn.hidden = false; if (first) setTimeout(() => setTheme(true), 1800);
      };
      let granted_ = false, mode = 'pw';
      const hx = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
      const box = o.querySelector('.aeterm-box');
      // after ACCESS GRANTED: no input box, but the real terminal step by step (screenshots) and a way into the green AE BIOS terminal
      const STEPS = [['t', 0, '1. Type apollo while the AE globe spins: the terminal loads'], ['t', 1, '2. Then it asks for the password'], ['t', 2, '3. AE TERMINAL BIOS v2.3 opens on drive A:'],
        ['g', 'Drives and built-in commands', '4. Drives, folders and commands'], ['g', 'Goat Run (goat_gobbler.exe)', '5. C:\\Games\\goat_gobbler.exe starts Goat Run'], ['g', 'Goat Run high scores', '6. The Goat Run high score table']];
      const galShots = d => { const m = {}; const walk = b => { if (!b) return; if (Array.isArray(b)) return b.forEach(walk); if (b.type === 'gallery') b.items.forEach(it => { m[it.name] = it.src; }); if (b.blocks) walk(b.blocks); }; walk(d && d.blocks); return m; };
      let nx = null;
      function showNext() {
        if (!open || nx) return;
        nx = document.createElement('div'); nx.className = 'aeterm-next';
        nx.innerHTML = '<div class="aen-h">// WHAT HAPPENS IN THE GAME · recorded in the Horde Testing branch, Dec 2026</div><div class="aen-g"></div><button type="button" class="aen-go">▶ CONNECT TO AE TERMINAL BIOS v2.3</button>';
        box.insertBefore(nx, form);
        load('page-lore.json').then(d => {
          const m = galShots(d), t = (d && d.termShots) || [], g = nx && nx.querySelector('.aen-g'); if (!g) return;
          g.innerHTML = STEPS.map(x => { const src = x[0] === 't' ? (t[x[1]] || {}).src : m[x[1]]; return src ? `<a href="${src}" data-lbox><img src="${src}" alt="${hx(x[2])}"><span>${hx(x[2])}</span></a>` : ''; }).join('');
        });
        nx.querySelector('.aen-go').addEventListener('click', () => { sfx('press', 0.35); green(); });
        setTimeout(() => nx && nx.scrollIntoView({ block: 'nearest' }), 50);
      }
      // green AE BIOS terminal, a small copy of the in-game one (room for more files later)
      const FS = {
        A: { label: 'Audio Library', dirs: { Audio: ['RANGER_K15_C2_NIGHT.wav'] } },
        C: { label: 'Core Systems', dirs: { Games: ['goat_gobbler.exe', 'feather_frenzy.exe'] } },
        D: { label: 'Data Archive', dirs: { Docs: ['readme.txt'] } },
        // not in the game: a drive that links the terminal to this database (Archive 7 // LORE.DB)
        L: { label: 'Archive (7)  [linked by the database]', dirs: { Lore: ['LORE.DB', 'COMMUNITY_GUESSES.doc', 'FACILITY_INDEX.db'], Reports: ['INCIDENT_REPORT_AUGUSTUS.avi', 'INCIDENT_REPORT_INTRUDER.avi', 'ERRANT-291.doc'], Recovery: ['FILE_RECOVERY_USGX-7574-C368.avi', 'FILE_RECOVERY_USGX-9921-C578.avi', 'FILE_RECOVERY_FLZN-9921-K822.avi', 'LIVING_ROADMAP.avi'] } }
      };
      const LFILES = {
        'incident_report_augustus.avi': ['Herrerasaurus AUGUSTUS. Entombed in OLYMPUS.', 'Incident Report: AUGUSTUS (Herrerasaurus)'],
        'incident_report_intruder.avi': ['A Tyrannosaurus on the trail cameras.', 'Incident Report: INTRUDER (Tyrannosaurus)'],
        'errant-291.doc': ['Incident summary and glance reference, Nov 2022.', 'ERRANT-291: incident summary and glance reference (Nov 2022)'],
        'file_recovery_usgx-7574-c368.avi': ['Kentrosaurus TCAM. Post-injection evaluation.', 'File Recovery: USGX-7574-C368 (Kentrosaurus TCAM, Dec 2026)'],
        'file_recovery_usgx-9921-c578.avi': ['Diabloceratops, injection #002.', 'File Recovery: USGX-9921-C578 (Diabloceratops) and USGX-9921-C578 (B)'],
        'file_recovery_flzn-9921-k822.avi': ['Triceratops recovery. The stamp was pushed off the screen.', 'File Recovery: FLZN-9921-K822 (Triceratops)'],
        'living_roadmap.avi': ['JC346_Admin, area 95d. The development stages.', 'LIVING_ROADMAP'],
        'facility_index.db': ['Every human building named in the game files, room by room: Hatchery (OR, server room), Lab Facility 01, G.U.T.S. hub (Inner Sanctum, Testing Room), Containment, Incinerator, Dome, Dockyard.', 'Lore that is already in the game files'],
        'augustus.rec': ['Herrerasaurus AUGUSTUS. Status: ENTOMBED. Record locked by OLYMPUS-000000000C-XX.', 'Incident Report: AUGUSTUS (Herrerasaurus)']
      };
      const LCHAP = ['The big picture', 'Apollo Engineering', 'Places', 'Creatures and humans', 'Strains', 'Named animals', 'People', 'Weapons and equipment', 'The world outside', 'Open questions', 'The official lore videos, one by one', 'AE Terminal (test branch)', 'Lore that is already in the game files'];
      let quiet = false;
      const goLore = h => { quiet = true; o.querySelector('.aeterm-x').click(); const jump = () => loreJump({ h }); if (/#\/page\/lore/.test(location.hash)) setTimeout(jump, 50); else { location.hash = '#/page/lore'; setTimeout(jump, 900); } };
      const outLink = (label, h) => { const a = document.createElement('a'); a.href = '#'; a.className = 'g-link'; a.textContent = label; a.addEventListener('click', e => { e.preventDefault(); goLore(h); }); pre.append(a, '\n'); toLive(); };
      const gs = { d: 'A', dir: null };
      // OLYMPUS: only for clearance level 5 (the unlocked AE interface), reached through the server list
      // OLYMPUS: only for clearance level 5. Audio = unexplained camera and sensor captures (sounds from the game files, labels by this database)
      const CAMS = {"guts_tunnel_04_cam1.wav": "G.U.T.S. tunnel 04, camera 1. 02:14. Motion trigger, nothing in frame.", "guts_shaft_b_cam3.wav": "G.U.T.S. service shaft B, camera 3. 03:51. Lens covered from the inside.", "perimeter_pipe_07.wav": "Perimeter, intake pipe 07 under the swamp. Acoustic sensor only.", "lab_ix_morgue_cam2.wav": "Lab IX, morgue, camera 2. 01:09. All drawers logged as closed.", "dta_holding_03.wav": "DTA holding pen 03. Pen listed as empty since the last transfer.", "ranger_k15_c2_night.wav": "Ranger station K15, trail camera C2. Night. Infrared failed.", "ranger_i12_c1_night.wav": "Ranger station I12, camera C1. Night. A second call answered from the north.", "ranger_d14_c4_dusk.wav": "Ranger station D14, camera C4. Dusk. The ranger never filed a report.", "tartarus_relay_17.wav": "Tartarus Relay, channel 17. Source unknown. File flagged for deletion."};
      let camA = null, lastCam = ''; const camStop = () => { if (camA) { try { camA.pause(); } catch (e) {} camA = null; } const gv = box.querySelector('.g-vid'); if (gv) gv.remove(); npHide(); };
      const npHide = () => { const n = side && side.querySelector('.g-np'); if (n) n.hidden = true; };
      const npShow = (f, txt, a) => { const n = side && side.querySelector('.g-np'); if (!n) return; n.hidden = false; n.querySelector('.g-np-n').textContent = f.toUpperCase(); n.querySelector('.g-np-d').textContent = txt; const bar = n.querySelector('.g-np-bar u'), t = n.querySelector('.g-np-t');
        const tick = () => { if (camA !== a) return; const d = a.duration || 0, c = a.currentTime || 0; bar.style.width = (d ? c / d * 100 : 0) + '%'; t.textContent = c.toFixed(1) + ' / ' + (d ? d.toFixed(1) : '?') + ' s'; requestAnimationFrame(tick); }; tick();
        a.addEventListener('ended', () => { if (!n.hidden) { bar.style.width = '100%'; t.textContent = 'SIGNAL LOST'; } }); };
      if (opts && opts.drive === 'O') { FS.O = { label: 'OLYMPUS Central Control', dirs: { Specimens: ['AUGUSTUS.rec'], Audio: ["GUTS_TUNNEL_04_CAM1.wav", "GUTS_SHAFT_B_CAM3.wav", "PERIMETER_PIPE_07.wav", "LAB_IX_MORGUE_CAM2.wav", "DTA_HOLDING_03.wav", "RANGER_K15_C2_NIGHT.wav", "RANGER_I12_C1_NIGHT.wav", "RANGER_D14_C4_DUSK.wav", "TARTARUS_RELAY_17.wav"], Logs: ['ENTOMBMENT.log', 'ACCESS.log', 'CHIPTRACK.log', 'LOCKDOWN.log', 'NHJ_STRAIN.log', 'PATTERN_RECOGNITION.log', 'SESSION.log', 'FAMILY.log', 'CONDEMN.log'] } }; gs.d = 'O'; }
      const where = () => gs.d + ':\\' + (gs.dir || '');
      const prompt = () => where() + '>';
      let live = null, ghelp = null, side = null;
      // like an old computer: no scroll bar, the oldest lines drop off the top once the prompt reaches about 70 % of the screen
      const trimOld = () => { if (!live || mode !== 'green') return; const lim = box.getBoundingClientRect().top + box.clientHeight * 0.7; let n = 0;
        while (live.getBoundingClientRect().bottom > lim && pre.firstChild && n++ < 400) { const f = pre.firstChild;
          if (f.nodeType === 3) { const i = f.data.indexOf('\n'); if (i < 0 || i === f.data.length - 1) f.remove(); else f.data = f.data.slice(i + 1); } else f.remove(); } box.scrollTop = 0; };
      const toLive = () => { if (mode === 'green') { trimOld(); return; } if (live) live.scrollIntoView({ block: 'nearest' }); pre.scrollTop = pre.scrollHeight; };
      const out = t => { pre.append(t + '\n'); toLive(); };
      const closeWin = () => { const w = box.querySelector('.g-win'); if (w) w.remove(); };
      const outImg = name => load('page-lore.json').then(d => { const src = galShots(d)[name]; if (!src) return; const a = document.createElement('a'); a.href = src; a.setAttribute('data-lbox', ''); a.className = 'aen-inl'; a.innerHTML = `<img src="${src}" alt="${hx(name)}">`; pre.append(a, '\n'); const im = a.querySelector('img'); if (im) im.addEventListener('load', toLive); toLive(); });
      const helpLines = ['Available Commands:', '  HELP - Show available commands.', '  DIR - List contents of the current directory.', '  CD .. - Move to the parent directory.', '  CLEAR - Clear the terminal output.', '  DRIVES - List mounted drives.', '  EXIT - Close the terminal interface.', '  A: - Drop audio files here via the terminal config asset.', '  C: - Internal Apollo Arcade binaries.', '  D: - Logs, documents, and communications.'];
      const listDir = () => { const dr = FS[gs.d]; out(' Directory of ' + where()); if (!gs.dir) Object.keys(dr.dirs).forEach(k => out('  <DIR>   ' + k)); else if (!dr.dirs[gs.dir].length) out('  <empty>'); else dr.dirs[gs.dir].forEach(f => out('  <' + ({ txt: 'DOC' }[f.split('.').pop()] || f.split('.').pop().toUpperCase()) + '>   ' + f)); };
      // like in the game: output on top, the prompt line where you type, and the command panel underneath that always stays
      const listing = () => { const dr = FS[gs.d]; return gs.dir ? dr.dirs[gs.dir] : Object.keys(dr.dirs); };
      // O: drive video files (old camera frames, © Afterthought) and logs built from lines seen in the official videos
      const VIDS = { 'perimeter_c12.avi': ['Apollo Gateway perimeter, camera C12. Night, fog along the fence line.', ''], 'k15_c2.avi': ['Apollo Gateway K15, camera C2. Night. A floodlight burns at the fence.', 'ranger_k15_c2_night.wav'] };
      const LOGS = {
        'session.log': ['#TI_Loading     Accessing Tartarus', '#TI_Replay      Replaying Archived Footage', '#TI_MainMenu    Viewing Apollo Terminal', '#TI_Selecting   Accessing the TOMB', '#TI_Surviving   Surviving as ████', '#TI_Playing     Surviving The Isle'],
        'family.log': ['AI family ████ now counts player ████ as its young.', 'AI parent ████ is leading ████ thirsty young to water.', 'AI parent ████ is fetching hatchling ████ that wandered from the nest.', 'nest: ████ stole the egg in slot ████.', 'AI parent ████ bit ████, which dropped the stolen egg.', 'AI parent ████ put the stolen egg back in the nest.', 'family remembers ████ for attacking ████.'],
        'condemn.log': ['Dev-only forced species: condemn <player> chicken|elitefish|fish|catfish|coelacanth', '████ attempted to use dev-only command \'condemn\' without permission.'],
        'pattern_recognition.log': ['SUBJECT   Pattern Recognition (mutation, not in use)', 'EFFECT    bCanDeciferHumanWriting = true', 'NOTE      The only thing it does. No asset can use it yet.'],
        'nhj_strain.log': ['SUBJECT   NHJ strain', 'MODE      bIsZombieMode (April Fools event)', 'NHJ-INF   "N&%J3, 8iU$&#@0"', 'NHJ-UND   "N&%J3, 7ie%$*#"', 'STAGE 1   NHJ-INF. Stage 2 follows after 60 to 120 s.', 'STAGE 2   NHJ-UND + Gastronomic Regeneration.', 'EFFECT    Hunger and thirst no longer change. Health drains slowly.', 'EXCEPTION Human: not affected.', 'INHERIT   Never passed on. Never entombed.'],
        'entombment.log': ['SPECIMEN  HRS.12-S.174 [AUGUSTUS]  Herrerasaurus 0.1.2', 'NOTE      First documented Herrerasaurus to climb. Relocated to OLYMPUS.', 'STATUS    ENTOMBED', 'RECORD    Locked by OLYMPUS-000000000C-XX', '(from Incident Report: AUGUSTUS)'],
        'access.log': ['INCIDENT_REPORT#████ [INTRUDER]', '  Chromosomal Map, Tyrannosaurus v3.1.2 ... External connection rejected.', 'MONITORING CAMERA, GW AREA H4', '  LEVEL 3 CLEARANCE REQUIRED.', '  Unauthorized access of this video will result in immediate', '  lineage displacement and Tartarus relocation.', 'USER  OLYMPUS-000000000C-XX', '(from INTRUDER and Incident Report: AUGUSTUS)'],
        'chiptrack.log': ['AE CHIPTRACKING SYSTEM   L1 1575.42 MHz', 'Kentrosaurus Injection', '  KENT.12-S.001  KENT.12-S.002  KENT.12-S.003  KENT.12-S.004  KENT.12-S.005', '  KENT.12-001-005.001  Connection failed... No chip found.', '  INJECTION SITE  Site P04', 'Tyrannosaurus Rex v3.1.2', '  TREX.10-S.001 [INTRUDER]  infrasound, potential atavism', '(from File Recovery: USGX-7574-C368 and INTRUDER)'],
        'lockdown.log': ['FROM      J. Hughes, Office of Site Operations', 'TO        All Surface Teams', 'SUBJECT   Quetzalcoatlus arrival and release', '  "This directive is not advisory."', 'FROM      J. Hughes   TO  R. Barnes', '  "The last fix put them two kilometers out."', 'FROM      T. Renn     TO  R. Barnes   SUBJECT  Kentrosaurus Injection', '  Still on the schedule for Thursday.', '(from File Recovery: USGX-7574-C368)']
      };
      const FDESC = { 'nhj_strain.log': 'Hidden strain record.', 'session.log': 'Terminal session status lines.', 'family.log': 'AI nesting family records.', 'condemn.log': 'Restricted command record.', 'pattern_recognition.log': 'Dormant mutation record.', 'perimeter_c12.avi': 'Recovered camera footage.', 'k15_c2.avi': 'Recovered camera footage.', 'entombment.log': 'Entombment record.', 'access.log': 'Access attempts on protected files.', 'chiptrack.log': 'Chip tracking summary.', 'lockdown.log': 'Site lockdown messages.', 'readme.txt': 'Quick start notes for the terminal.', 'goat_gobbler.exe': 'Launch the Goat Gobbler arcade.', 'feather_frenzy.exe': 'Launch the Feather Frenzy arcade.', 'augustus.rec': 'Specimen record. Locked.' };
      const renderHelp = () => { if (ghelp) { const L = listing(); ghelp.innerHTML = hx(helpLines.join('\n')) + L.map(x => { const k = x.toLowerCase(), t = FDESC[k] || (CAMS[k] ? 'Unexplained capture. Classification: UNKNOWN.' : ''); return '<span class="g-hent">\n  ' + hx(x + (t ? ' - ' + t : '')) + '</span>'; }).join(''); } };
      const renderLive = () => { if (!live) return; live.textContent = prompt() + ' ' + inp.value; const c = document.createElement('i'); c.className = 'g-cur'; live.appendChild(c); };
      function green() {
        mode = 'green'; box.classList.add('green'); if (nx) { nx.remove(); nx = null; } pre.textContent = '';
        live = document.createElement('div'); live.className = 'g-live'; ghelp = document.createElement('pre'); ghelp.className = 'g-help';
        pre.after(live); live.after(ghelp);
        // the dark green panel on the right, like in the game; here it doubles as a small player for the audio files
        side = document.createElement('div'); side.className = 'g-side'; side.innerHTML = '<div class="g-np" hidden><b>NOW PLAYING</b><span class="g-np-n"></span><span class="g-np-d"></span><i class="g-np-bar"><u></u></i><span class="g-np-t"></span></div>'; box.appendChild(side);
        out(opts && opts.drive === 'O' ? 'OLYMPUS CENTRAL CONTROL // AE TERMINAL BIOS v2.3' : 'AE TERMINAL BIOS v2.3');
        if (opts && opts.drive === 'O') ['User: OLYMPUS-000000000C-XX', 'Clearance level 5 ... VERIFIED', 'Where the best specimens are entombed.', ''].forEach(out);
        if (opts && opts.first) ['', '> AE INTERFACE UNLOCKED', '  This database now runs on AE systems. Use the AE button at the top to switch.', '  Fewer people knowing keeps it special. Please do not spoil it in public chats.', ''].forEach(out);
        inp.type = 'text'; inp.setAttribute('aria-label', 'Command'); form.hidden = false; form.classList.add('g-ghost'); inp.value = '';
        renderLive(); renderHelp(); inp.focus();
        // some phone keyboards leave the caret at the start of the hidden input, which typed commands backwards ("dir" became "rid"); keep it at the end
        const caretEnd = () => { const n = inp.value.length; try { if (inp.selectionStart !== n || inp.selectionEnd !== n) inp.setSelectionRange(n, n); } catch (e) {} };
        inp.addEventListener('beforeinput', e => { if (e.inputType === 'deleteContentBackward' && inp.value && inp.selectionStart === 0 && inp.selectionEnd === 0) { e.preventDefault(); sfx('type', 0.35); inp.value = inp.value.slice(0, -1); lastVal = inp.value; caretEnd(); renderLive(); } });
        let lastVal = ''; inp.addEventListener('input', () => { let v = inp.value; if (lastVal && v.length === lastVal.length + 1 && v.slice(1) === lastVal && inp.selectionStart <= 1) { v = lastVal + v[0]; inp.value = v; } lastVal = v; caretEnd(); renderLive(); }); inp.addEventListener('focus', () => setTimeout(caretEnd, 0)); inp.addEventListener('keydown', () => setTimeout(caretEnd, 0));
        box.addEventListener('click', e => { if (mode === 'green' && !e.target.closest('a, button')) inp.focus(); });
        window.addEventListener('resize', () => { if (box.isConnected) trimOld(); });
      }
      function runGreen(raw) {
        const c = raw.trim(); let v = c.toLowerCase().replace(/\s+/g, ' '); out(prompt() + ' ' + c); if (!v) return;
        // not in the game: PLAY replays the last audio file, PLAY <name> plays one from this folder (.wav may be left out)
        if (v === 'play' || v.startsWith('play ')) {
          const fl = (FS[gs.d].dirs[gs.dir] || []).map(x => x.toLowerCase()); let w = v.slice(5).trim();
          if (w && !/\.(wav|avi)$/.test(w)) { if (fl.includes(w + '.wav')) w += '.wav'; else if (fl.includes(w + '.avi')) w += '.avi'; }
          if (!w) w = lastCam;
          if (!w) { out('No audio played yet. Type PLAY and a file name.'); return; }
          if (!fl.includes(w)) { out('File not found here: ' + w.toUpperCase()); return; }
          v = w;
        }
        const dr = FS[gs.d], files = gs.dir ? dr.dirs[gs.dir] : null, dirKey = n => Object.keys(dr.dirs).find(x => x.toLowerCase() === n);
        if (v === 'help') ['Built-in commands:', '  DIR              List the current directory.', '  CD <name>        Change directory. CD .. goes up.', '  <Drive>:         Switch drive (e.g. C:).', '  CLEAR            Clear the terminal output.', '  DRIVES           Show mounted drives.', '  EXIT             Close the terminal.', '  OPEN <file>      Open the specified file or folder.'].forEach(out);
        else if (v === 'drives') Object.keys(FS).filter(k => k !== 'L' && (k !== 'O' || gs.d === 'O')).forEach(k => out(k + ':\\  ' + FS[k].label)); // like the game: A, C, D (L: is a hidden drive of this database)
        else if (v === 'clear') { pre.textContent = ''; const gw = box.querySelector('.g-win'); if (gw) gw.remove(); out('<waiting for terminal output>'); if (gs.dir) listDir(); }
        else if (v === 'exit') { out('Closing terminal ...'); setTimeout(() => o.querySelector('.aeterm-x').click(), 400); }
        else if (/^[a-z]:\\?$/.test(v)) { const k = v[0].toUpperCase(); if (FS[k]) { gs.d = k; gs.dir = null; closeWin(); out('Switched to drive ' + k + ':\\'); } else out('Unrecognised command or file: ' + c); }
        else if (v === 'dir') listDir();
        else if (['cd ..', 'cd..', '..', 'back', 'cd \\', 'cd\\', 'cd /', 'cd/', 'up'].includes(v)) { gs.dir = null; closeWin(); out('Path changed to ' + where()); }
        else if (dirKey(v) || (v.startsWith('cd ') && dirKey(v.slice(3).trim()))) { gs.dir = dirKey(v) || dirKey(v.slice(3).trim()); closeWin(); out('Opened ' + gs.dir); listDir(); }
        else if (v.startsWith('cd ')) out('Directory not found: ' + c.slice(3).trim());
        else if (v.startsWith('open ') || (files && files.some(x => x.toLowerCase() === v))) {
          const f = v.startsWith('open ') ? v.slice(5).trim() : v;
          if (!files || !files.some(x => x.toLowerCase() === f)) out('Unrecognised command or file: ' + f);
          else if (f === 'lore.db') { out('Opening LORE.DB ...'); LCHAP.forEach(h => outLink('  ▶ ' + h, h)); }
          else if (f === 'community_guesses.doc') { out('Opening COMMUNITY_GUESSES.DOC ...'); if (window.__aeSheet) window.__aeSheet(); }
          else if (LOGS[f]) { closeWin(); out('Opening ' + f.toUpperCase() + ' ...'); LOGS[f].forEach(l => out('  ' + l)); out(['nhj_strain.log','pattern_recognition.log','session.log','family.log','condemn.log'].includes(f) ? '  (compiled by this database from the game code: names and texts as they are in the game files)' : '  (compiled by this database from the official videos, \u00a9 Afterthought)'); }
          else if (VIDS[f]) { camStop(); closeWin(); lastCam = f; out('Playing ' + f.toUpperCase() + ' from Video Archive'); out('  ' + VIDS[f][0]); out('  (official camera teaser, \u00a9 Afterthought. Labels added by this database.)');
            load('page-lore.json').then(d => {
              const v = d && d.aeVids && Object.entries(d.aeVids).find(([k]) => k.toLowerCase() === f); if (!v) { out('  <file damaged>'); return; }
              const w = document.createElement('div'); w.className = 'g-vid'; w.innerHTML = `<img src="${v[1]}" alt=""><i class="g-vid-fx"></i><b>\u25b6 PLAY</b><span>00:00:00</span>`; box.appendChild(w);
              w.addEventListener('click', e => { e.stopPropagation(); camStop(); inp.focus(); });
              const au = VIDS[f][1] && d.aeCams && Object.entries(d.aeCams).find(([k]) => k.toLowerCase() === VIDS[f][1]); let dur = 10, a = null;
              if (au) { a = new Audio(au[1].src); a.volume = Math.min(1, 0.9 * Math.pow(snd.vol, 0.6)); camA = a; dur = au[1].d; a.play().catch(() => {}); npShow(f, VIDS[f][0], a); } else out('  No audio track.');
              out('  \u25b6 ' + dur.toFixed(1) + ' s'); const t0 = performance.now(), tc = w.querySelector('span');
              const tick = () => { if (!w.isConnected) return; const t = (performance.now() - t0) / 1000; tc.textContent = '00:00:' + String(Math.floor(t)).padStart(2, '0') + ':' + String(Math.floor((t % 1) * 30)).padStart(2, '0');
                if (t >= dur) { w.remove(); if (camA === a) camA = null; out('  Playback ended. Signal lost.  (PLAY to replay)'); renderLive(); return; } requestAnimationFrame(tick); }; tick(); }); }
          else if (LFILES[f]) { out('Opening ' + f.toUpperCase() + ' ...'); out('  ' + LFILES[f][0]); outLink('  ▶ Read it in LORE.DB', LFILES[f][1]); }
          else if (CAMS[f]) { camStop(); lastCam = f; out('Playing ' + f.toUpperCase() + ' from Audio Library'); out('  ' + CAMS[f]); out('  Classification: UNKNOWN'); out('  (game audio, \u00a9 Afterthought. Labels added by this database.)');
            load('page-lore.json').then(d => { const c = d && d.aeCams && Object.entries(d.aeCams).find(([k]) => k.toLowerCase() === f); if (!c) { out('  <file damaged>'); return; }
              if (!snd.on || !snd.vol) { out('  Sound is muted. Turn it on with the speaker button at the top.'); return; }
              const a = new Audio(c[1].src); a.volume = Math.min(1, 0.9 * Math.pow(snd.vol, 0.6)); camA = a; out('  \u25b6 ' + c[1].d.toFixed(1) + ' s'); npShow(f, CAMS[f], a);
              a.addEventListener('ended', () => { if (camA === a) { camA = null; out('  Playback ended. Signal lost.  (PLAY to replay)'); renderLive(); } }); a.play().catch(() => out('  Playback blocked by the browser. Click the terminal and try again.')); }); }
          else if (f === 'readme.txt') { out('Displaying readme.txt'); if (!box.querySelector('.g-win')) { const w = document.createElement('div'); w.className = 'g-win'; w.title = 'readme.txt'; w.addEventListener('click', e => { e.stopPropagation(); w.remove(); inp.focus(); }); box.appendChild(w); const fx = getComputedStyle(w).position === 'fixed', ll = live.getBoundingClientRect().left + (parseFloat(getComputedStyle(live).paddingLeft) || 0); w.style.left = Math.round(ll - (fx ? 0 : box.getBoundingClientRect().left) + 7) + 'px'; } }
          else if (f === 'goat_gobbler.exe') { out('Starting Goat Run ...'); out('  Space to jump, click to bleat, shift to sprint.'); out('  Apollo Arcade binaries only run inside the game. Recorded run:'); outImg('Goat Run (goat_gobbler.exe)'); outImg('Goat Run high scores'); }
          else if (f === 'feather_frenzy.exe') { out('Launching Feather Frenzy ...'); inp.blur(); arcade(() => { inp.value = ''; renderLive(); inp.focus(); }); }
        }
        else if (v === 'apollo') out('You are already inside.');
        else if (v.replace(/[^a-z]/g, '').includes('labix')) out('HELLO LAB IX!!');
        else out('Unrecognised command or file: ' + c);
        renderLive(); renderHelp(); toLive();
      }
      form.addEventListener('submit', ev => {
        ev.preventDefault();
        const raw = inp.value, v = raw.trim().toLowerCase().replace(/\s+/g, ' '); inp.value = ''; if (typeof lastVal !== 'undefined') lastVal = '';
        if (mode === 'green') { runGreen(raw); renderLive(); return; }
        if (!v) return;
        const shown = granted_ ? raw.trim() : '*'.repeat(v.length);
        if (v === dec(P)) { pre.textContent += (granted_ ? '> ' : 'Password: ') + shown + '\n'; if (granted_) { pre.textContent += '  Already granted.\n'; pre.scrollTop = pre.scrollHeight; } else { granted_ = true; unlock(); } return; }
        const g = guessOf(v);
        if (granted_) {
          // already inside: a word typed here is not a password attempt, so it does not count as a community guess
          pre.textContent += '> ' + shown + '\n' + (g ? '  ' + (GMSG[v] || GMSG[GUESS[g.i][0]] || 'ACCESS DENIED.') + '\n' : '  UNKNOWN COMMAND\n');
          pre.scrollTop = pre.scrollHeight; inp.focus(); return;
        }
        tries++;
        sfx('off', 0.35); pre.textContent += 'Password: ' + shown + '\n> ACCESS DENIED\n' + (g ? '  ' + guessMsg(v, g) + '\n' : '');
        if (tries === 4) pre.textContent += '  HINT: click Archive 7 in the lore and open the document. One entry there is damaged\n';
        pre.scrollTop = pre.scrollHeight; inp.focus();
      });
      if (opts && opts.full) { o.classList.add('full'); box.classList.add('full'); }
      if (opts && opts.green) { granted_ = true; green(); }
      else if (known) type(boot.concat(['Saved credentials found ... OK']), unlock);
      else type(boot.concat(['> PASSWORD REQUIRED', '  The community kept a list of every guess they tried.', '  It is filed in Archive 7. Look for it in the lore.', '']), () => { form.hidden = false; inp.focus(); });
      const close = () => { open = false; try { camStop(); } catch (e) {} sfx('close', 0.4); o.remove(); document.removeEventListener('keydown', esc); if (opts && opts.full && !quiet) disconnected(); };
      const esc = e => { if (e.key === 'Escape' && !document.querySelector('.lbox')) close(); };
      o.addEventListener('click', e => { if (e.target === o || e.target.closest('.aeterm-x')) close(); });
      document.addEventListener('keydown', esc);
    }
    // JOIN AE SERVER: the same steps as in the game (server list, connecting, spinning globe, type apollo, boot, password)
    // like The Isle: a popup after you leave the server
    function disconnected() {
      if (document.querySelector('.aj-disc-pop')) return;
      const d = document.createElement('div'); d.className = 'aj-disc-pop';
      d.innerHTML = '<div class="aj-dlg"><b>Disconnected</b><p>You have been disconnected from the server.</p><div class="aj-btns one"><button type="button" class="aj-ok">OK</button></div></div>';
      document.body.appendChild(d); sfx('off', 0.3);
      const done = () => { sfx('click', 0.35); d.remove(); document.removeEventListener('keydown', k2, true); };
      const k2 = e => { if (e.key === 'Escape' || e.key === 'Enter') { e.stopPropagation(); e.preventDefault(); done(); } };
      d.querySelector('.aj-ok').addEventListener('click', done); document.addEventListener('keydown', k2, true); d.querySelector('.aj-ok').focus();
    }
    // scratched dark glass over the AE screens (drawn here, not taken from the game)
    function glass(cv) {
      if (!cv) return; const w = cv.width = Math.round(innerWidth * 0.75), h = cv.height = Math.round(innerHeight * 0.75), c = cv.getContext('2d');
      let sd = 683920; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 9; i++) { const x = r() * w, y = r() * h, R = (0.15 + r() * 0.35) * Math.max(w, h); const g = c.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, `rgba(150,150,155,${0.02 + r() * 0.03})`); g.addColorStop(1, 'rgba(150,150,155,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }
      c.lineCap = 'round';
      for (let i = 0; i < 48; i++) { const x = r() * w, y = r() * h, a = (r() < 0.6 ? -0.5 : 0.35) + (r() - 0.5) * 0.9, L = (0.02 + r() * r() * 0.3) * w;
        c.strokeStyle = `rgba(215,215,220,${0.03 + r() * 0.11})`; c.lineWidth = 0.4 + r() * (r() < 0.15 ? 2.2 : 0.9); c.beginPath(); c.moveTo(x, y);
        const cx = x + Math.cos(a) * L / 2 + (r() - 0.5) * 20, cy = y + Math.sin(a) * L / 2 + (r() - 0.5) * 20; c.quadraticCurveTo(cx, cy, x + Math.cos(a) * L, y + Math.sin(a) * L); c.stroke(); }
      for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(230,230,235,${0.05 + r() * 0.25})`; const s = r() < 0.9 ? 1 : 2 + r() * 2; c.fillRect(r() * w, r() * h, s, s); }
      const v = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)'); c.fillStyle = v; c.fillRect(0, 0, w, h);
    }
    function joinServer() {
      if (open || document.querySelector('.aejoin')) return;
      const j = document.createElement('div'); j.className = 'aejoin';
      const hx = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
      const SRV = 'Apollo Engineering Link Server';
      const LIST = [
        { n: SRV, p: '1/115', m: 'Survival Mode', map: 'Gateway', ping: 683, ok: true },
        { n: 'AE Research Outpost GW_H4', p: '115/115', m: 'Survival Mode', map: 'Gateway', ping: 94, full: true, err: 'Failed to join: the server is full.' },
        { n: 'Olympus Central Control', p: '3/115', m: 'Sandbox', map: 'Gateway', ping: 41, lock: true, olympus: true, err: 'Access denied. Clearance level 5 required. Your clearance: 3.' },
        { n: 'Tartarus Relay', p: '0/115', m: 'Survival Mode', map: '???', ping: 999, empty: true, err: 'Connection timed out.' }
      ];
      const fav = new Set(); let sel = -1;
      const SHIELD = '<svg viewBox="0 0 16 16" width="15" height="15"><path d="M8 1 14 3.5V8c0 3.5-2.6 5.8-6 7-3.4-1.2-6-3.5-6-7V3.5Z" fill="currentColor"/></svg>';
      j.innerHTML = `<div class="aj-list"><div class="aj-top">Official Network Status: <i>Online</i><br>Results: <span class="aj-cnt">4</span></div>
        <div class="aj-head"><span>${SHIELD}<svg viewBox="0 0 16 16" width="15" height="15"><rect x="3" y="7" width="10" height="7" fill="currentColor"/><path d="M5 7V5a3 3 0 0 1 6 0v2" stroke="currentColor" stroke-width="2" fill="none"/></svg></span><span>Name ▼</span><span>Players ▼</span><span>Game Mode</span><span>Map</span><span>Ping ▼</span></div>
        <div class="aj-main"><div class="aj-box"><div class="aj-rows"></div></div>
        <div class="aj-side"><div class="aj-opt">Options</div><input class="aj-filter" placeholder="Server name filter" aria-label="Server name filter">
          <label>Hide Full: <input type="checkbox" data-h="full"></label><label>Hide Empty: <input type="checkbox" data-h="empty"></label><label>Hide Password Protected: <input type="checkbox" data-h="lock"></label>
          <div class="aj-sess">Session Filter: <b>Official ▼</b></div><div class="aj-sep"></div>
          <div class="aj-sbtns"><button type="button" class="aj-go">Connect</button><button type="button" class="aj-fav">Favorite</button><button type="button" class="aj-disc">Discord</button></div></div></div>
        <div class="aj-foot"><button type="button" class="aj-back">Back</button><button type="button" class="aj-refresh">Refresh</button></div></div>`;
      document.body.appendChild(j); sfx('open', 0.4);
      let timers = [], stage = 'list', buf2 = '', tries = 0;
      const later = (f, ms) => timers.push(setTimeout(f, ms));
      const close = (disc) => { timers.forEach(clearTimeout); document.removeEventListener('keydown', key, true); j.remove(); if (disc) disconnected(); };
      const dialog = html => { const d = document.createElement('div'); d.className = 'aj-dlg'; d.innerHTML = html; (j.querySelector('.aj-box') || j.querySelector('.aj-list') || j).appendChild(d); return d; };
      const note = (title, msg) => { sfx('off', 0.25); const d = dialog(`<b>${hx(title)}</b><p>${hx(msg)}</p><div class="aj-btns one"><button type="button" class="aj-ok">OK</button></div>`); d.querySelector('.aj-ok').addEventListener('click', () => { sfx('click', 0.35); d.remove(); stage = 'list'; }); stage = 'note'; };
      const hide = () => Object.fromEntries([...j.querySelectorAll('[data-h]')].map(c => [c.dataset.h, c.checked]));
      function rows() {
        const h = hide(), f = j.querySelector('.aj-filter').value.trim().toLowerCase();
        const vis = LIST.map((s, i) => [s, i]).filter(([s]) => !(h.full && s.full) && !(h.empty && s.empty) && !(h.lock && s.lock) && (!f || s.n.toLowerCase().includes(f)));
        j.querySelector('.aj-cnt').textContent = vis.length;
        j.querySelector('.aj-rows').innerHTML = vis.map(([s, i]) => `<button type="button" class="aj-row${i === sel ? ' on' : ''}" data-i="${i}"><span>${fav.has(i) ? '★' : s.lock ? '<svg viewBox="0 0 16 16" width="15" height="15"><rect x="3" y="7" width="10" height="7" fill="currentColor"/><path d="M5 7V5a3 3 0 0 1 6 0v2" stroke="currentColor" stroke-width="2" fill="none"/></svg>' : SHIELD}</span><span>${hx(s.n)}</span><span>${s.p}</span><span>${s.m}</span><span>${s.map}</span><span>${s.ping}</span></button>`).join('') || '<div class="aj-none">No servers match the filter.</div>';
      }
      // like the game: opening the browser (and Refresh) first scans, with blue squares running left to right
      function scan(after) {
        stage = 'scan'; j.querySelector('.aj-cnt').textContent = '0'; j.querySelector('.aj-rows').innerHTML = '';
        const d = document.createElement('div'); d.className = 'aj-scan'; d.innerHTML = '<b>Scanning All Frequencies</b><div class="aj-sq">' + '<i></i>'.repeat(7) + '</div>';
        j.querySelector('.aj-box').appendChild(d);
        later(() => { d.remove(); if (after) after(); rows(); stage = 'list'; }, 2200 + Math.random() * 900);
      }
      scan();
      const pick = i => { sel = i; j.querySelectorAll('.aj-row').forEach(r => r.classList.toggle('on', +r.dataset.i === i)); };
      function tryJoin() {
        if (stage !== 'list') return; if (sel < 0) { note('No server selected', 'Select a server from the list first.'); return; }
        const s = LIST[sel]; sfx('press', 0.3);
        if (s.ok) { connecting(); return; }
        // clearance follows what the Archive Viewer shows: level 5 only with the AE interface switched on
        if (s.olympus && ls.get(AEK) === '1' && document.body.classList.contains('ae-theme')) {
          stage = 'connecting'; const d = dialog('<b>Clearance level 5 ... VERIFIED</b><div class="aj-sq"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>');
          later(() => { d.remove(); close(); term({ green: true, full: true, drive: 'O' }); }, 1600); return;
        }
        stage = 'connecting'; const d = dialog('<b>Connecting...</b><div class="aj-sq"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>');
        later(() => { d.remove(); stage = 'list'; note(s.n, s.err); }, s.empty ? 3200 : 1200);
      }
      j.querySelector('.aj-rows').addEventListener('click', e => { const r = e.target.closest('.aj-row'); if (!r || stage !== 'list') return; sfx('click', 0.3); pick(+r.dataset.i); });
      j.querySelector('.aj-rows').addEventListener('dblclick', e => { const r = e.target.closest('.aj-row'); if (!r || stage !== 'list') return; pick(+r.dataset.i); tryJoin(); });
      j.querySelector('.aj-go').addEventListener('click', tryJoin);
      j.querySelector('.aj-fav').addEventListener('click', () => { if (stage !== 'list') return; if (sel < 0) { note('No server selected', 'Select a server from the list first.'); return; } sfx('click', 0.35); fav.has(sel) ? fav.delete(sel) : fav.add(sel); rows(); });
      j.querySelector('.aj-disc').addEventListener('click', () => { if (stage !== 'list') return; note('Discord', sel < 0 ? 'Select a server from the list first.' : 'This server has no Discord link. Apollo Engineering does not do community.'); });
      j.querySelectorAll('[data-h]').forEach(c => c.addEventListener('change', () => { sfx('click', 0.3); rows(); }));
      j.querySelector('.aj-filter').addEventListener('input', rows);
      j.querySelector('.aj-back').addEventListener('click', () => { sfx('cancel', 0.25); close(); });
      j.querySelector('.aj-refresh').addEventListener('click', () => { if (stage !== 'list') return; sfx('click', 0.35); scan(() => LIST.forEach(s => { if (s.ping < 900) s.ping = Math.max(5, s.ping + Math.round(Math.random() * 20 - 10)); })); });
      function connecting() {
        stage = 'connecting'; dialog('<b>Connecting...</b><div class="aj-sq"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>');
        later(loading, 1800);
      }
      function loading() {
        stage = 'loading'; buf2 = '';
        j.innerHTML = '<div class="aj-load"><canvas class="aj-glass"></canvas><div class="aj-corner">Apollo Engineering<br>Link System.683920</div><pre class="aj-boot"></pre><div class="aj-globe"></div><div class="aj-msg">Connecting to the server <span class="aj-ell"></span></div><input class="aj-key" aria-label="Keyboard" autocomplete="off" autocapitalize="off" spellcheck="false"><div class="aj-tap">tap the screen to type</div></div>';
        load('page-lore.json').then(d => { const g = j.querySelector('.aj-globe'); const src = CPACK ? d && d.aeGlobe : 'img/ae-globe.webp'; if (g && src) g.style.backgroundImage = `url("${src}")`; });
        glass(j.querySelector('.aj-glass'));
        const k = j.querySelector('.aj-key'); k.focus();
        j.querySelector('.aj-load').addEventListener('click', e => { if (stage === 'loading' && !e.target.closest('.aj-pw')) k.focus(); else if (stage === 'pw') { const pi = j.querySelector('.aj-pw input'); if (pi && e.target !== pi) pi.focus(); } });
        k.addEventListener('input', () => { const v = k.value.toLowerCase(); k.value = ''; for (const ch of v) typed(ch); });
        // like in the game you only have a short time before it loads you in
        // like in the game: about 20 s on the globe, then the server kicks you (it runs on a whitelist)
        later(() => { if (stage === 'loading') kick('Access Denied. This server operates on a whitelist and the provided SteamID<br>7656119&#8226;&#8226;&#8226;&#8226;&#8226;&#8226;&#8226;&#8226;&#8226;&#8226; is not included.'); }, 20000);
      }
      // the "Client Disconnected" box, with the reason the server gives
      function kick(why) {
        stage = 'done'; const kk = j.querySelector('.aj-key'); if (kk) { kk.blur(); kk.remove(); } const tp = j.querySelector('.aj-tap'); if (tp) tp.remove();
          sfx('off', 0.3); const dc = document.createElement('div'); dc.className = 'aj-dc';
          dc.innerHTML = '<div class="aj-dc-box"><svg class="aj-dc-ic" viewBox="0 0 100 90" aria-hidden="true"><path d="M50 7 L94 83 H6 Z" fill="none" stroke="currentColor" stroke-width="7" stroke-linejoin="round"/><path d="M50 32 V58" stroke="currentColor" stroke-width="9" stroke-linecap="round"/><circle cx="50" cy="71" r="5" fill="currentColor"/></svg><h3>Client Disconnected</h3><p>' + why + '</p><button type="button" class="aj-dc-x">Close</button></div>';
          j.querySelector('.aj-load').appendChild(dc); const bx = dc.querySelector('.aj-dc-x'); later(() => bx.focus(), 1500); /* not at once: an Enter from typing would close the box unseen */ bx.addEventListener('click', e => { e.stopPropagation(); sfx('click', 0.4); close(); });
      }
      function typed(ch) {
        if (stage !== 'loading') return; sfx('type', 0.2);
        buf2 = (buf2 + ch).slice(-6); if (buf2 === 'apollo') boot();
      }
      function boot() {
        stage = 'boot'; const pre = j.querySelector('.aj-boot'); const kk = j.querySelector('.aj-key'); if (kk) { kk.blur(); kk.remove(); } const tp = j.querySelector('.aj-tap'); if (tp) tp.remove();
        const bar = '<span class="aj-br">[</span><span class="aj-bar"></span><span class="aj-br">]</span>', OK = '<b>[OK]</b>';
        // the same lines as the game, with its overprint (the [OK] lands on top of 100%)
        const L = ['Initializing Apollo Terminal System... ' + OK, OK, 'Loading modules: ' + bar + ' <b>100%</b><b class="aj-ov">[OK]</b>', 'Loading modules: ' + bar + ' <b>100%</b><b class="aj-ov">[OK]</b>', 'Loading modules: ' + bar + ' <b>100%</b>', 'Loading modules: ' + bar + ' <b>100%</b>', OK,
          'Performing system checks... ' + OK, 'CPU: ' + OK, 'Memory: ' + OK, 'Storage: ' + OK, 'Network: ' + OK, '', 'Starting services...', 'User Authentication: ' + OK, 'Directory Services: ' + OK, 'Command Processor: ' + OK, 'Logging Service: ' + OK];
        let i = 0; const step = () => { if (!j.isConnected) return; if (i < L.length) { pre.insertAdjacentHTML('beforeend', L[i++] + '\n'); if (L[i - 1]) sfx('type', 0.15); later(step, 110); } else later(askPw, 900); }; step();
      }
      function askPw() {
        stage = 'pw'; j.querySelector('.aj-boot').textContent = ''; j.querySelector('.aj-load').classList.add('pw');
        const f = document.createElement('form'); f.className = 'aj-pw'; f.setAttribute('autocomplete', 'off');
        f.innerHTML = '<label>Please enter your password to continue.</label><input type="password" placeholder="enter password" spellcheck="false" autocapitalize="off" aria-label="Password"><div class="aj-err"></div>';
        j.querySelector('.aj-load').appendChild(f);
        const pi = f.querySelector('input'), er = f.querySelector('.aj-err'); pi.focus();
        // like in the game: a random 20 to 30 s for the password, typing does not stop the clock
        later(() => { if (stage === 'pw') { pi.blur(); f.remove(); hb.remove(); kick('Connection timed out. The password was not accepted in time, so the server closed the session.'); } }, 20000 + Math.random() * 10000);
        // hints: a separate box away from the password. Two per connection, 5 s each, then quiet until the player connects again
        const hb = document.createElement('div'); hb.className = 'aj-hint'; hb.setAttribute('role', 'status'); j.querySelector('.aj-load').appendChild(hb);
        const HINTS = ['The community kept a list of every guess. Find Archive 7 in the lore.', 'Open the Archive 7 document. One entry in the list of guesses is damaged.'];
        let hintT = 0;
        const hint = n => { hb.innerHTML = `<b>HINT ${n}/${HINTS.length}</b>${hx(HINTS[n - 1])}`; hb.classList.add('on'); clearTimeout(hintT); hintT = setTimeout(() => hb.classList.remove('on'), 5000); };
        pi.addEventListener('keydown', e => { if (!e.repeat && (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Enter')) sfx('type', 0.25); });
        f.addEventListener('submit', ev => {
          ev.preventDefault(); const v = pi.value.trim().toLowerCase().replace(/\s+/g, ' '); pi.value = ''; if (!v) return;
          if (v === dec(P)) {
            stage = 'in'; hb.classList.remove('on'); sfx('press', 0.35); er.textContent = ''; f.classList.add('ok');
            const first = ls.get(AEK) !== '1'; ls.set(AEK, '1'); setTimeout(refreshSheet, 0); if (tbtn) tbtn.hidden = false;
            later(() => { close(); term({ green: true, full: true, first }); if (first) setTimeout(() => setTheme(true), 800); }, 700);
          } else {
            const n = ++tries; sfx('off', 0.3); const g = guessOf(v); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake');
            // like the game: just the red error. A known community guess gets its reaction from the 4th try on
            er.textContent = 'ERROR: Incorrect Password' + (n >= 4 && g ? '\n' + guessMsg(v, g).split('\n')[0] : '');
            if (n === 4 || n === 8) hint(n / 4);
          }
        });
      }
      const key = e => {
        if (e.key === 'Escape') { e.stopPropagation(); const d = j.querySelector('.aj-dlg'); if (stage === 'note' && d) { d.remove(); stage = 'list'; return; } close(['loading', 'boot', 'pw', 'done'].includes(stage)); return; }
        if (stage === 'loading' && e.key.length === 1 && e.target !== j.querySelector('.aj-key')) typed(e.key.toLowerCase());
      };
      document.addEventListener('keydown', key, true);
    }
    document.addEventListener('click', e => { if (e.target.closest('.ae-join')) joinServer(); });
  })();

  route();
})();
