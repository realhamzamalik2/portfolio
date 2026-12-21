/* realhamzamalik.com · shared behaviour for both modes */
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;

  /* ---------- theme ---------- */
  const themeBtn = document.getElementById('themeToggle');
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const saved = () => { try { return localStorage.getItem('theme'); } catch (e) { return null; } };
  const applyTheme = (t) => {
    root.setAttribute('data-theme', t);
    if (themeMeta) themeMeta.setAttribute('content', t === 'dark' ? '#0E1116' : '#F2F3F5');
    if (themeBtn) themeBtn.setAttribute('aria-label', t === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    window.dispatchEvent(new Event('themechange'));
  };
  applyTheme(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
  themeBtn && themeBtn.addEventListener('click', () => {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try { localStorage.setItem('theme', next); } catch (e) {}
  });
  const sysDark = window.matchMedia('(prefers-color-scheme: dark)');
  sysDark.addEventListener && sysDark.addEventListener('change', (e) => { if (!saved()) applyTheme(e.matches ? 'dark' : 'light'); });

  /* ---------- AI | GEO switch pill ---------- */
  const sw = document.querySelector('.mode-switch');
  if (sw) {
    const pill = sw.querySelector('.pill');
    const place = () => {
      const cur = sw.querySelector('[aria-current="page"]');
      if (!cur || !pill) return;
      pill.style.left = cur.offsetLeft + 'px';
      pill.style.width = cur.offsetWidth + 'px';
    };
    place();
    window.addEventListener('resize', place);
    document.fonts && document.fonts.ready.then(place);
  }

  /* ---------- diagrams: one SVG source per kind, cloned where needed ---------- */
  const fillDiagram = (el) => {
    const tpl = document.getElementById('dia-' + el.dataset.kind);
    if (tpl) { el.innerHTML = ''; el.appendChild(tpl.content.cloneNode(true)); }
  };
  document.querySelectorAll('.dia[data-kind]').forEach(fillDiagram);

  /* ---------- thesis: words light up ---------- */
  document.querySelectorAll('[data-words]').forEach((p) => {
    p.querySelectorAll('.w').forEach((w, i) => { w.style.transitionDelay = (i * 0.045) + 's'; });
  });

  /* ---------- reveal on scroll ---------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.18, rootMargin: '0px 0px -40px 0px' });
  const watch = (el) => { reduce.matches ? el.classList.add('in') : io.observe(el); };
  document.querySelectorAll('.reveal, .dia, .timeline, .thesis').forEach(watch);

  /* ---------- hero: an "attention field" that follows the pointer ---------- */
  const canvas = document.querySelector('.hero canvas');
  if (canvas && canvas.getContext) {
    const ctx = canvas.getContext('2d');
    const hero = canvas.parentElement;
    let W = 0, H = 0, dpr = 1, dots = [], colDot = '#CDD2D9', colAcc = '#7FA51A', raf = 0, visible = true;
    const focus = { x: 0.72, y: 0.42, tx: 0.72, ty: 0.42, user: false, t: 0 };
    const readColors = () => {
      const cs = getComputedStyle(document.body);
      colDot = cs.getPropertyValue('--dot').trim() || colDot;
      colAcc = cs.getPropertyValue('--accent-strong').trim() || colAcc;
    };
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = hero.clientWidth; H = hero.clientHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dots = [];
      const gap = 26;
      for (let y = gap / 2; y < H; y += gap) for (let x = gap / 2; x < W; x += gap) dots.push(x, y);
    };
    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      const fx = focus.x * W, fy = focus.y * H, s2 = 2 * 150 * 150;
      for (let i = 0; i < dots.length; i += 2) {
        const dx = dots[i] - fx, dy = dots[i + 1] - fy;
        const w = Math.exp(-(dx * dx + dy * dy) / s2);
        ctx.globalAlpha = 0.55 + w * 0.45;
        ctx.fillStyle = w > 0.12 ? colAcc : colDot;
        ctx.beginPath();
        ctx.arc(dots[i], dots[i + 1], 1.1 + w * 2.6, 0, 6.283);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };
    const tick = () => {
      raf = 0;
      if (!visible) return;
      focus.t += 0.004;
      if (!focus.user) { focus.tx = 0.62 + 0.22 * Math.cos(focus.t); focus.ty = 0.45 + 0.25 * Math.sin(focus.t * 1.3); }
      focus.x += (focus.tx - focus.x) * 0.08; focus.y += (focus.ty - focus.y) * 0.08;
      draw();
      raf = requestAnimationFrame(tick);
    };
    const start = () => { if (!raf && !reduce.matches) raf = requestAnimationFrame(tick); };
    const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
    readColors(); resize(); draw();
    window.addEventListener('resize', () => { resize(); draw(); });
    window.addEventListener('themechange', () => { requestAnimationFrame(() => { readColors(); draw(); }); });
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      focus.tx = (e.clientX - r.left) / r.width; focus.ty = (e.clientY - r.top) / r.height; focus.user = true;
    });
    hero.addEventListener('pointerleave', () => { focus.user = false; });
    new IntersectionObserver((en) => { visible = en[0].isIntersecting; visible ? start() : stop(); }).observe(hero);
    reduce.addEventListener && reduce.addEventListener('change', () => { reduce.matches ? (stop(), draw()) : start(); });
    start();
  }

  /* ---------- certificate tickets tilt toward the pointer ---------- */
  if (!reduce.matches && window.matchMedia('(hover: hover)').matches) {
    document.querySelectorAll('[data-tilt]').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `perspective(700px) rotateX(${(-y * 8).toFixed(2)}deg) rotateY(${(x * 10).toFixed(2)}deg) translateY(-3px)`;
      });
      card.addEventListener('pointerleave', () => { card.style.transform = ''; });
    });
  }

  /* ---------- toast ---------- */
  const toast = document.createElement('div');
  toast.className = 'toast'; toast.setAttribute('role', 'status');
  document.body.appendChild(toast);
  let toastTimer = 0;
  const say = (msg) => { toast.textContent = msg; toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 1800); };

  /* ---------- brief drawer ---------- */
  const dataEl = document.getElementById('case-data');
  const drawer = document.getElementById('drawer');
  if (dataEl && drawer) {
    const cases = JSON.parse(dataEl.textContent);
    const ids = cases.map((c) => c.id);
    const q = (s) => drawer.querySelector(s);
    let idx = -1, lastFocus = null;
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const render = () => {
      const c = cases[idx];
      q('.d-pos').textContent = c.cat + ' · ' + String(idx + 1).padStart(2, '0') + ' / ' + String(cases.length).padStart(2, '0');
      q('.d-chip').textContent = c.chip;
      q('.d-period').textContent = c.period;
      q('.d-title').textContent = c.long;
      q('.d-problem').textContent = c.problem;
      const dia = q('.d-dia'); dia.dataset.kind = c.kind; dia.classList.remove('in'); fillDiagram(dia);
      requestAnimationFrame(() => requestAnimationFrame(() => dia.classList.add('in')));
      q('.d-role').textContent = c.role;
      q('.d-stack').textContent = c.stack;
      const linkRow = q('.d-link-row');
      if (c.href) { linkRow.hidden = false; const a = q('.d-link'); a.href = c.href; a.textContent = c.hrefLabel + ' ↗'; } else { linkRow.hidden = true; }
      q('.d-approach').textContent = c.approach;
      q('.d-results').innerHTML = c.results.map((r) => '<div class="result"><b>' + esc(r.v) + '</b><span>' + esc(r.l) + '</span></div>').join('');
      drawer.scrollTop = 0;
    };
    const setUrl = (id) => {
      const u = new URL(location.href);
      id ? u.searchParams.set('case', id) : u.searchParams.delete('case');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    };
    const open = (id) => {
      const i = ids.indexOf(id); if (i < 0) return;
      idx = i; render(); setUrl(id);
      if (!document.body.classList.contains('drawer-open')) {
        lastFocus = document.activeElement;
        document.body.classList.add('drawer-open');
        drawer.removeAttribute('inert'); drawer.setAttribute('aria-hidden', 'false');
        setTimeout(() => q('.close').focus(), 60);
      }
    };
    const close = () => {
      document.body.classList.remove('drawer-open');
      drawer.setAttribute('inert', ''); drawer.setAttribute('aria-hidden', 'true');
      setUrl(null); idx = -1;
      lastFocus && lastFocus.focus && lastFocus.focus();
    };
    const step = (d) => { const i = (idx + d + cases.length) % cases.length; open(ids[i]); };
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-case]'); if (b) { e.preventDefault(); open(b.dataset.case); }
    });
    q('.close').addEventListener('click', close);
    q('.prev').addEventListener('click', () => step(-1));
    q('.next').addEventListener('click', () => step(1));
    q('.copy').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(location.href); say('Link copied'); } catch (e) { say('Copy failed: use the address bar'); }
    });
    document.querySelector('.scrim').addEventListener('click', close);
    drawer.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight' && !/INPUT|TEXTAREA/.test(e.target.tagName)) step(1);
      if (e.key === 'ArrowLeft' && !/INPUT|TEXTAREA/.test(e.target.tagName)) step(-1);
      if (e.key === 'Tab') { // keep focus inside the drawer
        const f = [...drawer.querySelectorAll('a[href],button:not([disabled])')].filter((el) => el.offsetParent);
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
    const start = new URL(location.href).searchParams.get('case');
    if (start) open(start);
  }

  /* ---------- buttons that pre-fill the contact topic ---------- */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-topic]'); const sel = document.querySelector('#contactForm select[name="topic"]');
    if (b && sel) { [...sel.options].forEach((o) => { if (o.text === b.dataset.topic) sel.value = o.value; }); }
  });

  /* ---------- contact form (FormSubmit, no account; email never in the page) ---------- */
  const FORM_ALIAS = 'fabc51317952bf1679e16e0fd2ac57af';
  const form = document.getElementById('contactForm');
  if (form) {
    const status = form.querySelector('.status-msg');
    const submit = form.querySelector('button[type="submit"]');
    const set = (m, k) => { status.textContent = m; status.className = 'status-msg' + (k ? ' ' + k : ''); };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!form.checkValidity()) { set('Please add your name, a valid email and a message.', 'err'); form.reportValidity(); return; }
      if (form.elements._honey.value) return;
      const f = form.elements;
      const data = {
        name: f.name.value.trim(), email: f.email.value.trim(), topic: f.topic.value, message: f.message.value.trim(),
        page: document.body.classList.contains('mode-geo') ? 'GEO page' : 'AI page',
        _subject: 'Portfolio: ' + f.topic.value + ' (from ' + f.name.value.trim() + ')',
        _replyto: f.email.value.trim(), _template: 'table', _captcha: 'false', _honey: ''
      };
      submit.disabled = true; set('Sending…');
      try {
        const res = await fetch('https://formsubmit.co/ajax/' + FORM_ALIAS, {
          method: 'POST', referrer: location.origin + '/',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data)
        });
        const out = await res.json().catch(() => ({}));
        if (res.ok && String(out.success) === 'true') { form.reset(); set('Thanks! Your message is on its way. I usually reply within a couple of days.', 'ok'); }
        else set('Something went wrong. Please try again, or reach out on LinkedIn.', 'err');
      } catch (err) { set('Could not send right now (network error). Please try again, or reach out on LinkedIn.', 'err'); }
      finally { submit.disabled = false; }
    });
  }
})();
