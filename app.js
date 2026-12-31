/* Draws each page from data.js. */
const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k in n && k !== 'list') n[k] = v; else n.setAttribute(k, v); }
  n.append(...kids.filter((k) => k !== null && k !== undefined));
  return n;
};
const euro = (n) => '€' + Math.round(n).toLocaleString('en-GB');
const store = {
  get(k, d) { try { const v = localStorage.getItem('sg-' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('sg-' + k, JSON.stringify(v)); } catch { /* private window: nothing is saved */ } }
};
const outside = (u) => /^https?:/.test(u);
const link = (t, u, cls) => el('a', { href: u, className: cls || '', ...(outside(u) ? { target: '_blank', rel: 'noopener' } : {}) }, t);
document.querySelectorAll('[data-checked]').forEach((n) => { n.textContent = CHECKED; });

/* ---------- Home: problems and search ---------- */
if ($('#problems')) {
  const list = $('#problems'), panel = $('#answer'), input = $('#q'), wide = matchMedia('(min-width: 900px)');
  let current = null;
  const fill = (t) => panel.replaceChildren(
    el('h2', { tabIndex: -1 }, t.title), el('p', { className: 'intro' }, t.intro),
    el('ol', { className: 'todo' }, ...t.steps.map((s) => el('li', {}, s))),
    el('div', { className: 'go' }, ...t.go.map((g) => { const a = link('', g[1]); a.append(el('span', {}, g[0]), el('small', {}, g[2])); return a; })),
    el('p', { className: 'tip' }, el('strong', {}, 'A student told us: '), t.tip));
  const place = () => {
    const b = current && list.querySelector('[data-id="' + current.id + '"]');
    if (wide.matches || !b) $('#ask-grid').append(panel); else b.after(panel);
    panel.hidden = !current;
  };
  const choose = (t, byUser) => {
    current = t;
    list.querySelectorAll('button').forEach((b) => b.setAttribute('aria-expanded', String(!!t && b.dataset.id === t.id)));
    if (t) fill(t);
    place();
    if (byUser) {
      history.replaceState(null, '', t ? '#' + t.id : location.pathname);
      if (t && !wide.matches) list.querySelector('[data-id="' + t.id + '"]').scrollIntoView({ block: 'start' });
    }
  };
  const draw = () => {
    const q = input.value.trim();
    const topics = q ? searchTopics(q) : TOPICS;
    const links = q ? searchLinks(q) : [];
    const urgent = q ? searchUrgent(q) : null;
    $('#ask-grid').append(panel);
    list.replaceChildren(...topics.map((t) => { const b = el('button', { type: 'button' }, t.say); b.dataset.id = t.id; b.setAttribute('aria-controls', 'answer'); b.onclick = () => choose(current && current.id === t.id && !wide.matches ? null : t, true); return b; }));
    $('#urgent').hidden = !urgent;
    if (urgent) $('#urgent').replaceChildren(el('a', { href: 'tel:' + urgent.num, className: 'num' }, urgent.num), el('p', {}, urgent.text));
    $('#found').hidden = !links.length;
    $('#found-links').replaceChildren(...links.map((l) => el('li', {}, link(l.t, l.u))));
    $('#none').hidden = !(q && !topics.length && !links.length && !urgent);
    $('#count').textContent = q ? topics.length + (topics.length === 1 ? ' answer' : ' answers') + ' and ' + links.length + (links.length === 1 ? ' link' : ' links') : '';
    if (q) choose(wide.matches ? topics[0] || null : null);
    else choose(current && topics.includes(current) ? current : wide.matches ? TOPICS[0] : null);
  };
  const fromHash = () => { const t = TOPICS.find((x) => '#' + x.id === location.hash); if (t) { input.value = ''; current = t; draw(); choose(t); (wide.matches ? $('#ask') : list.querySelector('[data-id="' + t.id + '"]')).scrollIntoView(); } return !!t; };
  input.addEventListener('input', draw);
  $('#search').addEventListener('submit', (e) => { e.preventDefault(); const b = list.querySelector('button'); if (b && !wide.matches && !current) b.click(); });
  wide.addEventListener('change', () => { if (wide.matches && !current && !input.value) choose(TOPICS[0]); else place(); });
  addEventListener('hashchange', fromHash);
  if (!fromHash()) draw();
}

/* ---------- Just arrived: the steps ---------- */
if ($('#steps')) {
  let who = store.get('who', 'non'), done = store.get('done', {});
  const draw = () => {
    const list = STEPS.filter((s) => s.who === 'all' || s.who === who);
    document.querySelectorAll('[data-who]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.who === who)));
    $('#dates').hidden = who === 'eu';
    $('#progress').textContent = list.filter((s) => done[s.id]).length + ' of ' + list.length + ' done';
    $('#steps').replaceChildren(...list.map((s) => {
      const box = el('input', { type: 'checkbox', checked: !!done[s.id] });
      const li = el('li', { className: done[s.id] ? 'done' : '' },
        el('div', { className: 'what' }, el('h3', {}, s.name), el('p', { className: 'when' }, s.when), el('p', {}, s.what)),
        el('div', { className: 'need' }, el('strong', {}, 'You need'), el('p', {}, s.need)),
        el('div', { className: 'act' }, link(s.cta, s.url), el('label', {}, box, 'Done', el('span', { className: 'sr' }, ': ' + s.name))));
      box.onchange = () => { done = { ...done, [s.id]: box.checked }; store.set('done', done); li.className = box.checked ? 'done' : ''; $('#progress').textContent = list.filter((x) => done[x.id]).length + ' of ' + list.length + ' done'; };
      return li;
    }));
  };
  document.querySelectorAll('[data-who]').forEach((b) => { b.onclick = () => { who = b.dataset.who; store.set('who', who); draw(); }; });
  $('#print').onclick = () => print();

  const shift = (v, months) => { const [y, m, d] = v.split('-').map(Number); const last = new Date(y, m + months, 0).getDate(); return new Date(y, m - 1 + months, Math.min(d, last)); };
  const show = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const ok = (v) => /^20\d\d-\d\d-\d\d$/.test(v);
  const dates = () => {
    const a = $('#arrive').value, x = $('#expire').value;
    store.set('arrive', a); store.set('expire', x);
    $('#validate-by').textContent = ok(a) ? show(shift(a, 3)) : 'Add your arrival date';
    $('#renew-from').textContent = ok(x) ? show(shift(x, -4)) + ' to ' + show(shift(x, -2)) : 'Add your visa’s end date';
  };
  $('#arrive').value = store.get('arrive', ''); $('#expire').value = store.get('expire', '');
  $('#arrive').oninput = dates; $('#expire').oninput = dates;
  draw(); dates();
}

/* ---------- Sliders shared by both calculators ---------- */
function sliders(box, rows, onChange) {
  const v = {};
  box.replaceChildren(...rows.map((r) => {
    v[r.id] = r.value;
    const out = el('output', {}, r.show(r.value));
    const input = el('input', { type: 'range', min: r.min, max: r.max, step: r.step, value: r.value, id: 's-' + r.id });
    input.setAttribute('aria-valuetext', r.show(r.value));
    input.oninput = () => { v[r.id] = Number(input.value); out.textContent = r.show(v[r.id]); input.setAttribute('aria-valuetext', out.textContent); onChange(v); };
    return el('div', { className: 'slide' }, el('div', {}, el('label', { htmlFor: 's-' + r.id }, r.name), out), input);
  }));
  onChange(v);
}
if ($('#move')) {
  sliders($('#move'), [
    { id: 'rent', name: 'Monthly rent', min: 300, max: 1800, step: 10, value: 850, show: euro },
    { id: 'dep', name: 'Deposit', min: 0, max: 3, step: 1, value: 2, show: (n) => n + (n === 1 ? ' month' : ' months') },
    { id: 'fee', name: 'Application or agency fees', min: 0, max: 1500, step: 10, value: 550, show: euro }
  ], (v) => {
    $('#move-total').textContent = euro(v.rent * (1 + v.dep) + v.fee);
    $('#move-back').textContent = v.dep ? euro(v.rent * v.dep) + ' of this is a deposit. You get it back at the end if the room is in good condition.' : 'There is no deposit in this total.';
    $('#visale-note').textContent = v.rent <= 1000 ? 'Visale can cover this rent without proof of income, if you are under 30.' : v.rent <= 1940 ? 'Above €1,000 with bills, Visale asks for proof of income of more than €2,000 a month.' : '';
  });
}
if ($('#homes')) {
  const draw = (max) => {
    document.querySelectorAll('[data-max]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.max) === max)));
    const show = HOMES.filter((h) => h.rent <= max);
    $('#homes-count').textContent = show.length + ' places to check';
    $('#homes').replaceChildren(...show.map((h) => el('li', {}, el('div', {}, el('h3', {}, h.name), el('p', {}, h.where)), el('div', {}, el('p', { className: 'price' }, h.price), el('p', {}, h.note)), link('Visit website', h.url))));
  };
  document.querySelectorAll('[data-max]').forEach((b) => { b.onclick = () => draw(Number(b.dataset.max)); });
  draw(9999);
}
if ($('#budget')) {
  sliders($('#budget'), [
    { id: 'inc', name: 'Money I have each month', min: 300, max: 2500, step: 10, value: 1000, show: euro },
    { id: 'rent', name: 'Rent', min: 0, max: 1600, step: 10, value: 800, show: euro },
    { id: 'food', name: 'Food', min: 50, max: 600, step: 10, value: 250, show: euro },
    { id: 'move', name: 'Transport', min: 0, max: 150, step: 5, value: 70, show: euro },
    { id: 'phone', name: 'Phone', min: 0, max: 60, step: 1, value: 10, show: euro },
    { id: 'fun', name: 'Leisure and other', min: 0, max: 600, step: 10, value: 150, show: euro }
  ], (v) => {
    const left = v.inc - v.rent - v.food - v.move - v.phone - v.fun;
    $('#left-word').textContent = left < 0 ? 'You are short each month by' : 'Left over each month';
    $('#left').textContent = euro(Math.abs(left));
    const share = v.inc ? Math.round(v.rent / v.inc * 100) : 0;
    $('#left-note').textContent = 'Rent takes ' + share + '% of your money.' + (left < 0 ? ' A cheaper room makes the biggest difference.' : '');
  });
}
if ($('#all-links')) $('#all-links').replaceChildren(...LINKS.map((g) => el('div', {}, el('h2', {}, g.name), el('ul', {}, ...g.links.map((l) => el('li', {}, link(l[0], l[1])))))));
