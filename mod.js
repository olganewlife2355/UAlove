{
const $ = id => document.getElementById(id), el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
let token = '';  // тримаємо лише в пам'яті вкладки: після оновлення сторінки потрібен повторний вхід
const post = async (path, body, auth) => {
  const r = await fetch(CONFIG.url + path, { method: 'POST', headers: { apikey: CONFIG.key, 'Content-Type': 'application/json', ...(auth && { Authorization: 'Bearer ' + token }) }, body: JSON.stringify(body) });
  const t = await r.text(), d = t ? JSON.parse(t) : null;
  if (!r.ok) throw new Error(d?.message || d?.msg || r.status);
  return d;
};
const rpc = (f, a = {}) => post('/rest/v1/rpc/' + f, a, true);
const why = e => e.message === 'not_moderator' ? 'Цього користувача немає у списку модераторів.' : 'Не вдалося: ' + e.message;
const act = async (f, a) => { try { await rpc(f, a); await load(); } catch (e) { $('msg').textContent = why(e); } };
async function load() {
  const d = await rpc('mod_overview'); $('msg').textContent = '';
  $('stat').textContent = `Відповідей: ${d.total}. Контактів: ${d.contacts}. У черзі показано: ${d.queue.length}.`;
  $('q').replaceChildren(...(d.queue.length ? d.queue.map(x => el('div', { style: 'border-top:1px solid #8b90b3;padding:16px 0' },
    el('p', { textContent: x.wish, style: 'font-size:22px;margin-bottom:6px;overflow-wrap:anywhere' }), el('p', { className: 'hint', textContent: `${x.year_word} → ${x.next_word}`.replace('→', 'і') + (x.flagged ? '. Увага: є слово зі списку заборонених' : '') }),
    el('div', { style: 'display:flex;flex-wrap:wrap;gap:10px' }, el('button', { className: 'btn', textContent: 'Показати на сайті', onclick: () => act('mod_decide', { p_id: x.id, p_ok: true }) }),
      el('button', { className: 'small', textContent: 'Не показувати', onclick: () => act('mod_decide', { p_id: x.id, p_ok: false }) }), el('button', { className: 'small', textContent: 'Це спам, не рахувати', onclick: () => act('mod_drop', { p_id: x.id }) })))) : [el('p', { textContent: 'Черга порожня.' })]));
  $('w').replaceChildren(...d.words.map(x => { let armed = false; return el('button', { className: 'small', textContent: `${x.w} ${x.n}`, onclick(e) { if (armed) return act('mod_block', { p_word: x.w }); armed = true; e.target.textContent = `Прибрати «${x.w}»?`; } }); }));
}
const enter = async () => { await load(); $('login').hidden = $('setpw').hidden = true; $('app').hidden = false; };
{ // Прийшли з листа: запрошення або зміна пароля. Токен одразу прибираємо з адреси.
  const h = new URLSearchParams(location.hash.slice(1)); if (location.hash) history.replaceState(null, '', location.pathname);
  if (h.get('access_token')) { token = h.get('access_token'); $('login').hidden = true; $('setpw').hidden = false; }
  else if (h.get('error_code')) $('lerr').textContent = 'Посилання з листа застаріло або вже використане. Впишіть пошту й натисніть «Забули пароль?», надійде нове.';
}
$('setpw').addEventListener('submit', async e => {
  e.preventDefault(); const p = $('np').value; if (p.length < 12) return $('nerr').textContent = 'Потрібно щонайменше 12 символів.';
  try {
    const r = await fetch(CONFIG.url + '/auth/v1/user', { method: 'PUT', headers: { apikey: CONFIG.key, 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ password: p }) });
    if (!r.ok) throw new Error((await r.json()).msg || r.status);
    $('np').value = ''; await enter();
  } catch (x) { $('nerr').textContent = why(x); }
});
$('forgot').addEventListener('click', async () => {
  if (!$('em').value) return $('lerr').textContent = 'Спершу впишіть пошту.';
  try { await post('/auth/v1/recover', { email: $('em').value }); $('lerr').textContent = 'Якщо така пошта є серед модераторів, за кілька хвилин надійде лист.'; } catch (x) { $('lerr').textContent = why(x); }
});
$('login').addEventListener('submit', async e => {
  e.preventDefault(); if (!CONFIG.url) return $('lerr').textContent = 'База ще не під\'єднана.';
  try { token = (await post('/auth/v1/token?grant_type=password', { email: $('em').value, password: $('pw').value })).access_token; $('pw').value = ''; await enter(); } catch (x) { $('lerr').textContent = why(x); }
});
$('cl').addEventListener('click', async () => { try { $('ct').value = (await rpc('mod_contacts')).join('\n'); $('ct').hidden = $('cz').hidden = false; } catch (e) { $('msg').textContent = why(e); } });
let sure = false;
$('cx').addEventListener('click', async () => { if (!sure) { sure = true; $('cx').textContent = 'Справді стерти? Повернути не вийде'; return; } await act('mod_clear_contacts'); $('ct').value = ''; $('ct').hidden = $('cz').hidden = true; sure = false; $('cx').textContent = 'Стерти всі контакти'; });
}
