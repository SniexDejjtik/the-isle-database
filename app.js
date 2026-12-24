/* Evrima Database: static site, hash routing, data from data/*.json */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const app = $('#app');
  const cache = {};
  // concept art: GitHub Pages / local use the image files; the Claude copy has a file limit, so there the images come packed in one JSON file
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
    load('species-' + id + '.json').then(s => { if (s && s.img) { const im = new Image(); im.decoding = 'async'; im.src = s.img.replace('.webp', '-adult.webp'); } }).catch(() => {});
  }
  const warmFrom = (e) => { const a = e.target.closest && e.target.closest('a[href^="#/dino/"]'); if (a) warm(a.getAttribute('href').split('/')[2]); };
  ['mouseover', 'touchstart', 'focusin'].forEach(ev => document.addEventListener(ev, warmFrom, { passive: true }));
  // after the first page is shown, quietly fetch every species file one by one so later pages open at once
  function warmAll() {
    load('species.json').then(list => {
      const ids = (Array.isArray(list) ? list : list.species || []).map(s => s.id);
      const idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
      const next = () => { const id = ids.shift(); if (!id) return; const had = warmed[id]; warm(id); if (had) return next(); load('species-' + id + '.json').catch(() => {}).then(() => idle(next)); };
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
  const DATA_V = '202612240357'; // bumped on every update so browsers don't show old data
  const load = (f) => cache[f] || (cache[f] = fetch('data/' + f + '?v=' + DATA_V).then(r => {
    if (!r.ok) throw new Error(f + ' ' + r.status);
    return r.json();
  }));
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
    h += `<div class="tbl"><table id="${id}"${head && head.length > 12 ? ' class="dense"' : ''}>`;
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
      basic: /^(growth|stage)|\bhp\b|weight|attack power|^sprint|bite/i,
      mid: /^(growth|stage)|\bhp\b|weight|attack power|^sprint|bite|stamina|^walk|^trot|fast swim|oxygen|night vision|body scale/i,
    };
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
  function blocks(list, opts = {}) {
    let h = '';
    let inList = false;
    const closeList = () => { if (inList) { h += '</ul>'; inList = false; } };
    list.forEach((b, i) => {
      const anchor = `id="b${i}"`;
      if (b.type === 'h') {
        closeList();
        h += b.level === 3 ? `<h3 ${anchor}>${esc(b.text)}</h3>` : `<h2 ${anchor}>${esc(b.text)}</h2>`;
      } else if (b.type === 'p') {
        const t = b.text;
        if (/^\s*•/.test(t)) {
          if (!inList) { h += '<ul class="bul">'; inList = true; }
          const sub = /^\s{2,}•/.test(t);
          h += `<li ${anchor}${sub ? ' style="margin-left:18px;list-style:circle"' : ''}>${esc(t.replace(/^\s*•\s*/, ''))}</li>`;
          return;
        }
        closeList();
        if (t.startsWith('Made by')) return;
        const short = t.length < 60 && !/[.:]$/.test(t) && !/^\d/.test(t.trim()) ? true : /^\d+(\.\d+)*\.? [A-Z]/.test(t) && t.length < 80;
        if (short) h += `<h3 ${anchor}>${esc(t.replace(/^📖\s*/, ''))}</h3>`;
        else h += `<p ${anchor} class="${opts.noteClass || ''}">${esc(t)}</p>`;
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
      } else if (b.type === 'aehint') { closeList(); h += `<div class="aehint"><div class="aehint-k">${esc(b.label)}</div><div class="aehint-t">${esc(b.text)}${b.link ? `<a class="aehint-l" href="${esc(b.link.u)}" target="_blank" rel="noopener">▶ ${esc(b.link.t)}</a>` : ''}</div><div class="aehint-s">${iconize(esc(b.status))}</div></div>`;
      } else if (b.type === 'infobox') {
        closeList();
        h += `<aside ${anchor} class="aebox"><div class="aebox-bar"><b>AE</b><span>${esc(b.title)}</span>${b.code ? `<i>${esc(b.code)}</i>` : ''}</div><a href="${esc(b.img)}" data-lbox class="aebox-img"><img src="${esc(b.img)}" alt="${esc(b.cap)}" loading="lazy"></a><div class="aebox-cap">${esc(b.cap)}</div><dl>${b.rows.map(r => `<dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl></aside>`;
      } else if (b.type === 'gallery') {
        closeList();
        h += `<div ${anchor} class="gal${b.items.some(it => it.href) ? ' wide' : ''}">${b.items.map(it => `<figure class="gal-i">${it.href ? `<a href="${esc(it.href === 'self' ? it.src : it.href)}" data-lbox>` : ''}<img src="${CPACK && it.src.startsWith('img/concept/') ? '' : esc(it.src)}"${it.src.startsWith('img/concept/') ? ` data-concept="${esc(it.src.split('/').pop().slice(0, -5))}"` : ''} alt="${esc(it.name)}" loading="lazy">${it.href ? '</a>' : ''}<figcaption>${esc(it.name)}</figcaption></figure>`).join('')}</div>${b.note ? `<p class="note">${esc(b.note)}</p>` : ''}`;
      }
    });
    closeList();
    return h;
  }

  // ------------------------------------------------------------------ nav
  function setActive() {
    const hash = location.hash || '#/';
    document.querySelectorAll('.side a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === hash.split('?')[0]));
    const on = document.querySelector('.side a.on');
    if (on && on.closest('.nav-sub')) { on.closest('.nav-sub').open = true; $('#navDinoTree').open = true; }
    $('#side').classList.remove('open');
  }
  $('#menuBtn').addEventListener('click', () => $('#side').classList.toggle('open'));

  window.SPDIET = {};
  load('species.json').then(d => {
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
    'page/mutations': [['MUT-01-733', 'Reabsorption first appears in AE\'s own records: a memo for Kentrosaurus 0.2.2, file USGX-7574-C368. In the lore, mutations are injected, not random.']],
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
    const hero = app.querySelector('.dhero');
    if (key.startsWith('dino/') && hero) { const after = hero.nextElementSibling && hero.nextElementSibling.matches('.dstats, .tiles, .dtiles') ? hero.nextElementSibling : hero; after.after(box); }
    else if (heads.length >= 2) { const i = 1 + seed % Math.max(1, heads.length - 1); heads[Math.min(i, heads.length - 1)].before(box); }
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
    app.classList.remove('wide');
    window.scrollTo(0, 0);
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
    p.then(html => {
      app.innerHTML = iconize(html);
      wireTables(app);
      wireMapZoom(app);
      fillConcept(app);
      placeUV(parts);
      if (app._after) { const f = app._after; app._after = null; f(); }
      if (!route._warm) { route._warm = 1; setTimeout(warmAll, 1500); }
      const b = params.get('b');
      if (b) { const el = document.getElementById('b' + b); if (el) { el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); el.classList.add('hl'); } }
    }).catch(err => { app.innerHTML = `<h1>Could not load</h1><p class="note">${esc(err.message)}</p>`; });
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
      </div></div>`;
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
    return WSWITCH() + DIETS.map(([k, label]) => {
      const l = list.filter(s => dietOf(s) === k);
      if (!l.length) return '';
      return `<div class="diet-head" style="--c:${dietColor(k)}"><h2>${label}</h2><span>${l.length} species</span></div><div class="grid">${l.map(speciesCard).join('')}</div>`;
    }).join('');
  }

  // ------------------------------------------------------------------ home
  function home() {
    return load('species.json').then(d => {
      const n = d.species.length, pl = d.species.filter(s => s.playable).length;
      app._after = () => wireCards(app);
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
      <div class="links-grid">
        <a href="#/compare"><b>Compare stats</b><span>Every species side by side, split by diet.</span></a>
        <a href="#/page/aging"><b>Elder aging</b><span>When Prime and Frail elders lose stats after 100 %.</span></a>
        <a href="#/page/mutations"><b>Mutations</b><span>All 41 mutations with every entomb level.</span></a>
        <a href="#/page/special"><b>Hidden &amp; unused</b><span>Unreleased species, disabled systems, server tests.</span></a>
      </div>
      <p class="note" style="margin-top:18px">Tap a card to open the full page. The arrow (or a right click on a computer) turns the card over to show the stats.</p>
      ${dietSections(d.species.filter(s => s.playable))}`;
    });
  }

  // ------------------------------------------------------------------ dinosaur list
  function dinos() {
    return load('species.json').then(d => {
      app._after = () => wireCards(app);
      return `<h1>All dinosaurs</h1><p class="sub">${d.species.length} species from the game files. Click a card for the full page. Right-click or the strip on the edge flips it to the stats.</p>${dietSections(d.species)}`;
    });
  }

  // ------------------------------------------------------------------ compare
  function compare() {
    return load('species.json').then(d => {
      const head = d.glanceHead.filter(h => h !== 'Diet');
      const SHORT = { 'HP / Weight / Blood adult': 'HP adult', 'HP Prime 100 %': 'HP Prime', 'HP Frail 100 %': 'HP Frail', 'Fast swim': 'Swim', 'Stamina use sprint': 'Sprint cost', 'Health regen': 'HP regen', 'Natural bleed resist (community data)': 'Bleed resist' };
      app.classList.add('wide');
      const ids = Object.fromEntries(d.species.map(s => [s.name, s.id]));
      const rowsFor = (k) => d.species.filter(s => k === 'all' || dietOf(s) === k);
      const render = (k) => {
        const groups = k === 'all' ? DIETS.map(x => x[0]) : [k];
        let body = '';
        groups.forEach(gk => {
          const l = rowsFor(gk);
          if (!l.length) return;
          if (k === 'all') body += `<tr class="grp" style="--c:${dietColor(gk)}"><td colspan="${head.length}">${DIETS.find(x => x[0] === gk)[1]}</td></tr>`;
          body += l.map(s => '<tr>' + head.map((hh, i) => i === 0 ? `<td><a href="#/dino/${s.id}">${esc(s.name)}</a></td>` : cell(s.glance[hh] || '')).join('') + '</tr>').join('');
        });
        $('#cmp').innerHTML = `<div class="tbl"><table id="cmpT" class="compact"><thead><tr>${head.map((hh, i) => `<th data-col="${i}" title="${esc(hh)}"${i > 0 && hh !== 'Strongest hit' && !/bleed/i.test(hh) ? ' class="num"' : ''}>${esc(SHORT[hh] || hh)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`;
        wireTables($('#cmp'));
      };
      app._after = () => {
        app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
          app.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('on', x === b));
          render(b.dataset.tab);
        });
        render('all');
      };
      return `<h1>Compare stats</h1><p class="sub">Adult = 75 % growth. Speeds in km/h, HP in kg. Pick a diet to sort within it; click a column name to sort.</p>
        <div class="tabs"><button class="on" data-tab="all">All</button>${DIETS.map(([k, l]) => `<button data-tab="${k}" style="--c:${dietColor(k)}">${l}</button>`).join('')}</div>
        <div id="cmp"></div>`;
    });
  }

  // ------------------------------------------------------------------ dinosaur page
  const AGE = { prime: { hold: .30, dec: .35, hp: .9, sprint: .9, attack: .95, stamina: .85 }, frail: { hold: .20, dec: .25, hp: .8, sprint: .85, attack: .9, stamina: .8 } };
  const parseHM = (s) => { const m = /(?:(\d+)h)?\s*(?:(\d+)m)?/.exec(s || ''); return m ? (+(m[1] || 0)) * 60 + (+(m[2] || 0)) : 0; };

  function dino(id) {
    return Promise.all([load('species-' + id + '.json'), load('diet.json')]).then(([s, dj]) => { DJ = dj;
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
      if (hasGraphs) h += `<h2>Stats at this growth</h2><div class="panel statpanel"><div class="gstats" id="gstats"></div></div>`;
      h += simpleView(s, gs);
      const CEXTRA = { maiasaura: ['troodon'] };
      if (CONCEPT.has(s.id)) { const src = `img/concept/${cid(s.id)}.webp`; h += `<details class="cdet"><summary><span>Concept art</span><i>Click to show</i></summary><figure class="concept"><a href="${src}" data-lbox><img src="${CPACK ? '' : `img/concept/t/${cid(s.id)}.webp`}" data-concept="${cid(s.id)}" alt="${esc(s.name)} concept art" loading="lazy"></a><figcaption>Official concept art by Tapwing for Afterthought. © Afterthought. Click to see it bigger. More on the <a href="#/page/concept">Concept art</a> page.</figcaption></figure>`; (CEXTRA[s.id] || []).forEach(n => { h += `<figure class="concept"><a href="img/concept/${n}.webp" data-lbox><img src="${CPACK ? '' : `img/concept/t/${n}.webp`}" data-concept="${n}" alt="${esc(s.name)} concept art" loading="lazy"></a></figure>`; }); h += `</details>`; }
      h += `<div class="adv-only">`;
      if (hasGraphs) h += `<div class="dtabs" role="tablist"><button data-tab="ov" class="${dinoTab === 'ov' ? 'on' : ''}">Overview</button><button data-tab="gr" class="${dinoTab === 'gr' ? 'on' : ''}">Graphs</button></div>`;
      h += `<div id="tab-ov"${hasGraphs && dinoTab === 'gr' ? ' hidden' : ''}>`;
      // growth slider

      // sheet blocks
      const bl = s.blocks.filter((b, i) => !(i < 2 && b.type === 'p'));
      h += blocks(bl);

      // details table
      const dk = Object.keys(det).filter(k => k !== 'Species' && det[k] !== '');
      if (dk.length) {
        h += `<h2>Breeding, survival and combat details</h2><details class="more"><summary>${dk.length} values</summary>` + table({ head: ['Value', 'Amount'], rows: dk.map(k => [k, det[k]]) }) + '</details>';
      }

      // full growth tables
      if (gs.head && gs.base) {
        h += `<h2>Every 1 % of growth</h2><details class="more"><summary>Show full tables (1 to 75 %, Prime and Frail 76 to 100 %)</summary>
          <h3>Growth 1 to 75 %</h3>${table({ head: gs.head, rows: gs.base })}
          ${gs.prime ? `<h3>Elder Prime 75 to 100 %</h3>${table({ head: gs.head, rows: gs.prime })}` : ''}
          ${gs.frail ? `<h3>Elder Frail 75 to 100 %</h3>${table({ head: gs.head, rows: gs.frail })}` : ''}
          </details>`;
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
        if (hasGraphs) { wireSlider(gs, s.aging); wireSil(s.id); if (s.playable) wirePic(); }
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
      h += `<div class="panel scard"><h3>Growth stages</h3><table class="stbl"><thead><tr><th>Stage</th><th>Growth</th><th>Weight (kg)</th><th>HP</th><th>Sprint (km/h)</th><th>Bite force</th></tr></thead><tbody>${rowsHtml}</tbody></table>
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
      el.addEventListener('mousemove', move);
      el.addEventListener('touchstart', e => move(e.touches[0]), { passive: true });
      el.addEventListener('touchmove', e => move(e.touches[0]), { passive: true });
      el.addEventListener('mouseleave', () => g[gk].forEach(c => c.hide()));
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
    let out = `<p class="note">Each line shows how a stat grows from hatchling to 100 %. Up to 75 % every dinosaur is the same; after that the line splits into <b style="color:${C_PRIME}">Prime</b> and <b style="color:${C_FRAIL}">Frail</b> elders. Move the mouse over any chart: a line follows it on every chart at once, so you can read all stats for the same growth stage.</p>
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
    const preStages = () => (window.requestIdleCallback || setTimeout)(() => ['young', 'mid'].forEach(st => { const p = new Image(); p.src = `${base}-${st}.webp`; }));
    if (img.complete) preStages(); else img.addEventListener('load', preStages, { once: true });
    let cur = 'adult';
    const upd = () => {
      const v = +gr.value, st = v < 25 ? 'young' : v < 75 ? 'mid' : 'adult';
      if (lbl) lbl.textContent = v < 25 ? 'Hatchling / juvenile' : v < 75 ? 'Sub adult' : v > 75 ? 'Elder' : 'Adult';
      if (st === cur) return; cur = st;
      // missing stage photo: keep the adult one instead of a broken or wrong picture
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
  function mutationsPage(p) {
    const t = p.blocks.find(b => b.type === 'table');
    const note = p.blocks.find(b => b.type === 'p');
    const head = t.head;
    const idx = (n) => head.indexOf(n);
    const TYPES = [['Generic', 'Everyone', 'var(--accent)'], ['Carnivore', 'Carnivores', 'var(--carn)'], ['Herbivore', 'Herbivores', 'var(--herb)'],
      ['GenericExceptional', 'Special (everyone)', 'var(--warn)'], ['CarnivoreExceptional', 'Special (carnivores)', 'var(--carn)'], ['HerbivoreExceptional', 'Special (herbivores)', 'var(--herb)']];
    const pretty = (v, desc) => {
      const n = num(v);
      if (!isFinite(n)) return esc(v);
      if (/no value/i.test(desc)) return '';
      if (n <= 1 && !/vision at night|Recover a small amount of water/i.test(desc)) return fmt(n * 100, 0) + ' %';
      return /group size/i.test(desc) ? 'x' + fmt(n, 1) : fmt(n, 1);
    };
    let h = `<h1>Mutations</h1><p class="sub">All ${t.rows.length} mutations from the server's mutation list. Base = first life, Entomb 1 and 2 = after each entombed life.</p>`;
    TYPES.forEach(([key, label, color]) => {
      const list = t.rows.filter(r => r[idx('Type')] === key);
      if (!list.length) return;
      h += `<div class="diet-head" style="--c:${color}"><h2>${label}</h2><span>${list.length}</span></div><div class="mut-grid">`;
      h += list.map(r => {
        const name = r[0], desc = r[idx('Description (game text)')] || '';
        const vals = [r[idx('Base')], r[idx('Entomb 1')], r[idx('Entomb 2')]];
        const noVal = /no value/i.test(desc);
        const hidden = /^NHJ/.test(name);
        const mx = Math.max(...vals.map(num).filter(isFinite), 0.0001);
        const cleanDesc = desc.replace(/,?\s*no value\s*$/i, '');
        return `<div class="mut" style="--c:${color}"><h4>${esc(name)}</h4>
          ${hidden ? '<span class="chip ghost">Hidden, likely an event mutation</span>' : ''}
          <p>${esc(cleanDesc)}</p>
          ${noVal ? '<div class="flag">On / off, no value</div>' : `<div class="mut-vals">${['Base', 'Entomb 1', 'Entomb 2'].map((l, i) => `<div><span>${l}</span><b>${pretty(vals[i], desc)}</b><i style="--w:${(100 * num(vals[i]) / mx).toFixed(0)}%"></i></div>`).join('')}</div>`}
        </div>`;
      }).join('') + '</div>';
    });
    if (note) h += `<p class="note" style="margin-top:20px">${esc(note.text)}</p>`;
    return h;
  }

  function lungsWidget() {
    return `<div class="panel lungs">
      <div class="lungs-top"><h3>${hexIcon('bubble')}Stamina regen thresholds</h3>
        <div class="seg" id="lseg"><button data-l="0" class="on">Without</button><button data-l="5">Lungs</button><button data-l="10">Entomb 1</button><button data-l="15">Entomb 2</button></div></div>
      <p class="note">Your stamina only regenerates while trotting when it is above the trot line, and while walking when it is above the walk line. Multichambered Lungs lowers both lines by 5 points, Entomb 1 by 10 and Entomb 2 by 15 (values from the game files, base level tested on our server with an adult Allosaurus). Unlock: burn 6 to 8 full stamina bars.</p>
      <div class="footviz">
        <div class="stfoot" id="foot"><div class="stfoot-fill"></div>
          <div class="fline" data-base="60"><span class="fl-pct"></span><span class="fl-txt">regens while <b>trotting</b></span></div>
          <div class="fline low" data-base="20"><span class="fl-pct"></span><span class="fl-txt">regens while <b>walking</b></span></div>
        </div>
        <div class="gstats stfoot-vals" id="lvals"></div>
      </div>
    </div>`;
  }
  function wireLungs() {
    const seg = $('#lseg'); if (!seg) return;
    const render = (cut) => {
      seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.l === cut));
      document.querySelectorAll('#foot .fline').forEach(m => { const v = +m.dataset.base - cut; m.style.bottom = v + '%'; m.querySelector('.fl-pct').textContent = v + ' %'; });
      const t = 60 - cut, w = 20 - cut;
      $('#foot').style.setProperty('--t', t + '%'); $('#foot').style.setProperty('--w', w + '%');
      $('#lvals').innerHTML = `<div><span>Trot line (adult, 1,000 stamina)</span><b>${t} % = ${t * 10}</b></div><div><span>Walk line (adult)</span><b>${w} % = ${w * 10}</b></div>`;
    };
    seg.querySelectorAll('button').forEach(b => b.addEventListener('click', () => render(+b.dataset.l)));
    render(0);
  }


  // Preferred food per species, as the in-game Status Report shows it (α / β / γ nutrient sources).
  // The game builds these lists in code, so they are collected from the Status Report screen.
  let DJ = { diet: {}, names: {} };  // data/diet.json: food per nutrient for each species
  const dietSrc = id => id === 'allosaurus' ? 'our in-game Status Report screenshot' : 'Evrima Quick Guide (evrimaquickguide.com), checked by our data validator';
  const dietName = k => DJ.names[k] || k;
  const NUT = { a: ['α', 'Alpha', 'alpha'], b: ['β', 'Beta', 'beta'], g: ['γ', 'Gamma', 'gamma'] };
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
    ['buildings', 'Buildings and bridges', 'img', 1], ['dome', 'Dome', 'img', 1], ['tunnels', 'Tunnels', 'img', 1],
    ['zones', 'Migration zones (A to L)', 'svg', 1], ['feeder', 'Swamp food spawners', 'svg', 0], ['sanct', 'Sanctuaries', 'svg', 1],
    ['mud', 'Mud wallows', 'mk', 1], ['salt', 'Salt licks', 'mk', 1], ['names', 'Location names', 'mk', 1]];
  function mapPage() {
    return Promise.all([load('map.json'), load('map-tiles.json').catch(() => ({}))]).then(([m, tl]) => {
      app._after = () => wireMap(m, tl);
      const poly = (z, cls) => `<polygon class="${cls}" points="${z.poly.map(p => p.join(',')).join(' ')}"/>`;
      const svg = `<svg class="mp-svg" viewBox="0 0 4065 4065" preserveAspectRatio="none">
        <g data-l="zones">${m.zones.filter(z => z.kind === 'main').map(z => poly(z, 'zm')).join('')}</g>
        <g data-l="feeder" hidden>${m.zones.filter(z => z.kind === 'feeder').map(z => poly(z, 'zf')).join('')}</g>
        <g data-l="sanct">${m.zones.filter(z => z.kind === 'sanctuary').map(z => poly(z, 'zs')).join('')}</g></svg>`;
      const mk = (x, y, cls, t, l) => `<span class="pin ${cls}" data-l="${l}" style="left:${x / 40.65}%;top:${y / 40.65}%" title="${esc(t)}"></span>`;
      const marks = m.zones.filter(z => z.kind === 'main').map(z => `<span class="pin pin-z" data-l="zones" style="left:${z.c[0] / 40.65}%;top:${z.c[1] / 40.65}%">${esc(z.label)}</span>`).join('')
        + m.zones.filter(z => z.kind === 'sanctuary').map(z => mk(z.c[0], z.c[1], 'pin-s', 'Sanctuary', 'sanct')).join('')
        + m.mud.map(p => mk(p[0], p[1], 'pin-mud', 'Mud wallow', 'mud')).join('')
        + m.salt.map(p => mk(p[0], p[1], 'pin-salt', 'Salt lick', 'salt')).join('')
        + m.zones.filter(z => z.title && (z.kind === 'main' || z.kind === 'sanctuary')).map(z => `<span class="pin pin-name ${z.kind === 'sanctuary' ? 'pn-s' : 'pn-z'}${z.label === 'E' ? ' pn-l' : z.label === 'B' ? ' pn-r' : /Highlands|WestCoast/.test(z.name) ? ' pn-sl' : ''}" data-l="names" style="left:${z.c[0] / 40.65}%;top:${z.c[1] / 40.65}%">${esc(z.title)}</span>`).join('');
      const imgs = MAPL.filter(l => l[2] === 'img').map(l => `<img class="mp-l" data-l="${l[0]}" data-src="img/map/${l[0]}.webp" alt=""${l[3] ? '' : ' hidden'}><div class="mp-t" data-l="${l[0]}" data-t="${l[0]}"${l[3] ? '' : ' hidden'}></div>`).join('');
      return `<div class="mp-page">
          <div class="mp" id="mp"><div class="mp-in" id="mpIn"><img class="mp-base" src="img/map/base.webp" data-hi="img/map/base-hi.webp" alt="Gateway terrain"><div class="mp-t" data-t="base"></div>${imgs}${svg}<div class="mp-mk">${marks}</div></div>
            <div class="mz-ctl"><button data-z="in" aria-label="Zoom in">+</button><button data-z="out" aria-label="Zoom out">−</button><button data-z="reset" aria-label="Reset view">⟲</button></div>
            <div class="mp-xy" id="mpXY">Lat – · Long –</div></div>
          <div class="mp-side" id="mpSide"><button class="mp-hd" id="mpHd" aria-expanded="true"><b>Gateway map</b><span>Layers</span></button>
            <div class="mp-body"><form class="mp-go" id="mpGo" autocomplete="off"><b>Find a spot</b><div class="mp-gorow"><input id="mpLat" placeholder="Lat (Y)" aria-label="Latitude"><input id="mpLong" placeholder="Long (X)" aria-label="Longitude"><button type="submit">Go</button></div><span class="note">Paste your location as the game copies it (e.g. 282,500.966, 38,562.604, 20,320.89) or type Lat and Long from the teleport panel. Short values like 172.5 are read as thousands.</span></form>${MAPL.map(l => `<label class="mp-tg"><input type="checkbox" data-l="${l[0]}"${l[3] ? ' checked' : ''}><i class="lgi lgi-${l[0]}"></i>${esc(l[1])}</label>`).join('')}
            <p class="note">Built from the game files (0.22.198). Scroll or pinch to zoom, drag to move. Click the map to copy Lat / Long for the spectator teleport panel (Latitude = Y, Longitude = X); the teleport puts you on the ground below that spot.</p>
            <p class="note">Swamp food spawners are 4 extra plant spawn areas around the Swamps zone F (EPS_Swamp0_AdvancedFoodSpawner1 to 4 in the map file). In our server logs a migration was never sent to them.</p>
            <p class="note">Mud wallows and salt licks are the placed objects from the map file. Vegetation shows where the map file places trees.</p></div></div>
        </div>`;
    });
  }
  function wireMap(m, tl) {
    const box = $('#mp'), inn = $('#mpIn'), xy = $('#mpXY'), base = inn.querySelector('.mp-base');
    let s = 1, x = 0, y = 0, hi = false;
    const loadL = el => { if (el.dataset.src && !el.src) el.src = el.dataset.src; };
    inn.querySelectorAll('img.mp-l:not([hidden])').forEach(loadL);
    const D = () => Math.min(box.clientWidth, box.clientHeight);
    const fit = (v, size, view) => size <= view ? (view - size) / 2 : Math.min(0, Math.max(view - size, v));
    const apply = () => {
      const w = box.clientWidth, h = box.clientHeight, d = D();
      inn.style.width = inn.style.height = d + 'px';
      x = fit(x, d * s, w); y = fit(y, d * s, h);
      inn.style.transform = `translate(${x}px,${y}px) scale(${s})`; inn.style.setProperty('--s', s);
      box.classList.toggle('zoomed', s > 1.001);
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
          const im = document.createElement('img'); im.src = `img/map/t/${k}/${id}.webp`; im.alt = '';
          im.style.cssText = `left:${tx * TS / TN * 100}%;top:${ty * TS / TN * 100}%;width:${TS / TN * 100}%;height:${TS / TN * 100}%`;
          o.el.appendChild(im);
        }
      });
    };
    const zoomAt = (f, cx, cy) => { const ns = Math.min(Math.max(2, 8130 * 1.3 / D()), Math.max(1, s * f)); x = cx - (cx - x) * ns / s; y = cy - (cy - y) * ns / s; s = ns; apply(); };
    const local = e => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const toGame = (cx, cy) => { const px = (cx - x) / s / D() * 4065, py = (cy - y) / s / D() * 4065; return [Math.round(py * 300 - 609600), Math.round(px * 300 - 609600)]; };
    box.addEventListener('wheel', e => { e.preventDefault(); const [cx, cy] = local(e); zoomAt(Math.exp(-e.deltaY * 0.0022), cx, cy); }, { passive: false });
    const pts = new Map(); let last = null, lastD = 0, moved = 0;
    box.addEventListener('pointerdown', e => { if (e.target.closest('.mz-ctl')) return; box.setPointerCapture(e.pointerId); pts.set(e.pointerId, local(e)); last = null; lastD = 0; moved = 0; });
    box.addEventListener('pointermove', e => {
      const [cx, cy] = local(e); const [la, lo] = toGame(cx, cy); if (!xy.classList.contains('cp')) xy.textContent = `Lat ${la} · Long ${lo}`;
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [cx, cy]);
      const p = [...pts.values()];
      if (p.length === 1) { if (last) { const dx = p[0][0] - last[0], dy = p[0][1] - last[1]; moved += Math.abs(dx) + Math.abs(dy); if (s > 1) { x += dx; y += dy; apply(); } } last = p[0]; }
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
      if (b.dataset.z === 'in') zoomAt(1.6, w, h); else if (b.dataset.z === 'out') zoomAt(1 / 1.6, w, h); else { s = 1; x = 0; y = 0; apply(); }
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
      const d = D(); s = Math.min(Math.max(2, 8130 * 1.3 / d), Math.max(s, 4));
      x = box.clientWidth / 2 - px / 4065 * d * s; y = box.clientHeight / 2 - py / 4065 * d * s; apply();
      xy.textContent = `Lat ${Math.round(la)} · Long ${Math.round(lo)}`;
      if (window.innerWidth < 700) side.classList.add('shut');
    });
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
&gt; Classified layer ................................. <b class="uv-ok uv-vis">VISIBLE</b><b class="uv-hid">HIDDEN</b></span></pre><div class="uv-tgl-row"><button class="uv-tgl" type="button"><span class="uv-tgl-on">UV LAYER: ON</span><span class="uv-tgl-off">UV LAYER: OFF</span></button><small>Show or hide the decrypted records on this page.</small></div></div><h1 class="ae-title">${esc(p.label)}</h1>` : `<h1>${esc(p.label)}</h1>`;
      if (id === 'migration' || id === 'migration-data') h += `<figure class="mapfig"><img src="img/ui/gateway-relief.webp" data-hi="img/ui/gateway-relief-hi.webp" alt="Map of Gateway" loading="lazy"><figcaption>Gateway, built from the game terrain (0.22.198), with buildings, roads and the dome from the map file. Scroll or pinch to zoom, drag to move.</figcaption></figure>`;
      if (id === 'food') { h += dietWidget(sp.species); app._after = () => wireDiet(sp.species); }
      if (id === 'aging') h += `<div class="panel prime-req">
        <h3 style="margin-top:0">How to become Prime</h3>
        <p>Complete <b>4 of these 8 goals before 75 % growth</b>. Miss it and you become a Frail elder. The 4th mutation slot unlocks at 100 %.</p>
        <ol class="preq">
          <li>Visit a sanctuary (as a juvenile)</li>
          <li>Get a perfect diet</li>
          <li>Never become infertile</li>
          <li>Never have spasms</li>
          <li>Visit 2 migration zones <span class="dim">(individual/group zones use the same zone triggers in the game files. In earlier versions a zone did not need to be active: just walking through it counted. Not re-tested in the current version yet.)</span></li>
          <li>Travel 2 km in any form (Hypsilophodon, Dryosaurus, Troodon, Beipiaosaurus or Deinosuchus only)</li>
          <li>Start from an egg</li>
          <li>Raise your own nested baby to 50 %</li>
        </ol>
        <p class="note">Older guides also list "Visit 1 mass migration zone or 4 patrol zones". Both zone types are switched off in the current game, so that goal can no longer be done.</p>
        <p class="note">Tested on our server with an Allosaurus: sanctuary, perfect diet, never infertile and never had spasms were enough for Prime.</p>
      </div>`;
      if (id === 'migration-zones') h += `<div class="panel">
        <h3 style="margin-top:0">Migration zones on the map</h3>
        <p>The shapes are the real zone areas from the map file (0.22.198). Letters match the table below. Species migrations and individual / group zones both use these same 12 zones; the 50 patrol zones are switched off.</p>
        <figure class="mapfig mig"><img src="img/ui/gateway-migration.webp" data-hi="img/ui/gateway-migration-hi.webp" alt="Gateway map with the migration zone areas" loading="lazy">
        <figcaption><span class="lg lg-mig"></span>Migration zone (A to L) <span class="lg lg-empty"></span>Swamp feeder zone (in the file, never used in our tests) <span class="lg lg-san"></span>Sanctuary (7) <span class="lg lg-bld"></span>Building <span class="lg lg-road"></span>Road <span class="lg lg-wall"></span>Wall, fence or pipeline <span class="lg lg-tun"></span>Tunnel <span class="lg lg-dome"></span>Dome (about 1.5 km wide)</figcaption></figure>
        <h4>Which species can migrate where</h4>
        <p>Each zone has a list of species in the map file, and a species migration only goes to a zone that lists that species. Our server logs (144 migrations) never broke this rule.</p>
        <table class="stbl"><tr><th>Species</th><th>Possible zones</th></tr><tr><td>Beipiaosaurus</td><td>B C E F</td></tr><tr><td>Diabloceratops</td><td>C F H K</td></tr><tr><td>Dryosaurus</td><td>A E F I</td></tr><tr><td>Gallimimus</td><td>A B C D I J</td></tr><tr><td>Hypsilophodon</td><td>B D F G H J K L</td></tr><tr><td>Kentrosaurus</td><td>A C H K</td></tr><tr><td>Maiasaura</td><td>C E I</td></tr><tr><td>Oviraptor</td><td>B G I J</td></tr><tr><td>Pachycephalosaurus</td><td>B D G I J L</td></tr><tr><td>Stegosaurus</td><td>B C D F J</td></tr><tr><td>Tenontosaurus</td><td>A B D E G H K</td></tr><tr><td>Triceratops</td><td>A B C D</td></tr></table>
        <p class="note">In our tests only these 12 herbivore and omnivore species got species migrations. Our carnivores got individual zones on the same spots instead. Our herbivore test (Kentrosaurus) got a species migration (zone K, at 47 % growth), not an individual zone. When the species migration ended, it was moved to an individual zone (F) right away. Both kinds use the same zone spots.</p></div>`;
      if (id === 'migration') h += `<div class="panel compass">
        <h3>Compass icons (current game)</h3>
        <div class="cmp-row"><img src="img/ui/mig-species.png" alt="Species migration icon"><div><b>Species migration zone</b><p>From time to time the game sends every player of one species to the same area. Your preferred foods give more nutrients there; what you can eat does not change. In our tests only herbivores and omnivores got this (12 species).</p></div></div>
        <div class="cmp-row"><img src="img/ui/mig-individual.png" alt="Individual / group migration icon"><div><b>Individual / group migration zone</b><p>Your own zone where preferred foods give more nutrients. After 15 minutes in a group the leader can share it; members lose it when they leave or the group breaks up. In our tests every carnivore got this kind at about 50 % growth. Our herbivore test (Kentrosaurus) got a species migration instead. It uses the same icon the old general migration zone had.</p></div></div>
        <div class="cmp-row"><img src="img/ui/sanctuary-icon.png" alt="Sanctuary icon"><div><b>Sanctuary</b><p>Only juveniles can smell it. Gateway has 7 of them.</p></div></div>
        <details class="more"><summary>Older icons still in the game files</summary>
        <div class="cmp-row"><img src="img/ui/mig-mass.png" alt="Mass migration icon"><div><b>Mass migration zone</b><p>Not used in the current game. The texture is still in the files.</p></div></div>
        <div class="cmp-row"><img src="img/ui/mig-oldgroup.png" alt="Old group zone icon"><div><b>Group / patrol zone (old)</b><p>The two "eyes" on the compass. A smaller migration with plenty of herbivore nutrients (lipids and the rest), so a few other dinosaurs show up there too, but fewer than at a full migration. In this older system the icon also filled with color as you got closer: a fuller icon meant a shorter distance. Replaced by the individual / group migration zone; the map file still holds 50 of these zones.</p></div></div></details>
        <p class="note">Facts checked against Evrima Quick Guide and our test server; icons are the game's own HUD textures.</p>
      </div>`;
      if (p.title && p.title !== p.label) h += `<p class="sub">${esc(p.title)}</p>`;
      h += blocks(p.blocks, { link: (c) => ids[c] ? '#/dino/' + ids[c] : null });
      return h;
    });
  }

  // ------------------------------------------------------------------ easter egg: AE terminal
  (function () {
    const K = 'OLYMPUS', P = 'OCk1Lj84NiY/NSw+MTY9';
    const dec = s => [...atob(s)].map((c, i) => String.fromCharCode(c.charCodeAt(0) ^ K.charCodeAt(i % K.length))).join('');
    let buf = '', open = false;
    const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
    const tbtn = document.getElementById('aeToggle');
    let globeSet = false;
    const globe = () => { if (globeSet) return; globeSet = true;
      const put = u => document.documentElement.style.setProperty('--ae-globe', `url("${u}")`);
      if (!CPACK) put('img/ae-globe.webp'); else load('page-lore.json').then(d => d && d.aeGlobe && put(d.aeGlobe)).catch(() => {}); };
    window.__aeGlobe = globe;
    const setTheme = on => { if (on) globe(); document.body.classList.toggle('ae-theme', on); const de = document.documentElement; de.classList.toggle('ae-theme', on); de.style.overflowY = 'hidden'; void de.offsetHeight; de.style.overflowY = ''; if (tbtn) tbtn.setAttribute('aria-pressed', on ? 'true' : 'false'); ls.set('ae-theme', on ? '1' : '0'); };
    if (ls.get('ae-unlocked') === '1' && tbtn) { tbtn.hidden = false; if (ls.get('ae-theme') === '1') setTheme(true); }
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
      const f = foundSet(), ok = ls.get('ae-unlocked') === '1';
      const cap = s => s.replace(/(^|\s)\S/g, m => m.toUpperCase());
      const items = GUESS.map((g, i) => ({ t: g.map(cap).join(' / '), done: f.has(i), r: GMSG[g[0]] || GMSG[g.find(v => GMSG[v])] || 'ACCESS DENIED.' }));
      items.splice(30, 0, { t: cap(dec(P)), done: ok, r: 'ACCESS GRANTED. This was the one.', win: true });
      const todo = items.filter(x => !x.done), done = items.filter(x => x.done);
      return `<h1>Password attempts</h1>
        <p class="sub">Make sure to test with and without caps<br>Like this: LORE … lore … Lore</p>
        <p><b>Note:</b></p><ul><li>May be different for each person</li><li>Was shown to be 4 digits (potentially 5) (Wrong, this was only for his showcase)</li></ul>
        <p><b>How to access Password Screen:</b></p><ul><li>type apollo when loading into a server while the globe is spinning</li><li>on this site: type apollo anywhere, then try these in the password box</li></ul>
        <p><b>Not Done:</b> <span class="cnt">${todo.length}</span></p><ul class="todo">${todo.map(x => `<li>${esc(x.t)}</li>`).join('') || '<li><i>Nothing left. You tried them all.</i></li>'}</ul>
        <p><b>Done:</b> <span class="cnt">${done.length}/${items.length}</span></p><ul class="done">${done.map(x => `<li class="${x.win ? 'win' : ''}">${esc(x.t)} <small>${esc(x.r)}</small></li>`).join('') || '<li><i>Nothing yet.</i></li>'}</ul>
        <p class="line">—-------------------------------</p>`;
    }
    function refreshSheet() { const d = document.querySelector('.aesheet .aesheet-doc'); if (d) d.innerHTML = sheetHtml(); }
    window.__aeRefreshSheet = refreshSheet;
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
    function term() {
      if (open) return; open = true;
      const o = document.createElement('div'); o.className = 'aeterm';
      o.innerHTML = '<div class="aeterm-box" role="dialog" aria-label="AE Terminal"><button class="aeterm-x" aria-label="Close">×</button><pre></pre><form class="aeterm-in" hidden autocomplete="off"><label>Password:</label><input type="password" spellcheck="false" autocapitalize="off" aria-label="Password"><button type="submit">ENTER</button></form></div>';
      document.body.appendChild(o);
      const pre = o.querySelector('pre'), form = o.querySelector('form'), inp = form.querySelector('input');
      const known = ls.get('ae-unlocked') === '1';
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
      const type = (lines, done, fast) => { let i = 0; const step = () => { if (!open) return; if (i < lines.length) { pre.textContent += lines[i++] + '\n'; pre.scrollTop = pre.scrollHeight; setTimeout(step, fast ? 40 : 90); } else if (done) done(); }; step(); };
      let tries = 0;
      const unlock = () => {
        form.hidden = true; granted_ = true;
        type(granted.concat(['Type LIST to open the community guess sheet. Tried: ' + guessCount()]), () => { form.querySelector('label').textContent = '>'; form.hidden = false; inp.type = 'text'; inp.setAttribute('aria-label', 'Code'); inp.focus(); }, true);
        const first = ls.get('ae-unlocked') !== '1';
        ls.set('ae-unlocked', '1'); setTimeout(refreshSheet, 0); if (tbtn) tbtn.hidden = false; if (first) setTimeout(() => setTheme(true), 1800);
      };
      let granted_ = false;
      form.addEventListener('submit', ev => {
        ev.preventDefault();
        const raw = inp.value, v = raw.trim().toLowerCase().replace(/\s+/g, ' '); inp.value = '';
        if (!v) return;
        if (v === 'list' || v === 'community' || v === 'sheet') { pre.textContent += '> ' + raw.trim() + '\n  Opening COMMUNITY_GUESSES ...\n'; pre.scrollTop = pre.scrollHeight; sheet(); return; }
        const shown = granted_ ? raw.trim() : '*'.repeat(v.length);
        if (v === dec(P)) { pre.textContent += (granted_ ? '> ' : 'Password: ') + shown + '\n'; if (granted_) { pre.textContent += '  Already granted.\n'; pre.scrollTop = pre.scrollHeight; } else { granted_ = true; unlock(); } return; }
        const g = guessOf(v);
        if (granted_) {
          pre.textContent += '> ' + shown + '\n' + (g ? '  ' + guessMsg(v, g) + '\n' : '  UNKNOWN COMMAND\n');
          pre.scrollTop = pre.scrollHeight; inp.focus(); return;
        }
        tries++;
        pre.textContent += 'Password: ' + shown + '\n> ACCESS DENIED\n' + (g ? '  ' + guessMsg(v, g) + '\n' : '');
        if (tries === 2) pre.textContent += '  HINT: it starts with  w  and ends with  islander\n';
        if (tries === 4) pre.textContent += '  HINT: watch Lightclaw\'s video about the AE terminal\n';
        pre.scrollTop = pre.scrollHeight; inp.focus();
      });
      if (known) type(boot.concat(['Saved credentials found ... OK']), unlock);
      else type(boot.concat(['> PASSWORD REQUIRED', '  HINT: two words written together, all lowercase.', '        It welcomes you to the island.', '  Type LIST to open the community guess sheet.', '']), () => { form.hidden = false; inp.focus(); });
      const close = () => { open = false; o.remove(); document.removeEventListener('keydown', esc); };
      const esc = e => { if (e.key === 'Escape') close(); };
      o.addEventListener('click', e => { if (e.target === o || e.target.closest('.aeterm-x')) close(); });
      document.addEventListener('keydown', esc);
    }
    document.addEventListener('keydown', e => {
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.key.length !== 1) return;
      buf = (buf + e.key.toLowerCase()).slice(-6);
      if (buf === 'apollo') { buf = ''; term(); }
    });
    q.addEventListener('input', () => { if (q.value.trim().toLowerCase() === 'apollo') { q.value = ''; res.hidden = true; q.blur(); term(); } });
  })();

  route();
})();
