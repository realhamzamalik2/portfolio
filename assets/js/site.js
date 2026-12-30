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

  /* ---------- AI | GEO switch: sliding pill, hover peek, slide then go ---------- */
  const sw = document.querySelector('.mode-switch');
  if (sw) {
    const pill = sw.querySelector('.pill');
    const cur = () => sw.querySelector('[aria-current="page"]');
    const moveTo = (el, extra = 0, side = 0) => {
      if (!el || !pill) return;
      pill.style.left = (el.offsetLeft - (side < 0 ? extra : 0)) + 'px';
      pill.style.width = (el.offsetWidth + extra) + 'px';
    };
    const place = () => moveTo(cur());
    // arrive from the other side, so the pill slides into place
    let from = null;
    try { from = sessionStorage.getItem('swFrom'); sessionStorage.removeItem('swFrom'); } catch (e) {}
    const fromEl = from && sw.querySelector(`[data-mode="${from}"]`);
    if (fromEl && fromEl !== cur() && !reduce.matches) {
      pill.classList.add('no-anim'); moveTo(fromEl);
      requestAnimationFrame(() => requestAnimationFrame(() => { pill.classList.remove('no-anim'); place(); }));
    } else { place(); }
    window.addEventListener('resize', place);
    document.fonts && document.fonts.ready.then(place);
    sw.querySelectorAll('a').forEach((a) => {
      if (a === cur()) return;
      const side = a.offsetLeft > cur().offsetLeft ? 1 : -1;
      a.addEventListener('mouseenter', () => moveTo(cur(), 8, side));
      a.addEventListener('mouseleave', () => { if (!sw.classList.contains('going')) place(); });
      a.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        try { sessionStorage.setItem('swFrom', cur().dataset.mode); } catch (err) {}
        if (reduce.matches) return;
        e.preventDefault();
        sw.classList.add('going'); a.classList.add('to'); moveTo(a);
        setTimeout(() => { location.href = a.href; }, 300);
      });
    });
  }

  /* ---------- diagrams: one SVG source per kind, cloned where needed ---------- */
  const fillDiagram = (el) => {
    const tpl = document.getElementById('dia-' + el.dataset.kind);
    if (tpl) { el.innerHTML = ''; el.appendChild(tpl.content.cloneNode(true)); }
  };
  document.querySelectorAll('.dia[data-kind]').forEach(fillDiagram);




  /* ---------- how i work ---------- */
  document.querySelectorAll('.hw').forEach((hw) => {
    const steps = [...hw.querySelectorAll('.hw-step')];
    const list = hw.querySelector('.hw-steps');
    const set = (n) => {
      hw.dataset.active = n;
      steps.forEach((s, i) => { s.classList.toggle('on', i === n - 1); s.classList.toggle('done', i < n - 1); });
      list.style.setProperty('--p', steps.length > 1 ? (n - 1) / (steps.length - 1) : 0);
      hw.querySelector('.hw-i').textContent = n;
      hw.querySelector('.hw-t').textContent = steps[n - 1].querySelector('h4').textContent;
    };
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => { if (e.isIntersecting) set(+e.target.dataset.s); });
    }, { rootMargin: '-45% 0px -45% 0px' });
    steps.forEach((s) => {
      io.observe(s);
      s.addEventListener('click', (e) => { if (!e.target.closest('.hw-tool')) set(+s.dataset.s); });
    });
  });
  document.querySelectorAll('.hw-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.hw-tab').forEach((x) => x.setAttribute('aria-selected', String(x === tab)));
      document.querySelectorAll('.hw').forEach((h) => { h.hidden = h.dataset.fw !== tab.dataset.fw; });
      const h = document.querySelector(`.hw[data-fw="${tab.dataset.fw}"]`);
      h && h.querySelectorAll('.dia').forEach((d) => d.classList.add('in'));
    });
  });
  /* ---------- end how i work ---------- */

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

  /* ---------- hero: an "attention graph" around the portrait ----------
     Points drift around the photo, joined to it by lines whose weight pulses,
     like attention weights. It stays on the photo side and fades before the text. */
  const canvas = document.querySelector('.hero canvas');
  const portrait = document.querySelector('.hero .portrait-frame');
  if (canvas && canvas.getContext && portrait) {
    const ctx = canvas.getContext('2d');
    const hero = canvas.parentElement;
    let W = 0, H = 0, dpr = 1, cx = 0, cy = 0, R = 200, raf = 0, visible = true, t = 0;
    let colLine = '#CDD2D9', colAcc = '#7FA51A';
    const pointer = { x: -9999, y: -9999 };
    const nodes = Array.from({ length: 28 }, (_, i) => ({
      a: (i / 28) * Math.PI * 2 + Math.random() * 0.2, r: 0.85 + Math.random() * 0.75,
      spin: (Math.random() < 0.5 ? -1 : 1) * (0.0006 + Math.random() * 0.0012),
      ph: Math.random() * Math.PI * 2, sp: 0.4 + Math.random() * 0.8
    }));
    const readColors = () => {
      const cs = getComputedStyle(document.body);
      colLine = cs.getPropertyValue('--dot').trim() || colLine;
      colAcc = cs.getPropertyValue('--accent-strong').trim() || colAcc;
    };
    const measure = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cr = canvas.getBoundingClientRect(), pr = portrait.getBoundingClientRect();
      W = cr.width; H = cr.height;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx = pr.left - cr.left + pr.width / 2; cy = pr.top - cr.top + pr.height / 2;
      R = Math.max(pr.width, pr.height) * 0.62;
    };
    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      const pts = nodes.map((n) => {
        const x = cx + Math.cos(n.a) * R * n.r * 1.0, y = cy + Math.sin(n.a) * R * n.r * 0.95;
        let w = Math.pow(Math.max(0, Math.sin(t * n.sp + n.ph)), 6);
        const d = Math.hypot(x - pointer.x, y - pointer.y);
        w = Math.max(w, Math.exp(-(d * d) / (2 * 90 * 90)));
        return { x, y, w };
      });
      for (let i = 0; i < pts.length; i++) {             // faint ring between neighbours
        const p = pts[i], q = pts[(i + 1) % pts.length];
        ctx.globalAlpha = 0.35; ctx.strokeStyle = colLine; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
      }
      for (const p of pts) {                              // attention lines into the photo
        ctx.globalAlpha = 0.18 + p.w * 0.75; ctx.strokeStyle = p.w > 0.25 ? colAcc : colLine; ctx.lineWidth = 1 + p.w * 1.6;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(cx, cy); ctx.stroke();
      }
      for (const p of pts) {
        ctx.globalAlpha = 0.6 + p.w * 0.4; ctx.fillStyle = p.w > 0.25 ? colAcc : colLine;
        ctx.beginPath(); ctx.arc(p.x, p.y, 2.2 + p.w * 3.2, 0, 6.283); ctx.fill();
        if (p.w > 0.5) { ctx.globalAlpha = (p.w - 0.5) * 0.5; ctx.beginPath(); ctx.arc(p.x, p.y, 9 + p.w * 6, 0, 6.283); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
    };
    const tick = () => {
      raf = 0; if (!visible) return;
      t += 0.016; nodes.forEach((n) => { n.a += n.spin; });
      draw(); raf = requestAnimationFrame(tick);
    };
    const start = () => { if (!raf && !reduce.matches) raf = requestAnimationFrame(tick); };
    const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
    readColors(); measure(); draw();
    window.addEventListener('resize', () => { measure(); draw(); });
    window.addEventListener('load', () => { measure(); draw(); });
    window.addEventListener('themechange', () => requestAnimationFrame(() => { readColors(); draw(); }));
    hero.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; });
    hero.addEventListener('pointerleave', () => { pointer.x = pointer.y = -9999; });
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
      q('.d-tools').innerHTML = c.toolsHtml || ''; // built by the page generator, not user input
      const linkRow = q('.d-link-row');
      if (c.href) { linkRow.hidden = false; const a = q('.d-link'); a.href = c.href; a.textContent = c.hrefLabel + ' ↗'; } else { linkRow.hidden = true; }
      q('.d-approach').textContent = c.approach;
      const sh = q('.d-shots');
      if (sh) {
        sh.hidden = !(c.shots && c.shots.length);
        sh.innerHTML = (c.shots || []).map((s) => `<figure><a href="${s.src}" target="_blank" rel="noopener"><img src="${s.src}" alt="${s.cap.replace(/"/g, '&quot;')}" loading="lazy"></a><figcaption>${s.cap}</figcaption></figure>`).join('');
      }
      const bibRow = q('.d-bib-row'); bibRow.hidden = !c.bib; q('.d-bib').dataset.bib = c.id;
      const note = q('.d-note'); note.hidden = !c.note; note.textContent = c.note || '';
      const fig = q('.d-video'), vid = fig.querySelector('video');
      if (c.video) {
        fig.hidden = false; fig.querySelector('figcaption').textContent = c.videoCaption || '';
        if (vid.getAttribute('src') !== c.video) { vid.poster = c.poster || ''; vid.src = c.video; }
        vid.style.aspectRatio = c.ratio || '';
        if (!reduce.matches) { const p = vid.play(); p && p.catch(() => {}); }
      } else { vid.pause(); fig.hidden = true; }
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
      const v = q('.d-video video'); v && v.pause();
      document.body.classList.remove('drawer-open');
      drawer.setAttribute('inert', ''); drawer.setAttribute('aria-hidden', 'true');
      setUrl(null); idx = -1;
      lastFocus && lastFocus.focus && lastFocus.focus();
    };
    const step = (d) => { const i = (idx + d + cases.length) % cases.length; open(ids[i]); };
    document.addEventListener('click', async (e) => {
      const bb = e.target.closest('[data-bib]');
      if (bb) {
        e.preventDefault();
        const c = cases.find((x) => x.id === bb.dataset.bib);
        if (!c || !c.bib) return;
        try { await navigator.clipboard.writeText(c.bib); say('BibTeX copied'); } catch (err) { say('Copy failed'); }
        return;
      }
      const b = e.target.closest('[data-case]');
      if (b) {
        e.preventDefault(); open(b.dataset.case);
        if (b.dataset.goto === 'shots') setTimeout(() => { const s = document.querySelector('.drawer .d-shots'); s && !s.hidden && s.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 380);
      }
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
