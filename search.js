/* Search: understands accents, small typos, French words and full questions. */
const STOP = new Set(('a an the i im me my mine you your we our us it its is are was be been do does did can could cant cannot will would should to of in on at for from with without and or but not no if so as by about into how what whats when where which who why get got getting have has had need needs want find finding open opening make help please there this that am any some new much many long good best le la les un une des du de je mon ma mes comment ou est et pour en au').split(' '));
const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '');
const words = (s) => fold(s).split(/[^a-z0-9]+/).filter(Boolean);

/* Number of single-letter changes between two words, up to a limit. Swapped letters count once. */
function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2 = [], prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + same);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], prev2[j - 2] + 1);
    }
    prev2 = prev; prev = row;
  }
  return prev[b.length];
}
function wordScore(q, list) {
  let best = 0;
  const slack = q.length >= 8 ? 2 : q.length >= 5 ? 1 : 0;
  for (const w of list) {
    let s = 0;
    if (w === q) s = 10;
    else if (q.length >= 3 && w.startsWith(q)) s = 7;
    else if (w.length >= 4 && q.startsWith(w) && q.length - w.length <= 3) s = 6;
    else if (slack && w.length >= 4 && w[0] === q[0] && distance(q, w, slack) <= slack) s = 4;
    if (s > best) best = s;
  }
  return best;
}
function rank(items, query) {
  const all = words(query);
  const useful = all.filter((w) => !STOP.has(w));
  const qs = useful.length ? useful : all;
  if (!qs.length) return [];
  const table = items.map((it) => qs.map((q) => Math.max(wordScore(q, it.keys) * 2, wordScore(q, it.text)) + (it.main && wordScore(q, it.main) >= 7 ? 8 : 0)));
  /* A word that fits few answers ("SIM") counts for more than one that fits many ("card"). */
  const weight = qs.map((_, k) => 1 / Math.sqrt(Math.max(1, table.filter((row) => row[k] >= 12).length)));
  return items.map((it, i) => {
    const score = table[i].reduce((sum, s, k) => sum + s * (qs.length > 1 ? weight[k] : 1), 0);
    return { it, i, score };
  }).filter((r) => r.score >= 4).sort((a, b) => b.score - a.score || a.i - b.i);
}
const T_INDEX = TOPICS.map((t) => ({ ref: t, main: words(t.title + ' ' + t.id).filter((w) => !STOP.has(w)), keys: words(t.words + ' ' + t.say.replace(/bank account$/, '')).filter((w) => !STOP.has(w)), text: words([t.title, t.intro, ...t.steps, ...t.go.map((g) => g[0] + ' ' + g[2])].join(' ')).filter((w) => !STOP.has(w)) }));
const L_INDEX = [
  ...HOMES.map((h) => ({ ref: { t: h.name + ', ' + h.price.toLowerCase(), u: h.url }, keys: words(h.name + ' ' + h.words), text: words(h.where) })),
  ...LINKS.flatMap((g) => g.links.map((l) => ({ ref: { t: l[0], u: l[1] }, keys: words(l[0]), text: words(g.name) })))
];
function searchTopics(q) {
  const r = rank(T_INDEX, q);
  return r.length ? r.filter((x) => x.score >= r[0].score * 0.45).map((x) => x.it.ref) : [];
}
function searchLinks(q) {
  const seen = new Set();
  return rank(L_INDEX, q).filter((x) => x.score >= 8 && !seen.has(x.it.ref.u) && seen.add(x.it.ref.u)).slice(0, 5).map((x) => x.it.ref);
}
function searchUrgent(q) {
  const f = ' ' + words(q).join(' ') + ' ', ws = words(q);
  return URGENT.find((u) => u.phrases.some((p) => f.includes(' ' + words(p).join(' ') + ' ')) || ws.some((w) => words(u.words).some((k) => k === w || (w.length >= 6 && k[0] === w[0] && distance(w, k, 1) <= 1)))) || null;
}
