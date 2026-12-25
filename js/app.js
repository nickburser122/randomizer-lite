(() => {
  const $ = id => document.getElementById(id);
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
  };

  const pool = new Uint32Array(512);
  let at = pool.length;
  const word = () => {
    if (at === pool.length) { crypto.getRandomValues(pool); at = 0; }
    const v = pool[at];
    pool[at++] = 0;
    return v;
  };
  const rnd = n => {
    if (n <= 1) return 0;
    const wide = n > 0x100000000, top = wide ? 2 ** 53 : 0x100000000, lim = top - (top % n);
    let v;
    do v = wide ? (word() >>> 11) * 0x100000000 + word() : word(); while (v >= lim);
    return v % n;
  };
  const shuffle = a => {
    for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const chars = (set, n) => { let s = ''; while (s.length < n) s += set[rnd(set.length)]; return s; };
  const sum = a => a.reduce((x, y) => x + y, 0);
  const num = (id, lo, hi, d, p = 1) => {
    const el = $(id);
    let v = Math.round(Number(el.value) * p) / p;
    if (el.value.trim() === '' || !Number.isFinite(v)) v = d;
    v = Math.min(hi, Math.max(lo, v)) || 0;
    el.value = v;
    return v;
  };
  const pick = name => document.querySelector(`input[name="${name}"]:checked`).value;
  const hex2 = n => n.toString(16).padStart(2, '0');
  const hsl = (h, s, l) => {
    s /= 100; l /= 100;
    const a = s * Math.min(l, 1 - l);
    const f = n => { const k = (n + h / 30) % 12; return hex2(Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))); };
    return '#' + f(0) + f(8) + f(4);
  };

  const holes = (s, lo, hi, p) => {
    const a = [];
    for (const t of s.split(/[,;\s]+/)) {
      const m = t.match(/^(-?\d+(?:\.\d+)?)(?:(?:-|\.\.)(-?\d+(?:\.\d+)?))?$/);
      if (!m) continue;
      const x = Math.round(m[1] * p), y = m[2] === undefined ? x : Math.round(m[2] * p);
      const from = Math.max(lo, Math.min(x, y)), to = Math.min(hi, Math.max(x, y));
      if (from <= to) a.push([from, to]);
    }
    a.sort((x, y) => x[0] - y[0]);
    const r = [];
    for (const [x, y] of a) {
      const last = r[r.length - 1];
      if (last && x <= last[1] + 1) last[1] = Math.max(last[1], y); else r.push([x, y]);
    }
    return r;
  };

  const weigh = (t, on) => {
    const m = on && t.match(/^(.*\S)\s*[*×]\s*(\d{1,5})$/);
    return m ? { t: m[1], w: Math.min(10000, +m[2]), raw: t } : { t, w: 1, raw: t };
  };
  const entries = o => {
    if (o && o.items) return o.items.map(t => weigh(t, true));
    let a = $('lItems').value.split('\n').map(s => s.trim()).filter(Boolean);
    if (a.length === 1 && a[0].includes(',')) a = a[0].split(',').map(s => s.trim()).filter(Boolean);
    const on = $('lWeight').checked;
    return a.map(t => weigh(t, on));
  };
  const draw = (a, total) => {
    let k = rnd(total), i = 0;
    while (k >= a[i].w) k -= a[i++].w;
    return i;
  };

  const roll = expr => {
    const s = expr.toLowerCase().replace(/\s+/g, '');
    if (!/^[+-]?(\d*d(\d+|%)((kh|kl|dh|dl)\d*)?|\d+)([+-](\d*d(\d+|%)((kh|kl|dh|dl)\d*)?|\d+))*$/.test(s) || !s.includes('d')) return null;
    let total = 0, dice = 0;
    const parts = [];
    for (const m of s.matchAll(/([+-]?)(?:(\d*)d(\d+|%)(?:(kh|kl|dh|dl)(\d*))?|(\d+))/g)) {
      const sign = m[1] === '-' ? -1 : 1, mark = m[1] === '-' ? '−' : parts.length ? '+' : '';
      if (m[6] !== undefined) {
        if (m[6].length > 9) return null;
        total += sign * m[6];
        parts.push(mark + m[6]);
        continue;
      }
      const n = m[2] === '' ? 1 : +m[2], sides = m[3] === '%' ? 100 : +m[3];
      dice += n;
      if (n < 1 || dice > 100 || sides < 2 || sides > 100000) return null;
      const r = Array.from({ length: n }, () => 1 + rnd(sides));
      let kept = r;
      if (m[4]) {
        const k = Math.min(n, m[5] === '' ? 1 : +m[5]), up = r.slice().sort((a, b) => b - a);
        kept = m[4] === 'kh' ? up.slice(0, k) : m[4] === 'kl' ? up.slice(n - k) : m[4] === 'dh' ? up.slice(k) : up.slice(0, n - k);
      }
      total += sign * sum(kept);
      parts.push(mark + (n > 1 ? `[${kept.join(' ')}]` : kept[0] ?? 0));
    }
    return { total, note: `${s} · ${parts.join(' ')}` };
  };

  const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  const uuid = v7 => {
    const b = crypto.getRandomValues(new Uint8Array(16));
    if (v7) for (let i = 5, t = Date.now(); i >= 0; i--) { b[i] = t % 256; t = Math.floor(t / 256); }
    b[6] = b[6] & 15 | (v7 ? 112 : 64);
    b[8] = b[8] & 63 | 128;
    return Array.from(b, hex2).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
  };
  const ulid = () => {
    let s = '';
    for (let i = 0, t = Date.now(); i < 10; i++) { s = B32[t % 32] + s; t = Math.floor(t / 32); }
    return s + chars(B32, 16);
  };
  const NANO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
  const makers = { v4: () => uuid(false), v7: () => uuid(true), ulid, nano: n => chars(NANO, n), hex: n => chars('0123456789abcdef', n) };

  const DAY = 864e5;
  const iso = d => new Date(d * DAY).toISOString().slice(0, 10);
  const today = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };
  const dayOf = (id, d) => { const v = Date.parse($(id).value); return Number.isFinite(v) ? Math.floor(v / DAY) : d; };
  const works = d => { const w = new Date(d * DAY).getUTCDay(); return w > 0 && w < 6; };
  const longDate = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); return e; };
  let turn = 0, spin = null;
  const dial = list => {
    const total = sum(list.map(x => x.w)), n = list.length;
    const root = document.createElement('div'), face = document.createElement('div'), won = document.createElement('button');
    const s = svg('svg', { viewBox: '-100 -100 200 200', 'aria-hidden': 'true' });
    const pt = a => { const r = (a - 90) * Math.PI / 180; return `${(94 * Math.cos(r)).toFixed(3)} ${(94 * Math.sin(r)).toFixed(3)}`; };
    const slices = [];
    let a = 0;
    list.forEach((x, i) => {
      const w = x.w / total * 360, mid = a + w / 2, tone = i && i === n - 1 && n % 4 === 1 ? 2 : i % 4;
      const g = svg('g', { class: 'k' + tone });
      g.append(w > 359.9 ? svg('circle', { r: 94 }) : svg('path', { d: `M0 0L${pt(a)}A94 94 0 ${w > 180 ? 1 : 0} 1 ${pt(a + w)}Z` }));
      const size = Math.min(9, w / 360 * 300);
      if (size >= 2) {
        const max = Math.floor(68 / (size * .54)), t = svg('text', { x: 88, 'font-size': size.toFixed(2), transform: `rotate(${(mid - 90).toFixed(3)})`, 'text-anchor': 'end', 'dominant-baseline': 'central' });
        t.textContent = x.t.length > max ? x.t.slice(0, max - 1) + '…' : x.t;
        g.append(t);
      }
      s.append(g);
      slices.push({ g, mid, w });
      a += w;
    });
    s.append(svg('circle', { r: 11, class: 'hub' }), svg('circle', { r: 3.4, class: 'pin' }));
    s.style.transform = `rotate(${turn}deg)`;
    root.className = 'wheel';
    face.className = 'dial';
    won.className = 'won';
    won.type = 'button';
    won.disabled = true;
    face.append(s);
    root.append(face, won);
    return { root, s, won, slices, total };
  };
  const wheelList = o => {
    const a = entries(o).filter(x => x.w);
    if (!a.length) return { empty: 'Add items, one per line' };
    if (a.length > 100) return { empty: 'The wheel holds up to 100 items' };
    return { a };
  };

  const tools = {
    number: {
      label: 'Number',
      run() {
        const d = num('nDec', 0, 4, 0), p = 10 ** d;
        let lo = num('nMin', -1e9, 1e9, 1, p), hi = num('nMax', -1e9, 1e9, 100, p);
        if (lo > hi) { [lo, hi] = [hi, lo]; $('nMin').value = lo; $('nMax').value = hi; }
        const a = Math.round(lo * p), b = Math.round(hi * p), skip = holes($('nExcl').value, a, b, p);
        const size = b - a + 1 - sum(skip.map(([x, y]) => y - x + 1));
        if (!size) return { empty: 'Every number is excluded' };
        const value = k => { let v = a + k; for (const [x, y] of skip) { if (v < x) break; v += y - x + 1; } return v; };
        let n = num('nCount', 1, 1000, 1), r;
        const uniq = $('nUniq').checked;
        if (uniq && n > size) { n = size; $('nCount').value = n; }
        if (!uniq) r = Array.from({ length: n }, () => rnd(size));
        else if (size <= 5000) r = shuffle(Array.from({ length: size }, (_, i) => i)).slice(0, n);
        else { const s = new Set(); while (s.size < n) s.add(rnd(size)); r = [...s]; }
        r = r.map(value);
        if ($('nSort').checked) r.sort((x, y) => x - y);
        const f = v => (v / p).toFixed(d);
        return { items: r.map(f), note: `${lo} to ${hi}` + (n > 1 ? ` · sum ${f(sum(r))}` : '') };
      }
    },
    list: {
      label: 'List',
      run(o) {
        const all = entries(o);
        if (!all.length) return { empty: 'Add items, one per line' };
        const mode = o ? o.mode : pick('lMode'), a = all.map(x => x.t);
        if (mode === 'shuffle') return { items: shuffle(a), rows: true, sep: '\n', note: `${a.length} items` };
        if (mode === 'pairs') {
          shuffle(a);
          const r = [];
          for (let i = 0; i < a.length; i += 2) r.push(i + 1 < a.length ? `${a[i]} & ${a[i + 1]}` : `${a[i]} (alone)`);
          return { items: r, rows: true, sep: '\n', note: `${a.length} items · ${a.length >> 1} ${a.length >> 1 === 1 ? 'pair' : 'pairs'}` };
        }
        if (mode === 'groups') {
          const g = Math.min(o ? Math.max(1, Math.min(100, o.count)) : num('lGroups', 1, 100, 2), a.length), groups = Array.from({ length: g }, () => []);
          shuffle(a).forEach((x, i) => groups[i % g].push(x));
          return {
            items: groups.map(x => x.join(', ')), rows: true,
            copy: groups.map((x, i) => `Group ${i + 1}: ${x.join(', ')}`).join('\n'),
            note: `${a.length} items · ${g} groups`
          };
        }
        const bag = all.filter(x => x.w), want = o ? Math.max(1, Math.min(1000, o.count)) : num('lCount', 1, 1000, 1);
        if (!bag.length) return { empty: 'Every weight is zero' };
        const n = Math.min(want, bag.length), got = [];
        if (bag.every(x => x.w === 1)) got.push(...shuffle(bag).slice(0, n));
        else {
          let total = sum(bag.map(x => x.w));
          while (got.length < n) { const [x] = bag.splice(draw(bag, total), 1); total -= x.w; got.push(x); }
        }
        let note = `${n} of ${all.length}`;
        if (!o && $('lRemove').checked) {
          const gone = new Set(got), rest = all.filter(x => !gone.has(x));
          $('lItems').value = rest.map(x => x.raw).join('\n');
          note += ` · ${rest.length} left`;
        }
        return { items: got.map(x => x.t), rows: n > 1, sep: '\n', note };
      }
    },
    dice: {
      label: 'Dice',
      run() {
        const e = $('dExpr').value.trim();
        if (e) {
          const r = roll(e);
          return r ? { items: [String(r.total)], note: r.note } : { empty: 'Try 2d6+3 or 4d6kh3' };
        }
        const s = +pick('dSides'), n = num('dCount', 1, 100, 1);
        const r = Array.from({ length: n }, () => 1 + rnd(s));
        return { items: r.map(String), note: `${n}d${s}` + (n > 1 ? ` · total ${sum(r)}` : '') };
      }
    },
    coin: {
      label: 'Coin',
      run() {
        const n = num('cCount', 1, 500, 1);
        const r = Array.from({ length: n }, () => rnd(2) ? 'H' : 'T');
        if (n === 1) return { items: [r[0] === 'H' ? 'Heads' : 'Tails'] };
        const h = r.filter(x => x === 'H').length;
        return { items: r, copy: r.join(''), note: `${h} heads · ${n - h} tails` };
      }
    },
    password: {
      label: 'Password',
      live: true,
      run() {
        const clear = $('pClear').checked;
        const sets = [
          ['pLower', 'abcdefghijklmnopqrstuvwxyz'], ['pUpper', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'],
          ['pDigits', '0123456789'], ['pSymbols', '!@#$%^&*()-_=+[]{};:,.?']
        ].filter(([id]) => $(id).checked).map(([, s]) => clear ? s.replace(/[Il1O0o]/g, '') : s);
        if (!sets.length) return { empty: 'Select at least one character set' };
        const len = num('pLen', 4, 64, 20), n = num('pCount', 1, 50, 1), all = sets.join('');
        const items = Array.from({ length: n }, () => {
          const c = sets.map(s => s[rnd(s.length)]);
          while (c.length < len) c.push(all[rnd(all.length)]);
          return shuffle(c).join('');
        });
        return { items, mono: true, rows: n > 1, sep: '\n', secret: true, note: `${len} characters · ${Math.round(len * Math.log2(all.length))} bits` };
      }
    },
    passphrase: {
      label: 'Passphrase',
      live: true,
      run() {
        if (!words) { loadWords(); return { empty: 'Loading words', wait: true }; }
        const size = pick('wPool') === 'common' ? Math.min(8192, words.length) : words.length;
        const n = num('wLen', 3, 12, 5), cap = $('wCap').checked;
        const a = Array.from({ length: n }, () => { const s = words[rnd(size)]; return cap ? s[0].toUpperCase() + s.slice(1) : s; });
        let bits = n * Math.log2(size);
        if ($('wNum').checked) { a[rnd(n)] += rnd(10); bits += Math.log2(10 * n); }
        return { items: [a.join(pick('wSep'))], mono: true, secret: true, note: `${n} words · ${Math.floor(bits)} bits · pool ${size.toLocaleString('en')}` };
      }
    },
    color: {
      label: 'Color',
      run() {
        const n = num('kCount', 1, 8, 1), m = pick('kMood'), R = (a, b) => a + rnd(b - a + 1);
        const items = Array.from({ length: n }, () => {
          if (m === 'any') return '#' + hex2(rnd(256)) + hex2(rnd(256)) + hex2(rnd(256));
          const [s, l] = m === 'vivid' ? [R(80, 100), R(45, 60)] : m === 'pastel' ? [R(55, 85), R(78, 88)] : [R(40, 80), R(14, 28)];
          return hsl(rnd(360), s, l);
        }).map(x => x.toUpperCase());
        const v = parseInt(items[0].slice(1), 16);
        return { items, swatch: true, note: n === 1 ? `rgb(${v >> 16}, ${v >> 8 & 255}, ${v & 255})` : `${n} colors` };
      }
    },
    qr: {
      label: 'QR',
      quiet: true,
      live: true,
      run() {
        const t = $('qText').value;
        if (!t) return { empty: 'Enter text to encode' };
        const bytes = new TextEncoder().encode(t);
        if (bytes.length > 2953) return { empty: 'Too long for a QR code' };
        if (typeof qrcode !== 'function') { loadQr(); return { empty: 'Loading', wait: true }; }
        try {
          const q = qrcode(0, pick('qLevel'));
          q.addData(String.fromCharCode(...bytes));
          q.make();
          const n = q.getModuleCount(), cell = Math.max(4, Math.floor(1024 / (n + 8))), size = (n + 8) * cell;
          const c = document.createElement('canvas'), x = c.getContext('2d');
          c.width = c.height = size;
          x.fillStyle = '#fff'; x.fillRect(0, 0, size, size);
          x.fillStyle = '#000';
          for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) {
            const from = k;
            while (k < n && q.isDark(r, k)) k++;
            if (k > from) x.fillRect((from + 4) * cell, (r + 4) * cell, (k - from) * cell, cell);
          }
          return { node: c, copy: t, note: `${bytes.length} bytes · ${n}×${n}` };
        } catch {
          return { empty: 'Too long for this error correction level' };
        }
      }
    },
    wheel: {
      label: 'Wheel',
      quiet: true,
      run(o) {
        const { a, empty } = wheelList(o);
        if (empty) return { empty };
        const w = dial(a), i = draw(a, w.total), hit = w.slices[i], win = a[i];
        const goal = -(hit.mid + (rnd(801) - 400) / 1000 * hit.w), from = turn;
        const to = from + 1440 + ((goal - from) % 360 + 360) % 360;
        turn = to % 360;
        const r = { node: w.root, copy: win.t, pend: true, note: `${a.length} items`, src: o ? null : $('lItems').value };
        const land = () => {
          spin = null;
          r.pend = false;
          w.won.textContent = win.t;
          w.won.disabled = false;
          w.root.classList.add('done');
          hit.g.classList.add('hit');
          if (!o && $('lRemove').checked) {
            const now = entries(), k = now.findIndex(x => x.raw === win.raw);
            if (k >= 0) now.splice(k, 1);
            $('lItems').value = now.map(x => x.raw).join('\n');
            r.src = $('lItems').value;
            r.note += ` · ${now.length} left`;
            persist();
          }
          if (cur === 'wheel') $('note').textContent = r.note;
          log('Wheel', win.t);
        };
        r.after = () => {
          w.s.style.transform = `rotate(${turn}deg)`;
          if (calm.matches || !w.s.animate) { land(); return; }
          spin = w.s.animate([{ transform: `rotate(${from}deg)` }, { transform: `rotate(${to}deg)` }], { duration: 3400, easing: 'cubic-bezier(.12,.72,.08,1)' });
          spin.onfinish = land;
        };
        return r;
      }
    },
    date: {
      label: 'Date',
      run() {
        let a = dayOf('tFrom', today()), b = dayOf('tTo', a + 365);
        if (a > b) [a, b] = [b, a];
        $('tFrom').value = iso(a);
        $('tTo').value = iso(b);
        const span = b - a + 1, week = $('tWork').checked, n = num('tCount', 1, 100, 1), long = pick('tForm') === 'long';
        if (week && span < 3 && !works(a) && !works(b)) return { empty: 'No weekdays in this range' };
        const r = Array.from({ length: n }, () => {
          let d;
          do d = a + rnd(span); while (week && !works(d));
          return d * 1440 + ($('tTime').checked ? rnd(1440) : 0);
        });
        if ($('tSort').checked) r.sort((x, y) => x - y);
        const items = r.map(v => {
          const d = Math.floor(v / 1440), m = v - d * 1440;
          const s = long ? longDate.format(d * DAY).replace(',', '') : iso(d);
          return $('tTime').checked ? `${s} ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` : s;
        });
        return { items, rows: n > 1, sep: '\n', note: `${span.toLocaleString('en')} ${span === 1 ? 'day' : 'days'}` + (week ? ' · weekdays' : '') };
      }
    },
    id: {
      label: 'ID',
      run() {
        const k = pick('iKind'), n = num('iCount', 1, 500, 1), len = num('iLen', 8, 64, 21), sized = k === 'nano' || k === 'hex';
        const items = Array.from({ length: n }, () => makers[k](len));
        const names = { v4: 'UUID v4', v7: 'UUID v7', ulid: 'ULID', nano: 'Nano ID', hex: 'Hex' };
        return { items, mono: true, rows: n > 1, sep: '\n', secret: sized, note: names[k] + (sized ? ` · ${len * (k === 'hex' ? 4 : 6)} bits` : n > 1 ? ` · ${n} IDs` : '') };
      }
    }
  };

  const FIRST = 200, STEP = 300, MOST = 2000;
  const out = $('out'), nav = $('nav'), results = {};
  const fields = [...document.querySelectorAll('#controls input, #controls textarea')];
  const tabs = [...nav.querySelectorAll('button')], order = tabs.map(b => b.dataset.tool);
  const panels = [...document.querySelectorAll('[data-panel]')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const toggled = e => e.type === 'checkbox' || e.type === 'radio';
  let cur = 'number', timer, saving = 0, frame = 0, wait = 0, job = 0, ptr = false, guest = false, over = null;
  let words, loading = false, qrLoading = false;
  let hist = store.get('rz:history', []);
  if (!Array.isArray(hist)) hist = [];

  const text = r => r.copy ?? r.items.join(r.sep || ', ');
  const ready = r => r && !r.empty && !r.idle && !r.pend;
  const pulse = (el, frames, ms) => { if (el && el.animate && !calm.matches) el.animate(frames, { duration: ms, easing: 'ease-out' }); };
  const later = fn => requestAnimationFrame(() => setTimeout(fn));

  function flush() {
    clearTimeout(saving);
    saving = 0;
    if (guest) return;
    const o = {};
    fields.forEach(e => { o[e.id] = toggled(e) ? e.checked : e.value; });
    store.set('rz:settings', o);
  }

  function persist() {
    if (!saving) saving = setTimeout(flush, 200);
  }

  function restore() {
    const o = store.get('rz:settings', {});
    if (typeof o !== 'object') return;
    fields.forEach(e => {
      if (!(e.id in o)) return;
      if (toggled(e)) e.checked = !!o[e.id]; else e.value = o[e.id];
    });
  }

  function sync() {
    const m = pick('lMode'), wheel = cur === 'wheel', k = pick('iKind');
    $('lModeF').hidden = wheel;
    $('lCountF').hidden = wheel || m !== 'pick';
    $('lRemoveF').hidden = $('lWeightF').hidden = !wheel && m !== 'pick';
    $('lGroupsF').hidden = wheel || m !== 'groups';
    $('iLenF').hidden = k !== 'nano' && k !== 'hex';
    $('pLenOut').textContent = $('pLen').value;
    $('wLenOut').textContent = $('wLen').value;
    $('iLenOut').textContent = $('iLen').value;
  }

  function loadWords() {
    if (loading || words) return;
    loading = true;
    let w;
    const done = a => {
      loading = false;
      if (w) w.terminate();
      if (a && a.length > 1) words = a;
      const r = results.passphrase;
      if (cur !== 'passphrase' || !r || !r.wait) return;
      if (words) run(); else show({ empty: 'Word list did not load' });
    };
    try {
      w = new Worker('js/words.js');
      w.onmessage = e => done(e.data);
      w.onerror = () => done();
      w.postMessage(0);
    } catch { setTimeout(done); }
  }

  function loadQr() {
    if (qrLoading) return;
    qrLoading = true;
    const s = document.createElement('script');
    s.src = 'js/vendor/qrcode.js';
    s.onload = () => { if (cur === 'qr') run(false); };
    s.onerror = () => { qrLoading = false; s.remove(); if (cur === 'qr') show({ empty: 'QR library did not load' }); };
    document.head.append(s);
  }

  function show(r, still) {
    const id = ++job;
    results[cur] = r;
    const box = document.createElement('div');
    let note = r.note || '';
    box.className = 'items';
    if (still) box.classList.add('still');
    if (r.empty) { box.classList.add('empty'); box.textContent = r.empty; }
    else if (r.node) box.append(r.node);
    else {
      const count = r.items.length, end = Math.min(count, MOST), bulk = count > 40;
      let total = count - 1, long = 0;
      for (const t of r.items) { total += t.length; if (t.length > long) long = t.length; }
      let s = total <= 3 ? 1 : total <= 8 ? 2 : total <= 28 ? 3 : total <= 120 ? 4 : 5;
      if (r.rows) s = Math.max(s, count <= 4 && long <= 18 ? 3 : count <= 10 && long <= 40 ? 4 : 5);
      box.classList.add('s' + s);
      for (const k of ['rows', 'mono', 'swatch']) if (r[k]) box.classList.add(k);
      if (bulk) box.classList.add('bulk');
      const add = (i, to) => {
        const part = document.createDocumentFragment();
        for (; i < to; i++) {
          const t = r.items[i], b = document.createElement('button');
          b.type = 'button';
          b.textContent = t;
          b.title = 'Copy';
          if (!bulk) b.style.setProperty('--i', Math.min(i, 24));
          if (r.swatch) {
            const v = parseInt(t.slice(1), 16);
            b.style.background = t;
            b.style.color = .299 * (v >> 16) + .587 * (v >> 8 & 255) + .114 * (v & 255) > 150 ? '#0c0b0a' : '#fff';
          }
          part.append(b);
        }
        box.append(part);
      };
      let done = Math.min(end, FIRST);
      add(0, done);
      const more = () => {
        if (id !== job || done >= end) return;
        const to = Math.min(end, done + STEP);
        add(done, to);
        done = to;
        requestAnimationFrame(more);
      };
      if (done < end) later(more);
      if (count > end) note += ` · first ${MOST.toLocaleString('en')} shown`;
    }
    $('note').textContent = note;
    out.replaceChildren(box);
    if (out.scrollTop) out.scrollTop = 0;
  }

  function log(t, v) {
    later(() => {
      hist.unshift({ t, v: v.slice(0, 600) });
      hist.length = Math.min(hist.length, 30);
      store.set('rz:history', hist);
      const list = $('hist');
      list.prepend(line(hist[0], true));
      while (list.children.length > hist.length) list.lastChild.remove();
      $('histWrap').hidden = false;
    });
  }

  function run(keep = true, still = false) {
    if (spin) { spin.finish(); return; }
    const t = tools[cur], r = t.run(over && over.id === cur ? over : null);
    show(r, still || !!r.after);
    if (r.after) r.after();
    persist();
    if (keep && !r.empty && !r.secret && !t.quiet) log(t.label, text(r));
  }

  function preview() {
    if (spin) return;
    const { a, empty } = wheelList();
    show(empty ? { empty, idle: true } : { node: dial(a).root, idle: true, note: `${a.length} items` }, true);
  }

  function live() {
    clearTimeout(wait);
    const id = cur;
    const go = () => { frame = 0; if (cur === id) { if (id === 'wheel') preview(); else run(false, true); } };
    if (id === 'wheel' || (id === 'qr' && $('qText').value.length > 200)) { wait = setTimeout(go, 160); return; }
    if (!frame) frame = requestAnimationFrame(go);
  }

  function fire() {
    pulse($('go'), [{ scale: 1 }, { scale: .95 }, { scale: 1 }], 240);
    run();
  }

  function line(h, fresh) {
    const li = document.createElement('li'), b = document.createElement('button'), a = document.createElement('span'), v = document.createElement('span');
    if (fresh) li.className = 'new';
    b.type = 'button';
    a.textContent = h.t;
    v.textContent = String(h.v).replace(/\n/g, ' · ');
    b.append(a, v);
    li.append(b);
    return li;
  }

  function drawHist() {
    $('hist').replaceChildren(...hist.map(h => line(h)));
    $('histWrap').hidden = !hist.length;
  }

  function toast(m) {
    const el = $('toast');
    el.textContent = m;
    el.classList.add('on');
    clearTimeout(timer);
    timer = setTimeout(() => el.classList.remove('on'), Math.max(1100, m.length * 60));
  }

  async function copy(t, el, m = 'Copied') {
    pulse(el, [{ opacity: 1 }, { opacity: .4 }, { opacity: 1 }], 320);
    try { await navigator.clipboard.writeText(t); }
    catch {
      const a = document.createElement('textarea');
      a.value = t;
      a.style.cssText = 'position:fixed;opacity:0';
      document.body.append(a);
      a.select();
      try { document.execCommand('copy'); } catch {}
      a.remove();
    }
    toast(m);
  }

  function save(blob, name) {
    const a = document.createElement('a');
    a.download = name;
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  function openTool(id, first) {
    if (!tools[id]) id = 'number';
    if (spin) spin.finish();
    cur = id;
    over = null;
    tabs.forEach(b => b.setAttribute('aria-current', b.dataset.tool === id));
    panels.forEach(p => { p.hidden = !p.dataset.panel.split(' ').includes(id); });
    $('label').textContent = tools[id].label;
    $('copy').hidden = $('toqr').hidden = id === 'qr';
    $('png').hidden = id !== 'qr';
    sync();
    if (id === 'passphrase') loadWords();
    const r = results[id];
    if (id === 'qr') run(false, first);
    else if (id === 'wheel' && !(r && r.copy && r.src === $('lItems').value)) preview();
    else show(r || { empty: 'Press Generate', idle: true }, first);
    later(() => {
      const b = tabs[order.indexOf(id)];
      if (nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: b.offsetLeft - (nav.clientWidth - b.offsetWidth) / 2 });
      store.set('rz:tool', id);
      if (!first || !guest) try { history.replaceState(null, '', '#' + id); } catch {}
    });
  }

  const inside = id => panels.filter(p => p.dataset.panel.split(' ').includes(id)).flatMap(p => fields.filter(e => p.contains(e)));

  function shareLink() {
    const p = new URLSearchParams();
    inside(cur).forEach(e => {
      if (e.type === 'radio') { if (e.checked) p.set(e.id, 1); }
      else p.set(e.id, e.type === 'checkbox' ? +e.checked : e.value);
    });
    const url = `${location.href.split('#')[0]}#${cur}?${p}`;
    if (url.length > 8000) toast('Too long for a link'); else copy(url, $('share'), 'Link copied');
  }

  function enter(first) {
    const h = location.hash.slice(1), cut = h.indexOf('?'), id = cut < 0 ? h : h.slice(0, cut);
    if (cut >= 0 && tools[id]) {
      if (saving) flush();
      guest = true;
      const p = new URLSearchParams(h.slice(cut + 1));
      inside(id).forEach(e => {
        if (!p.has(e.id)) return;
        const v = p.get(e.id);
        if (toggled(e)) e.checked = v === '1'; else e.value = v;
      });
      delete results[id];
      setTimeout(() => toast('Shared setup'), 300);
    }
    openTool(id || store.get('rz:tool', 'number'), first);
  }

  function quick(raw) {
    const s = raw.trim(), l = s.toLowerCase();
    const set = (id, v) => { const e = $(id); if (toggled(e)) e.checked = !!v; else e.value = v; };
    const go = (id, o) => { openTool(id); if (o) over = { id, ...o }; sync(); run(); return true; };
    let m;
    if (!s) return false;
    if (m = s.match(/^qr\s+([\s\S]+)$/i)) { set('qText', m[1]); openTool('qr'); persist(); return true; }
    if (roll(l)) { set('dExpr', l.replace(/\s+/g, '')); return go('dice'); }
    if (m = l.match(/^(?:(\d+)\s*(of|from|x)\s*)?(-?\d+(?:\.\d+)?)\s*(?:-|–|\.\.|to)\s*(-?\d+(?:\.\d+)?)$/)) {
      set('nDec', Math.min(4, Math.max(...[m[3], m[4]].map(x => (x.split('.')[1] || '').length))));
      set('nMin', m[3]); set('nMax', m[4]); set('nCount', m[1] || 1); set('nExcl', '');
      set('nUniq', m[2] && m[2] !== 'x');
      return go('number');
    }
    if (/^\d+$/.test(l)) { set('nDec', 0); set('nMin', 1); set('nMax', l); set('nCount', 1); set('nExcl', ''); return go('number'); }
    const seven = /\bv7\b/.test(l), bare = l.replace(/\bv[47]\b/, ''), n = (bare.match(/\d+/) || [])[0];
    const w = bare.replace(/\d+/g, ' ').trim().replace(/\s+/g, ' ');
    if (/^(flip )?coins?$|^flips?$/.test(w)) { set('cCount', n || 1); return go('coin'); }
    if (/^(passwords?|pw)$/.test(w)) { if (n) set('pLen', n); return go('password'); }
    if (/^(passphrases?|words?)$/.test(w)) { if (n) set('wLen', n); return go('passphrase'); }
    if (/^dates?$/.test(w)) { set('tCount', n || 1); return go('date'); }
    if (/^([ug]uid|ulid|id)s?$/.test(w)) { set(w.startsWith('ulid') ? 'iUlid' : seven ? 'iV7' : 'iV4', 1); set('iCount', n || 1); return go('id'); }
    if (m = w.match(/^(nano ?id|hex)$/)) { set(m[1] === 'hex' ? 'iHex' : 'iNano', 1); set('iCount', 1); if (n) set('iLen', n); return go('id'); }
    if (m = w.match(/^(?:(any|vivid|pastel|deep) )?colou?rs?$/)) {
      if (m[1]) set({ any: 'kAny', vivid: 'kVivid', pastel: 'kPastel', deep: 'kDeep' }[m[1]], 1);
      set('kCount', n || 1);
      return go('color');
    }
    let id = 'list', mode = 'pick', count = 1, rest = s;
    if (m = s.match(/^(wheel|spin|shuffle|pairs?)[\s:]+(.+)$/i)) {
      const k = m[1].toLowerCase();
      if (k === 'wheel' || k === 'spin') id = 'wheel'; else mode = k === 'shuffle' ? k : 'pairs';
      rest = m[2];
    } else if (m = s.match(/^(\d+)\s+(?:groups?|teams?)(?:\s+(?:of|from))?[\s:]+(.+)$/i)) { mode = 'groups'; count = +m[1]; rest = m[2]; }
    else if (m = s.match(/^(\d+)\s+(?:of|from)\s+(.+)$/i)) { count = +m[1]; rest = m[2]; }
    const items = rest.split(/,|\s+or\s+/i).map(x => x.trim()).filter(Boolean);
    if (items.length > 1) return go(id, { items, mode, count });
    if (tools[l]) { openTool(l); return true; }
    return false;
  }

  nav.addEventListener('click', e => { const b = e.target.closest('button'); if (b) openTool(b.dataset.tool); });
  $('go').addEventListener('click', () => run());
  $('copy').addEventListener('click', () => { const r = results[cur]; if (ready(r)) copy(text(r), out.firstChild); });
  $('toqr').addEventListener('click', () => {
    const r = results[cur];
    if (!ready(r)) return;
    $('qText').value = text(r);
    openTool('qr');
  });
  $('png').addEventListener('click', () => {
    const c = out.querySelector('canvas');
    if (c) c.toBlob(b => { if (b) save(b, 'qr.png'); });
  });
  $('share').addEventListener('click', shareLink);
  $('saveHist').addEventListener('click', () => save(new Blob([hist.map(h => `${h.t}\n${h.v}`).join('\n\n') + '\n'], { type: 'text/plain' }), 'randomizer-history.txt'));
  $('clear').addEventListener('click', () => { hist = []; store.set('rz:history', hist); drawHist(); });
  $('hist').addEventListener('click', e => {
    const li = e.target.closest('li');
    if (li) copy(String(hist[[...li.parentNode.children].indexOf(li)].v), li);
  });
  out.addEventListener('click', e => { const b = e.target.closest('button'); if (b) copy(b.textContent, b); });

  $('ask').addEventListener('submit', e => {
    e.preventDefault();
    const q = $('q');
    if (!quick(q.value)) { toast('Try 2d6+3 or tea, coffee'); return; }
    if (matchMedia('(pointer: coarse)').matches) q.blur(); else q.select();
  });

  $('controls').addEventListener('submit', e => e.preventDefault());
  $('controls').addEventListener('input', e => {
    over = null;
    if (e.target.name === 'dSides' || e.target.id === 'dCount') $('dExpr').value = '';
    sync();
    persist();
    const r = results[cur];
    if (cur === 'wheel' || (tools[cur].live && r && !r.idle)) live();
  });

  document.addEventListener('pointerdown', () => { ptr = true; }, true);
  document.addEventListener('click', () => {
    const a = document.activeElement;
    if (ptr && a && (a.tagName === 'BUTTON' || (a.tagName === 'INPUT' && toggled(a)))) a.blur();
  });
  document.addEventListener('keydown', e => {
    ptr = false;
    const el = e.target, tag = el.tagName, mod = e.ctrlKey || e.metaKey;
    if (e.key === 'Enter' && mod && tag === 'TEXTAREA') { e.preventDefault(); fire(); return; }
    if (mod || e.altKey) return;
    if (e.key === 'Escape' && /INPUT|TEXTAREA/.test(tag)) el.blur();
    else if (e.key === 'Enter' && tag === 'INPUT' && el.id !== 'q' && /number|range|text/.test(el.type)) { e.preventDefault(); fire(); }
    else if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
    else if (e.key === '/') { e.preventDefault(); $('q').focus(); $('q').select(); }
    else if (e.code === 'Space' && tag !== 'BUTTON') { e.preventDefault(); if (!e.repeat) fire(); }
    else if (e.key === 'Enter' && tag !== 'BUTTON') { e.preventDefault(); if (!e.repeat) fire(); }
    else {
      const i = e.key.length === 1 ? '1234567890-'.indexOf(e.key) : -1;
      if (order[i]) openTool(order[i]);
    }
  });
  window.addEventListener('hashchange', () => enter());
  window.addEventListener('pagehide', () => { if (saving) flush(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && saving) flush(); });

  const root = document.documentElement, themes = ['auto', 'light', 'dark'];
  let theme = root.dataset.theme || 'auto';
  const paint = () => {
    if (theme === 'auto') delete root.dataset.theme; else root.dataset.theme = theme;
    $('theme').dataset.mode = theme;
    $('theme').setAttribute('aria-label', 'Theme: ' + theme);
    if (theme === 'auto') $('tc').removeAttribute('content'); else $('tc').content = theme === 'dark' ? '#15121b' : '#f1ede6';
  };
  $('theme').addEventListener('click', () => {
    theme = themes[(themes.indexOf(theme) + 1) % 3];
    if (document.startViewTransition && !calm.matches) document.startViewTransition(paint); else paint();
    try { if (theme === 'auto') localStorage.removeItem('rz:theme'); else localStorage.setItem('rz:theme', theme); } catch {}
  });

  paint();
  restore();
  if (!$('tFrom').value) $('tFrom').value = iso(today());
  if (!$('tTo').value) $('tTo').value = iso(today() + 365);
  drawHist();
  enter(true);

  if ('serviceWorker' in navigator && location.protocol === 'https:' && self === top) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
