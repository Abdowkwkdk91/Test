/* فكرني - ملف مشترك بين كل الصفحات */
(function () {
  const Z = (window.Z = {});
  const root = document.documentElement;
  const NAME = 'ZakerniAppDB_v9';
  Z.stores = { subjects: 'subjects', lessons: 'lessons', notes: 'notes' };

  /* ---------- أدوات صغيرة ---------- */
  Z.$ = (id) => document.getElementById(id);
  Z.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  Z.h = (tag, props = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach((c) => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); });
    return e;
  };
  Z.i = (name) => Z.h('i', { class: 'fa-solid fa-' + name });
  Z.dayKey = (d = new Date()) => d.toLocaleDateString('sv-SE');
  Z.parseDay = (s) => new Date(s + 'T00:00:00');
  Z.startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  Z.fmtDate = (d) => new Date(d).toLocaleDateString('ar-DZ', { day: '2-digit', month: 'short', year: 'numeric' });
  Z.ago = (iso) => {
    if (!iso) return 'لم تُراجَع بعد';
    const n = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
    return n <= 0 ? 'روجعت اليوم' : n === 1 ? 'روجعت أمس' : 'روجعت قبل ' + n + ' يوم';
  };

  /* ---------- قاعدة البيانات (نفس الاسم القديم، فلا تضيع بياناتك) ---------- */
  let db = null, dbPromise = null;
  function ensureStores(d) {
    Object.values(Z.stores).forEach((n) => {
      if (!d.objectStoreNames.contains(n)) {
        const s = d.createObjectStore(n, { keyPath: 'id', autoIncrement: true });
        if (n === 'lessons') s.createIndex('subjectId', 'subjectId', { unique: false });
      }
    });
  }
  Z.db = {
    init() {
      if (dbPromise) return dbPromise;
      dbPromise = new Promise((res, rej) => {
        const open = (ver) => {
          const r = ver ? indexedDB.open(NAME, ver) : indexedDB.open(NAME);
          r.onupgradeneeded = () => ensureStores(r.result);
          r.onerror = () => rej(r.error);
          r.onsuccess = () => {
            const d = r.result;
            // إصلاح: إذا فُتحت قاعدة قديمة ينقصها مخزن الملاحظات نُنشئه
            if (Object.values(Z.stores).some((n) => !d.objectStoreNames.contains(n))) {
              const v = d.version + 1; d.close(); open(v);
            } else { db = d; d.onversionchange = () => d.close(); res(d); }
          };
        };
        open();
      });
      return dbPromise;
    },
    _run(store, mode, fn) {
      return new Promise((res, rej) => {
        const tx = db.transaction(store, mode);
        let out;
        const r = fn(tx.objectStore(store));
        if (r) r.onsuccess = () => { out = r.result; };
        tx.oncomplete = () => res(out);
        tx.onerror = tx.onabort = () => rej(tx.error);
      });
    },
    getAll(s) { return this._run(s, 'readonly', (o) => o.getAll()); },
    get(s, id) { return this._run(s, 'readonly', (o) => o.get(id)); },
    add(s, d) { return this._run(s, 'readwrite', (o) => o.add(d)); },
    put(s, d) { return this._run(s, 'readwrite', (o) => o.put(d)); },
    delete(s, id) { return this._run(s, 'readwrite', (o) => o.delete(id)); },
    clear(s) { return this._run(s, 'readwrite', (o) => o.clear()); }
  };

  /* ---------- المظهر ---------- */
  Z.theme = {
    get() { return root.dataset.theme || 'light'; },
    set(t) {
      root.dataset.theme = t;
      try { localStorage.setItem('zk_theme', t); } catch (e) {}
      document.querySelectorAll('[data-theme-toggle]').forEach((b) => {
        b.innerHTML = '';
        b.append(Z.i(t === 'dark' ? 'sun' : 'moon'));
        b.setAttribute('aria-label', t === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن');
      });
      const sw = Z.$('themeSwitch');
      if (sw) sw.checked = t === 'dark';
    }
  };

  /* ---------- إشعارات وتأكيد ونوافذ ---------- */
  Z.toast = (msg, type) => {
    let box = Z.$('toasts');
    if (!box) { box = Z.h('div', { id: 'toasts', 'aria-live': 'polite' }); document.body.append(box); }
    const t = Z.h('div', { class: 'toast ' + (type || ''), text: msg });
    box.append(t);
    setTimeout(() => t.classList.add('out'), 2400);
    setTimeout(() => t.remove(), 2800);
  };
  Z.open = (id) => Z.$(id) && Z.$(id).classList.add('show');
  Z.close = (id) => Z.$(id) && Z.$(id).classList.remove('show');
  Z.confirm = (msg, okText = 'حذف') => new Promise((res) => {
    const done = (v) => { w.classList.remove('show'); setTimeout(() => w.remove(), 250); res(v); };
    const w = Z.h('div', { class: 'sheet-wrap', onclick: (e) => { if (e.target === w) done(false); } },
      Z.h('div', { class: 'sheet', role: 'alertdialog' },
        Z.h('p', { class: 'confirm-msg', text: msg }),
        Z.h('div', { class: 'row-btns' },
          Z.h('button', { class: 'btn danger', text: okText, onclick: () => done(true) }),
          Z.h('button', { class: 'btn ghost', text: 'إلغاء', onclick: () => done(false) }))));
    document.body.append(w);
    requestAnimationFrame(() => w.classList.add('show'));
  });

  /* ---------- ضغط الصور (توفير مساحة كبير) ---------- */
  Z.compress = (file, max = 1280, q = 0.78) => new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', q));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('تعذّر قراءة الصورة')); };
    img.src = url;
  });

  /* ---------- سجل المذاكرة (دقائق يوميًا + سلسلة الأيام) ---------- */
  Z.study = {
    all() { try { return JSON.parse(localStorage.getItem('zk_study') || '{}'); } catch (e) { return {}; } },
    add(min) {
      const a = this.all(), k = Z.dayKey();
      a[k] = (a[k] || 0) + min;
      try { localStorage.setItem('zk_study', JSON.stringify(a)); } catch (e) {}
    },
    today() { return this.all()[Z.dayKey()] || 0; },
    week() {
      const a = this.all(); let t = 0;
      for (let i = 0; i < 7; i++) { const d = new Date(); d.setDate(d.getDate() - i); t += a[Z.dayKey(d)] || 0; }
      return t;
    },
    streak() {
      const a = this.all(); let n = 0; const d = new Date();
      if (!a[Z.dayKey(d)]) d.setDate(d.getDate() - 1);
      while (a[Z.dayKey(d)] > 0) { n++; d.setDate(d.getDate() - 1); }
      return n;
    }
  };

  /* ---------- شريط التنقل ---------- */
  Z.nav = (active) => {
    const items = [
      ['index', 'house', 'الرئيسية'], ['add', 'circle-plus', 'إضافة'], ['review', 'book-open', 'مراجعة'],
      ['schedule', 'table-cells', 'الجدول'], ['timer', 'stopwatch', 'المؤقت'], ['more', 'ellipsis', 'المزيد']
    ];
    const nav = Z.h('nav', { class: 'bottom-nav', 'aria-label': 'التنقل' },
      Z.h('div', { class: 'in' }, items.map(([p, ic, label]) =>
        Z.h('a', { class: 'nav-item' + (p === active ? ' on' : ''), href: p + '.html', 'aria-current': p === active ? 'page' : null }, Z.i(ic), Z.h('span', { text: label })))));
    document.body.append(nav);
  };

  document.addEventListener('click', (e) => {
    const wrap = e.target.closest && e.target.classList.contains('sheet-wrap') ? e.target : null;
    if (wrap && wrap.id) wrap.classList.remove('show');
    const c = e.target.closest && e.target.closest('[data-close]');
    if (c) { const w = c.closest('.sheet-wrap'); if (w) w.classList.remove('show'); }
    if (e.target.closest && e.target.closest('[data-theme-toggle]')) Z.theme.set(Z.theme.get() === 'dark' ? 'light' : 'dark');
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') document.querySelectorAll('.sheet-wrap.show[id]').forEach((w) => w.classList.remove('show'));
  });
  document.addEventListener('DOMContentLoaded', () => Z.theme.set(Z.theme.get()));
})();
