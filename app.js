{
// Лист із запрошенням або зміною пароля веде на головну: передаємо його сторінці модератора
if (/(^|[#&])(access_token|error_code)=/.test(location.hash)) location.replace('mod.html' + location.hash);
const $ = id => document.getElementById(id);
const demo = !CONFIG.url;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const NS = 'http://www.w3.org/2000/svg';
const sv = (tag, at = {}, ...kids) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); e.append(...kids); return e; };
const num = n => n.toLocaleString('uk-UA');
const plural = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a > 1 && a < 5 && (b < 12 || b > 14) ? few : many; };
const people = n => num(n) + ' ' + plural(n, 'відповідь', 'відповіді', 'відповідей');

const COUNTRY = { UA:'Україна', PL:'Польща', DE:'Німеччина', CZ:'Чехія', GB:'Велика Британія', US:'США', CA:'Канада', IT:'Італія', ES:'Іспанія', PT:'Португалія', FR:'Франція', NL:'Нідерланди', BE:'Бельгія', AT:'Австрія', CH:'Швейцарія', IE:'Ірландія', NO:'Норвегія', SE:'Швеція', FI:'Фінляндія', DK:'Данія', IS:'Ісландія', EE:'Естонія', LV:'Латвія', LT:'Литва', SK:'Словаччина', HU:'Угорщина', RO:'Румунія', MD:'Молдова', BG:'Болгарія', GR:'Греція', CY:'Кіпр', MT:'Мальта', HR:'Хорватія', SI:'Словенія', RS:'Сербія', ME:'Чорногорія', MK:'Північна Македонія', AL:'Албанія', LU:'Люксембург', TR:'Туреччина', GE:'Грузія', AZ:'Азербайджан', AM:'Вірменія', KZ:'Казахстан', IL:'Ізраїль', AE:'ОАЕ', EG:'Єгипет', TH:'Таїланд', ID:'Індонезія', VN:'В\'єтнам', CN:'Китай', JP:'Японія', KR:'Південна Корея', IN:'Індія', AU:'Австралія', NZ:'Нова Зеландія', MX:'Мексика', BR:'Бразилія', AR:'Аргентина', other:'Інша країна' };
const GENDER = { f:'Жінки', m:'Чоловіки' };
const AGES = ['16-17', '18-24', '25-34', '35-44', '45-54', '55-64', '65+'];
const ERR = {
  no_consent: 'Поставте позначку про згоду: без неї ми не можемо прийняти відповідь.',
  bad_word: 'Кожен рік опишіть одним словом: від 2 до 24 літер, без пробілів.',
  bad_wish: 'Напишіть побажання: від 3 до 140 символів.',
  has_contact: 'Приберіть із побажання посилання, пошту чи номер телефону.',
  bad_fields: 'Перевірте, чи обрано стать, вік, країну й область.',
  bad_contact: 'Перевірте контакт: потрібна пошта, посилання з https:// або нік із @.',
  too_many: 'З вашої мережі надійшло забагато відповідей. Спробуйте за годину.',
  closed: 'Збір відповідей завершено.',
  net: 'Не вдалося надіслати. Перевірте інтернет і спробуйте ще раз: написане лишилося на місці.'
};

async function rpc(fn, args = {}) {
  let r;
  try {
    r = await fetch(CONFIG.url + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: CONFIG.key, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  } catch { throw new Error('net'); }
  const t = await r.text();
  let d = null; try { d = t ? JSON.parse(t) : null; } catch {}
  if (!r.ok) throw new Error(ERR[d?.message] ? d.message : 'net');
  return d;
}

// Хрестик, орнамент, заголовок ---------------------------------------------
let wishes = [];
const RED = '#b3151d', calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const cross = (cells, u, col, k = .36) => `<path d="${cells.map(([x, y]) => `M${x * u + u * .16} ${y * u + u * .16}l${u * .68} ${u * .68}m0 ${-u * .68}l${-u * .68} ${u * .68}`).join('')}" stroke="${col}" stroke-width="${u * k}" stroke-linecap="round" fill="none"/>`;
async function title() {
  const h = $('ttl'), text = h.dataset.t; try { await document.fonts.load('800 40px SSX', text); } catch {}
  const w4 = text.split(' '), lines = innerWidth <= 1000 && innerWidth > 600 ? [w4.slice(0, 2).join(' '), w4.slice(2).join(' ')] : w4, c = el('canvas'), g = c.getContext('2d', { willReadFrequently: true }), S = 25, H = 24;
  const f = `800 ${S}px SSX, sans-serif`; g.font = f; const w = Math.ceil(Math.max(...lines.map(l => g.measureText(l).width))) + 1;
  c.width = w; c.height = H * lines.length; g.font = f; lines.forEach((l, i) => g.fillText(l, 0, H * i + 20));
  const d = g.getImageData(0, 0, c.width, c.height).data, cells = [];
  for (let y = 0; y < c.height; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 125) cells.push([x, y]);
  const top = Math.min(...cells.map(k => k[1])), bot = Math.max(...cells.map(k => k[1])) + 1;
  const s = sv('svg', { viewBox: `0 ${top * 10} ${w * 10} ${(bot - top) * 10}`, 'aria-hidden': 'true' }); s.innerHTML = cross(cells, 10, '#a50f18', .48);
  h.replaceChildren(el('span', { className: 'sr', textContent: text }), s);
}

// Вишита мапа ---------------------------------------------------------------
let cloth = null, chosen = '';
const swatch = id => { // збільшений зразок візерунка
  const by = {}, n = STITCH[id].r.length < 4 ? 13 : Math.min(15, STITCH[id].r.length), w = 40;
  for (let y = 0; y < n; y++) for (let x = 0; x < w; x++) { const c = Cloth.pick(id, x, y); if (c) (by[c] ||= []).push([x, y]); }
  const s = sv('svg', { viewBox: `0 0 ${w * 8} ${n * 8}`, 'aria-hidden': 'true', class: 'sw' }); s.innerHTML = Object.entries(by).map(([c, k]) => cross(k, 8, c)).join(''); return s;
};
function region(id) {
  chosen = id; cloth?.select(id);
  for (const e of $('ukr').querySelectorAll('.hit')) e.setAttribute('aria-pressed', e.dataset.id === id);
  if (!id) return $('reg').replaceChildren(el('h2', { textContent: 'Торкніться області' }), el('p', { textContent: 'Побачите її візерунок, кольори й те, скільки людей звідти вже відповіли.' }));
  const s = STITCH[id], n = P?.region?.items.find(x => x.k === id)?.n, src = s.s.flatMap((k, i) => [i ? ', ' : '', el('a', { href: SRC[k][1], textContent: SRC[k][0], target: '_blank', rel: 'noopener' })]);
  $('reg').replaceChildren(el('h2', { textContent: regionName(id) + (/ка$/.test(regionName(id)) ? ' область' : '') }), swatch(id), el('p', { textContent: s.t }), el('p', { textContent: n ? 'Звідси вже ' + people(n) + '.' : 'Звідси поки менше ніж 5 відповідей.', className: 'cnt' }),
    el('p', { className: 'hint' }, 'За мотивами. Джерела: ', ...src), el('button', { className: 'small', type: 'button', textContent: 'Показати всю мапу', onclick: () => region('') }));
}
{
  const s = sv('svg', { viewBox: `0 0 ${MAP.box[0]} ${MAP.box[1]}`, role: 'group', 'aria-label': 'Вишита мапа України: оберіть область' });
  for (const [id, m] of Object.entries(MAP.regions)) {
    const a = { class: 'hit', 'data-id': id, tabindex: 0, role: 'button', 'aria-label': m.name, 'aria-pressed': false }, e = m.d ? sv('path', { ...a, d: m.d }) : sv('circle', { ...a, cx: m.dot[0], cy: m.dot[1], r: 18 });
    e.addEventListener('click', () => region(chosen === id ? '' : id)); e.addEventListener('keydown', v => { if (v.key === 'Enter' || v.key === ' ') { v.preventDefault(); region(chosen === id ? '' : id); } });
    e.addEventListener('pointermove', v => v.pointerType === 'mouse' && tipOn(v, m.name)); e.addEventListener('pointerleave', () => tip.hidden = true);
    s.append(e);
  }
  $('ukr').append(s);
}

// Побажання: рядок, картки, пересилання -------------------------------------
let from = 0, own = null, shared = '';
const siteUrl = CONFIG.site || location.href.split('#')[0];
function share(w) {
  shared = `«${w}»`; $('st').textContent = w;
  $('stg').href = 'https://t.me/share/url?url=' + encodeURIComponent(siteUrl) + '&text=' + encodeURIComponent(shared);
  $('sys').hidden = !navigator.share; $('scp').textContent = 'Скопіювати'; $('share').showModal();
}
$('sx').addEventListener('click', () => $('share').close());
$('sys').addEventListener('click', () => navigator.share({ text: shared, url: siteUrl }).catch(() => {}));
$('scp').addEventListener('click', async () => { try { await navigator.clipboard.writeText(shared + '\n' + siteUrl); $('scp').textContent = 'Скопійовано'; } catch { getSelection().selectAllChildren($('st')); $('scp').textContent = 'Виділено, скопіюйте'; } });
function belt() {
  $('line').hidden = !wishes.length; if (!wishes.length) return;
  let list = wishes.slice(0, 24); while (list.length < 8) list = [...list, ...list];
  const half = dup => el('div', { className: 'lane', ariaHidden: dup ? 'true' : null }, ...list.map(w => el('button', { type: 'button', textContent: w, title: 'Переслати', tabIndex: dup ? -1 : 0, onclick: () => share(w) })));
  $('run').replaceChildren(half(false), half(true)); $('run').style.setProperty('--t', list.join('').length * .17 + 's');
}
let held = false;
$('hold').addEventListener('click', () => { held = !held; $('line').classList.toggle('held', held); $('hold').setAttribute('aria-pressed', held); $('hold').textContent = held ? 'Продовжити' : 'Зупинити'; });
function wall() {
  const n = 9, list = []; for (let i = 0; i < Math.min(n, wishes.length); i++) list.push(wishes[(from + i) % wishes.length]);
  $('wall').replaceChildren(...list.map(w => el('div', { className: 'piece' + (w === own ? ' own' : '') }, el('p', { textContent: w }), el('button', { className: 'small', type: 'button', textContent: 'Переслати', onclick: () => share(w) }))));
  $('more').hidden = wishes.length <= n; $('none').hidden = wishes.length > 0; belt();
}
$('more').addEventListener('click', () => { from = (from + 9) % wishes.length; wall(); });
if (CONFIG.channel) { $('chan').href = 'https://t.me/' + CONFIG.channel; $('chan').hidden = false; }

function rnd(seed) { let a = seed; return () => { a = a * 16807 % 2147483647; return a / 2147483647; }; }
// Портрет ------------------------------------------------------------------
const SCALE = ['', '#efc3bd', '#df8f89', '#c95450', '#a81d23', '#6f0c13'], NONE = '#ddd7ca';
function cloud(box, items, dark) {
  const max = Math.sqrt(items[0]?.n || 1), r = rnd(9), big = box.clientWidth < 420 ? 62 : 84;
  box.replaceChildren(...(items.length ? items.slice(0, 40).map((x, i) => ({ x, i, s: r() })).sort((a, b) => a.s - b.s).map(({ x }) => {
    const q = Math.sqrt(x.n) / max, e = el('span', { textContent: x.k, title: people(x.n) });
    e.style.fontSize = Math.round(19 + (big - 19) * q ** 1.6) + 'px'; e.style.setProperty('--c', q > .8 ? '#b3151d' : q > .5 ? '#23406b' : '#5d6b80'); return e;
  }) : [el('p', { className: 'hint', textContent: 'Слово з\'явиться тут, коли його напишуть щонайменше троє.' })]));
}
function bars(box, items, name, all) {
  const max = Math.max(1, ...items.map(x => x.n));
  box.replaceChildren(...items.map(x => { const i = el('i'); i.style.width = x.n / max * 100 + '%'; return el('div', { className: 'row', title: people(x.n) }, el('span', { textContent: name(x.k) }), i, el('b', { textContent: all ? pct(x.n, all) : num(x.n) })); }));
  if (!items.length) box.append(el('p', { className: 'hint', textContent: 'Поки замало відповідей.' }));
}
const pct = (n, all) => { const p = n / all * 100; return (p > 0 && p < 1 ? '<1' : Math.round(p)) + '%'; };
const tip = $('tip');
function tipOn(e, t) { tip.textContent = t; tip.hidden = false; const b = tip.getBoundingClientRect(), p = e.clientX === undefined ? e.target.getBoundingClientRect() : null, x = p ? p.x + p.width / 2 : e.clientX, y = p ? p.y : e.clientY; tip.style.left = Math.min(innerWidth - b.width - 8, Math.max(8, x - b.width / 2)) + 'px'; tip.style.top = Math.max(8, y - b.height - 14) + 'px'; }
function shade(n, max) { return n ? SCALE[1 + Math.min(4, Math.floor(Math.sqrt(n / max) * 4.999))] : NONE; }
function drawMap(items) {
  const by = Object.fromEntries(items.map(x => [x.k, x.n])), max = Math.max(1, ...items.map(x => x.n));
  const s = sv('svg', { viewBox: `0 0 ${MAP.box[0]} ${MAP.box[1]}`, role: 'group', 'aria-label': 'Мапа України: кількість відповідей за областями' });
  for (const [id, m] of Object.entries(MAP.regions)) {
    const n = by[id], t = m.name + ': ' + (n ? people(n) : 'менше ніж 5 відповідей');
    const a = { class: 'r', fill: shade(n, max), tabindex: 0, role: 'img', 'aria-label': t };
    const e = m.d ? sv('path', { ...a, d: m.d }) : sv('circle', { ...a, cx: m.dot[0], cy: m.dot[1], r: 9 });
    e.addEventListener('pointermove', ev => tipOn(ev, t)); e.addEventListener('focus', ev => tipOn(ev, t));
    for (const o of ['pointerleave', 'blur']) e.addEventListener(o, () => tip.hidden = true);
    s.append(e);
  }
  $('map').replaceChildren(s);
}
let P = null;
const regionName = k => MAP.regions[k]?.name || k;
function portrait(p) {
  P = p; const has = p.total >= 10;
  $('empty').hidden = has; $('full').hidden = !has; $('sum').hidden = !has;
  if (!has) return;
  const day = new Date(p.day + 'T12:00:00').toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' });
  $('sum').textContent = `${people(p.total)} станом на ${day}. Портрет оновлюється після кожних десяти нових.`;
  cloud($('cYear'), p.year_words); cloud($('cNext'), p.next_words); cloud($('cThemes'), p.themes);
  drawMap(p.region.items);
  $('mapNote').textContent = 'Що темніша область, то більше відповідей. Сірі: менше ніж 5. Мапа залежить і від того, скільки людей живе в області.';
  bars($('bRegion'), p.region.items.slice(0, 7), regionName);
  bars($('bCountry'), p.country.items.slice(0, 6), k => COUNTRY[k] || k);
  const abroad = p.country.items.reduce((s, x) => s + (x.k === 'UA' ? 0 : x.n), 0) + (p.country.hidden || 0);
  if (abroad >= 5) $('bCountry').append(el('p', { className: 'hint', textContent: 'З-за кордону разом: ' + people(abroad) + '.' }));
  bars($('bGender'), p.gender.items, k => GENDER[k], p.total);
  if (p.gender_x) $('bGender').append(el('p', { className: 'hint', textContent: 'Інше або не вказано: ' + num(p.gender_x) }));
  bars($('bAge'), AGES.map(k => p.age.items.find(x => x.k === k)).filter(Boolean), k => k, p.total);
  $('lists').replaceChildren(...[['2026 рік', p.year_words], ['2027 рік', p.next_words], ['Побажання', p.themes], ['Області', p.region.items.map(x => ({ k: regionName(x.k), n: x.n }))], ['Країни', p.country.items.map(x => ({ k: COUNTRY[x.k] || x.k, n: x.n }))]].map(([t, a]) =>
    el('table', {}, el('caption', { textContent: t }), el('tbody', {}, ...a.map(x => el('tr', {}, el('td', { textContent: x.k }), el('td', { textContent: num(x.n) })))))));
}

// Картинка 1080 × 1350 -----------------------------------------------------
async function picture() {
  await Promise.all(['900 80px SSX', '600 30px SS'].map(f => document.fonts.load(f, 'Їжак 2026')));
  const c = el('canvas', { width: 1080, height: 1350 }), g = c.getContext('2d'), F = (w, s, f = 'SSX') => g.font = `${w} ${s}px ${f}, sans-serif`;
  g.fillStyle = '#f7f4ee'; g.fillRect(0, 0, 1080, 1350); g.strokeStyle = RED; g.lineWidth = 7; g.setLineDash([26, 15]); g.strokeRect(22, 22, 1036, 1306); g.setLineDash([]);
  const T = (t, x, y, col = '#1f1b1d') => { g.fillStyle = col; g.fillText(t, x, y); };
  F(900, 80); T('Новорічний портрет українців', 60, 122, RED); F(500, 28, 'SS'); T(people(P.total) + (demo ? ', демонстраційні дані' : ''), 60, 168, '#4b4a52');
  const col = (title, items, x, w) => {
    F(750, 38); T(title, x, 238, '#23406b'); let y = 246;
    items.slice(0, 5).forEach((it, i) => { let s = 88 - i * 12; do F(850, s--); while (g.measureText(it.k).width > w && s > 20); y += s * .92; T(it.k, x, y); });
  };
  col('Яким був 2026-й', P.year_words, 60, 450); col('Яким хочемо 2027-й', P.next_words, 560, 460);
  F(750, 38); T('Чого бажаємо', 60, 655, '#23406b'); F(700, 44);
  let x = 60, y = 708; for (const it of P.themes.slice(0, 10)) { const w = g.measureText(it.k).width; if (x + w > 1020) { x = 60; y += 50; if (y > 760) break; } T(it.k, x, y); x += w + 26; }
  const by = Object.fromEntries(P.region.items.map(i => [i.k, i.n])), max = Math.max(1, ...P.region.items.map(i => i.n));
  g.save(); g.translate(50, 795); g.scale(.66, .66); g.lineWidth = 2; g.strokeStyle = '#f7f4ee';
  for (const [id, m] of Object.entries(MAP.regions)) { const p = m.d ? new Path2D(m.d) : new Path2D(); if (!m.d) p.arc(m.dot[0], m.dot[1], 9, 0, 7); g.fillStyle = shade(by[id], max); g.fill(p); g.stroke(p); } g.restore();
  F(750, 38); T('Найактивніші', 750, 835, '#23406b'); F(600, 27, 'SS');
  P.region.items.slice(0, 5).forEach((it, i) => { T(regionName(it.k), 750, 878 + i * 37); });
  F(750, 38); T('Хто відповів', 750, 1100, '#23406b'); F(600, 27, 'SS'); let yy = 1143;
  for (const it of P.gender.items) { T(`${GENDER[it.k]}: ${pct(it.n, P.total)}`, 750, yy); yy += 37; }
  const a = [...P.age.items].sort((p, q) => q.n - p.n)[0]; if (a) T('Найчастіше ' + a.k + ' р.', 750, yy);
  F(500, 19, 'SS'); T('Всеукраїнська платформа новорічних привітань. Відповіді відвідувачів, не соціологічне опитування', 60, 1296, '#4b4a52');
  return new Promise(r => c.toBlob(r, 'image/png'));
}
$('pic').addEventListener('click', async () => { const u = URL.createObjectURL(await picture()); $('dimg').src = u; $('dl').href = u; $('dlg').showModal(); });
$('dx').addEventListener('click', () => $('dlg').close());

// Анкета -------------------------------------------------------------------
$('country').append(...Object.entries(COUNTRY).map(([value, textContent]) => el('option', { value, textContent, defaultSelected: value === 'UA' })));
$('region').append(el('option', { value: '', textContent: 'Оберіть область' }), ...Object.entries(MAP.regions).map(([k, m]) => [k, m.name]).sort((a, b) => a[1].localeCompare(b[1], 'uk')).map(([value, textContent]) => el('option', { value, textContent })));
const regionShow = () => { const ua = $('country').value === 'UA'; $('regionBox').hidden = !ua; if (!ua) $('region').value = ''; };
$('country').addEventListener('change', regionShow); regionShow();
const wishText = () => $('wish').value.trim().replace(/\s+/g, ' ');
$('wish').addEventListener('input', () => { const n = 140 - $('wish').value.length; $('left').textContent = `${plural(n, 'Лишився', 'Лишилося', 'Лишилося')} ${n} ${plural(n, 'символ', 'символи', 'символів')}`; });
const opened = Date.now();
const mark = (id, bad) => { $(id).toggleAttribute('aria-invalid', false); if (bad) $(id).setAttribute('aria-invalid', 'true'); };
function check(d) {
  const w = x => /^[\p{L}'’ʼ-]{2,24}$/u.test(x), bad = [];
  const t = (id, no, code) => { mark(id, no); if (no) bad.push([id, code]); };
  t('year_word', !w(d.year_word), 'bad_word'); t('next_word', !w(d.next_word), 'bad_word'); t('wish', d.wish.length < 3 || d.wish.length > 140, 'bad_wish');
  for (const id of ['gender', 'age', 'country']) t(id, !d[id], 'bad_fields'); t('region', d.country === 'UA' && !d.region, 'bad_fields'); t('consent', !d.consent, 'no_consent');
  return bad[0];
}
$('f').addEventListener('submit', async e => {
  e.preventDefault();
  const d = { year_word: $('year_word').value.trim(), next_word: $('next_word').value.trim(), wish: wishText(), gender: $('gender').value, age: $('age').value, country: $('country').value, region: $('region').value || null, consent: $('consent').checked, publish: $('publish').checked };
  const bad = check(d); $('err').textContent = bad ? ERR[bad[1]] : '';
  if (bad) return $(bad[0]).focus();
  if ($('site').value || Date.now() - opened < 3000) return $('err').textContent = ERR.net;
  $('send').disabled = true;
  try {
    const code = demo ? null : await rpc('submit_answer', { p: d });
    $('code').textContent = code || ''; $('codeBox').hidden = $('codeHint').hidden = demo;
    $('doneText').textContent = demo ? 'Це демоверсія, тож відповідь нікуди не надіслано. Ось так виглядатиме сторінка після надсилання.' : d.publish ? 'Дякуємо! Слова потраплять у портрет із найближчим оновленням, а побажання з\'явиться на сайті після перевірки.' : 'Дякуємо! Слова потраплять у портрет із найближчим оновленням, побажання ніде не показуватимемо.';
    if (demo && d.publish) { own = d.wish; wishes.unshift(own); from = 0; wall(); }
    cloth.gold(d.region); $('doneText').append(d.region ? ' На мапі вгорі ваш хрестик золотий, його бачите лише ви.' : ' Ваш золотий хрестик на полотні вгорі, поруч із мапою, його бачите лише ви.');
    $('f').reset(); regionShow(); window.claude?.hot?.snapshot(() => null); $('f').hidden = true; $('done').hidden = false; $('done').focus();
    if (!demo) rpc('get_portrait').then(portrait).catch(() => {});
  } catch (x) { $('err').textContent = ERR[x.message] || ERR.net; }
  $('send').disabled = false;
});
$('copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('code').textContent); $('copy').textContent = 'Скопійовано'; } catch { getSelection().selectAllChildren($('code')); $('copy').textContent = 'Виділено, скопіюйте'; } });

$('cf').addEventListener('submit', async e => {
  e.preventDefault();
  const c = $('contact').value.trim(), ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c) || /^(https:\/\/|@)[^\s<>"']{3,190}$/.test(c), yes = $('cconsent').checked;
  mark('contact', !ok); mark('cconsent', ok && !yes);
  $('cerr').textContent = !ok ? ERR.bad_contact : !yes ? 'Поставте позначку про згоду, щоб ми могли вам написати.' : '';
  if (!ok || !yes) return $(ok ? 'cconsent' : 'contact').focus();
  $('csend').disabled = true;
  try {
    const code = demo ? null : await rpc('leave_contact', { p_contact: c, p_consent: true });
    $('cdone').replaceChildren(el('p', { textContent: demo ? 'Це демоверсія, контакт не збережено.' : 'Контакт збережено. Результати надішлемо один раз. Якщо передумаєте, контакт видаляє цей код (якщо ви лишали його раніше, діє перший код):' }), ...(code ? [el('code', { textContent: code })] : []));
    $('cf').reset(); $('cf').hidden = true; $('cdone').hidden = false; $('cdone').focus();
  } catch (x) { $('cerr').textContent = ERR[x.message] || ERR.net; }
  $('csend').disabled = false;
});

$('df').addEventListener('submit', async e => {
  e.preventDefault(); const c = $('dcode').value.trim();
  if (!/^[0-9a-f]{32}$/.test(c)) return $('derr').textContent = 'Код має 32 символи: цифри й латинські літери від a до f.';
  if (demo) return $('derr').textContent = 'Це демоверсія, видаляти нічого.';
  $('dsend').disabled = true;
  try { $('derr').textContent = await rpc('delete_mine', { p_code: c }) ? 'Видалено. Зі зведеного портрета відповідь зникне після найближчого оновлення.' : 'За цим кодом нічого не знайдено. Можливо, дані вже видалено.'; $('dcode').value = ''; }
  catch (x) { $('derr').textContent = ERR[x.message] || ERR.net; }
  $('dsend').disabled = false;
});

$('keep').textContent = CONFIG.keepUntil;
{
  const ig = sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });
  ig.append(sv('rect', { x: 3, y: 3, width: 18, height: 18, rx: 5 }), sv('circle', { cx: 12, cy: 12, r: 4.2 }), sv('circle', { cx: 17.2, cy: 6.8, r: .6 }));
  $('owner').append(CONFIG.owner + '. Питання про дані й запити на видалення:');
  $('owner').after(el('a', { className: 'ig', href: CONFIG.ownerLink, target: '_blank', rel: 'noopener' }, ig, 'Instagram: ' + CONFIG.ownerContact));
}
$('demo').hidden = !demo;

let lastW = 0;
new ResizeObserver(() => { const w = document.body.clientWidth; if (w !== lastW) { lastW = w; title(); if (P) portrait(P); } }).observe(document.body);
cloth = Cloth.make($('top'), $('ukr')); region('');
$('top').addEventListener('pointermove', e => e.pointerType === 'mouse' && cloth.light(e.clientX, e.clientY));
if (calm) cloth.full(); else new IntersectionObserver((e, o) => { if (e.some(x => x.isIntersecting)) { o.disconnect(); cloth.sew(); } }, { threshold: .15 }).observe($('ukr'));
if (demo) { wishes = [...DEMO.wishes]; wall(); portrait(DEMO.p); }
else {
  portrait({ total: 0 }); wall();
  rpc('get_portrait').then(portrait).catch(() => { $('empty').firstElementChild.textContent = 'Портрет зараз не завантажився. Оновіть сторінку трохи згодом.'; });
  rpc('get_wishes').then(w => { wishes = w; wall(); }).catch(() => {});
}
}
