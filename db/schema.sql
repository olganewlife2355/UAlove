-- Всеукраїнська платформа новорічних привітань: база відповідей. Запускати один раз у Supabase, SQL Editor.
-- Таблиці лежать у схемі private: з браузера до них немає доступу взагалі.
-- Сайт бачить тільки функції зі схеми public наприкінці файлу.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.settings (
  id int primary key default 1 check (id = 1),
  min_group int not null default 5,      -- менші групи не показуємо
  min_word int not null default 3,       -- слово або тема з'являється від стількох людей
  step int not null default 10,          -- портрет оновлюється після стількох нових відповідей
  per_hour int not null default 30,      -- відповідей з однієї мережі за годину
  keep_until date not null default '2027-03-31',
  consent_version text not null default '2026-12-24'
);
insert into private.settings default values;

create table private.answers (
  id uuid primary key default gen_random_uuid(),
  day date not null default current_date,   -- тільки день, без часу
  year_word text not null check (char_length(year_word) between 2 and 24),
  next_word text not null check (char_length(next_word) between 2 and 24),
  wish text not null check (char_length(wish) between 3 and 140),
  gender text not null check (gender in ('f','m','x')),
  age text not null check (age in ('16-17','18-24','25-34','35-44','45-54','55-64','65+')),
  country text not null check (country ~ '^([A-Z]{2}|other)$'),
  region text,
  publish boolean not null default false,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  code_hash text not null unique,
  consent_version text not null,
  check ((country = 'UA') = (region is not null)),
  check (region is null or region in ('cherkasy','chernihiv','chernivtsi','crimea','dnipropetrovsk','donetsk',
    'ivano-frankivsk','kharkiv','kherson','khmelnytskyi','kirovohrad','kyiv','kyiv-city','luhansk','lviv','mykolaiv',
    'odesa','poltava','rivne','sevastopol','sumy','ternopil','vinnytsia','volyn','zakarpattia','zaporizhzhia','zhytomyr'))
);

-- Контакти окремо: жодного поля, яке вказувало б на відповідь.
create table private.contacts (
  id uuid primary key default gen_random_uuid(),
  day date not null default current_date,
  contact text not null unique check (char_length(contact) between 5 and 200),
  code_hash text not null unique,
  consent_version text not null
);

create table private.portrait (id int primary key default 1 check (id = 1), total int not null, data jsonb not null);
create table private.blocked (stem text primary key);
create table private.themes (label text primary key, re text not null);
create table private.moderators (user_id uuid primary key);
create table private.salts (day date primary key, salt text not null);
create table private.hits (key text, hour timestamptz, n int not null, primary key (key, hour));

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'private' loop
    execute format('alter table private.%I enable row level security', t);
    execute format('revoke all on private.%I from public, anon, authenticated', t);
  end loop;
end $$;

insert into private.blocked values
 ('хуй'),('хуя'),('хує'),('хуї'),('хую'),('охує'),('пизд'),('пізд'),('єба'),('йоба'),('їба'),('заєб'),('заїб'),('виїб'),('уїб'),
 ('бля'),('блят'),('сука'),('суки'),('мудак'),('гандон'),('підар'),('пидор'),('підор'),('шлюх'),('курв'),('залуп'),('гівн'),('лайно'),
 ('жид'),('хач'),('чурк'),('ніґер'),('нігер'),('fuck'),('shit'),('bitch'),('хохол'),('хохл');

insert into private.themes values
 ('перемога','\m(перемог|перемож|звитяг)'),('мир','\m(мир|миру|миром|мирн\w*|мирі)\M'),('здоров''я','\mздоров'),
 ('любов','\m(любов|любві|кохан|люблен)'),('спокій','\m(споко|спокі)'),('світло','\m(світл|світит|сяйв|сяят)'),
 ('тепло','\m(тепл|зігрі)'),('щастя','\m(щаст|щасл)'),('радість','\m(раді|радо|радощ|усміш|посміш)'),
 ('сила','\m(сил|сильн|міцн)'),('надія','\m(наді|сподів)'),('віра','\m(віра|віри|віру|вірит|вірою|вірте|вір)\M'),
 ('родина','\m(родин|сім.[їєяю]|рідн|близьк|діт|діте)'),('зустрічі','\m(зустріч|обійм|обіня)'),('дім','\m(дім|дому|додому|дома|домі|домів)'),
 ('повернення','\mповерн'),('воля','\m(вол[яію]|свобод|незалеж)'),('тиша','\mтиш'),('мрії','\mмрі'),
 ('успіх','\m(успі|досягн|звершен)'),('гроші','\m(гроше|гроші|достат|добробут|багатств)'),('робота','\m(робот|праця|прац[іею]|кар.єр)'),
 ('натхнення','\m(натхн|творч)'),('відпочинок','\m(відпоч|висп|сну\M|сон\M)'),('подорожі','\m(подорож|мандр)'),
 ('дива','\m(див[аоу]\M|чуд[оау]\M|казк)'),('єдність','\m(єдн|разом)'),('добро','\m(добр|доброт)'),('безпека','\m(безпе|захист|захищ)');

-- Допоміжне ---------------------------------------------------------------

create function private.norm(w text) returns text language sql immutable set search_path = '' as $$
  select lower(regexp_replace(regexp_replace(btrim(coalesce(w,'')), '[’‘ʼ`´]', '''', 'g'), '^[^[:alpha:]]+|[^[:alpha:]]+$', '', 'g'))
$$;

create function private.is_blocked(txt text) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from regexp_split_to_table(lower(txt), '[^[:alpha:]'']+') w
                 join private.blocked b on starts_with(w, b.stem) where w <> '')
$$;

create function private.hash(s text) returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(s,'UTF8')),'hex')
$$;

-- Обмежує кількість надсилань з однієї мережі. Саму IP-адресу не зберігаємо:
-- лише відбиток із сіллю, яка змінюється щодня; старі відбитки стираються.
create function private.limit_rate(kind text) returns void language plpgsql set search_path = '' as $$
declare h json; ip text; s text; k text; c int;
begin
  h := nullif(current_setting('request.headers', true), '')::json;
  ip := coalesce(h->>'cf-connecting-ip', btrim(split_part(h->>'x-forwarded-for', ',', 1)), 'none');
  delete from private.salts where day < current_date;
  delete from private.hits where hour < now() - interval '1 day';
  insert into private.salts values (current_date, gen_random_uuid()::text) on conflict do nothing;
  select salt into s from private.salts where day = current_date;
  k := private.hash(s || kind || ip);
  insert into private.hits values (k, date_trunc('hour', now()), 1)
    on conflict (key, hour) do update set n = private.hits.n + 1 returning n into c;
  if c > (select per_hour from private.settings) then raise exception 'too_many'; end if;
end $$;

-- Рахує групи й ховає малі. Якщо приховано одну малу групу, ховає ще й наступну,
-- щоб її не можна було вирахувати відніманням від загальної кількості.
create function private.safe_counts(col text, cond text default 'true') returns jsonb language plpgsql stable set search_path = '' as $$
declare r record; hidden int := 0; m int; out jsonb := '[]';
begin
  select min_group into m from private.settings;
  for r in execute format('select %I k, count(*)::int n from private.answers where status <> ''rejected'' and %s group by 1 order by 2, 1', col, cond) loop
    if r.n < m or (hidden > 0 and hidden < m) then hidden := hidden + r.n;
    else out := jsonb_build_object('k', r.k, 'n', r.n) || out; end if;
  end loop;
  return jsonb_build_object('items', out, 'hidden', case when hidden >= m then hidden else 0 end, 'some_hidden', hidden > 0);
end $$;

create function private.words(col text) returns jsonb language plpgsql stable set search_path = '' as $$
declare out jsonb;
begin
  execute format('select coalesce(jsonb_agg(jsonb_build_object(''k'', w, ''n'', n) order by n desc, w), ''[]'') from (
    select %I w, count(*)::int n from private.answers where status <> ''rejected'' and not private.is_blocked(%I)
    group by 1 having count(*) >= (select min_word from private.settings) order by 2 desc, 1 limit 60) q', col, col) into out;
  return out;
end $$;

create function private.rebuild() returns void language plpgsql set search_path = '' as $$
declare t int; d jsonb;
begin
  perform pg_advisory_xact_lock(20262027);
  select count(*) into t from private.answers where status <> 'rejected';
  if t = 0 and current_date > (select keep_until from private.settings) then return; end if;  -- після стирання портрет не чіпаємо
  d := jsonb_build_object('total', t, 'day', current_date,
    'year_words', private.words('year_word'), 'next_words', private.words('next_word'),
    'themes', (select coalesce(jsonb_agg(jsonb_build_object('k', label, 'n', n) order by n desc, label), '[]') from (
        select t2.label, count(*)::int n from private.themes t2 join private.answers a on a.wish ~* t2.re
        where a.status <> 'rejected' group by 1 having count(*) >= (select min_word from private.settings)) q),
    -- «Не вказано» не розкриває нічого про людину, тож показуємо окремо і завжди.
    'gender', private.safe_counts('gender', 'gender <> ''x'''),
    'gender_x', (select count(*) from private.answers where status <> 'rejected' and gender = 'x'), 'age', private.safe_counts('age'),
    'country', private.safe_counts('country'), 'region', private.safe_counts('region', 'country = ''UA'''));
  insert into private.portrait values (1, t, d) on conflict (id) do update set total = excluded.total, data = excluded.data;
end $$;

create function private.refresh_if_due() returns void language plpgsql set search_path = '' as $$
declare t int; s int; last int;
begin
  select count(*) into t from private.answers where status <> 'rejected';
  select step into s from private.settings;
  select total into last from private.portrait;
  if abs(t - coalesce(last, 0)) >= s then perform private.rebuild(); end if;
end $$;

-- Те, що може викликати сайт ----------------------------------------------

create function public.submit_answer(p jsonb) returns text language plpgsql security definer set search_path = '' as $$
declare code text := replace(gen_random_uuid()::text, '-', ''); yw text; nw text; w text;
begin
  if (p->>'consent') is distinct from 'true' then raise exception 'no_consent'; end if;
  yw := private.norm(p->>'year_word'); nw := private.norm(p->>'next_word');
  w := btrim(regexp_replace(coalesce(p->>'wish',''), '[[:space:][:cntrl:]]+', ' ', 'g'));
  if yw !~ '^[[:alpha:]''-]{2,24}$' or nw !~ '^[[:alpha:]''-]{2,24}$' then raise exception 'bad_word'; end if;
  if char_length(w) not between 3 and 140 then raise exception 'bad_wish'; end if;
  if w ~* '(https?:|www\.|@|\.(com|ua|net|org|me|ru|info)\M|(\d[ ()-]*){7,})' then raise exception 'has_contact'; end if;
  if current_date > (select keep_until from private.settings) then raise exception 'closed'; end if;
  perform private.limit_rate('answer');
  insert into private.answers (year_word, next_word, wish, gender, age, country, region, publish, code_hash, consent_version)
  values (yw, nw, w, p->>'gender', p->>'age', p->>'country', case when p->>'country' = 'UA' then p->>'region' end,
          coalesce(p->>'publish' = 'true', false), private.hash(code), (select consent_version from private.settings));
  perform private.refresh_if_due();
  return code;
exception when check_violation or not_null_violation then raise exception 'bad_fields';
end $$;

create function public.leave_contact(p_contact text, p_consent boolean) returns text language plpgsql security definer set search_path = '' as $$
declare code text := replace(gen_random_uuid()::text, '-', ''); c text := lower(btrim(p_contact));
begin
  if p_consent is not true then raise exception 'no_consent'; end if;
  if current_date > (select keep_until from private.settings) then raise exception 'closed'; end if;
  if c !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$' and c !~ '^(https://|@)[^[:space:]<>"'']{3,190}$' then raise exception 'bad_contact'; end if;
  perform private.limit_rate('contact');
  -- Відповідь однакова й для нового, і для вже записаного контакту, щоб ніхто не міг перевірити, чи є він у базі.
  insert into private.contacts (contact, code_hash, consent_version)
  values (c, private.hash(code), (select consent_version from private.settings)) on conflict (contact) do nothing;
  return code;
end $$;

create function public.delete_mine(p_code text) returns boolean language plpgsql security definer set search_path = '' as $$
declare a int; b int;
begin
  perform private.limit_rate('delete');
  delete from private.answers where code_hash = private.hash(p_code); get diagnostics a = row_count;
  delete from private.contacts where code_hash = private.hash(p_code); get diagnostics b = row_count;
  if a > 0 then perform private.refresh_if_due(); end if;
  return a + b > 0;
end $$;

create function public.get_portrait() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((select data from private.portrait), '{"total":0}'::jsonb)
$$;

create function public.get_wishes() returns setof text language sql volatile security definer set search_path = '' as $$
  select wish from private.answers where status = 'approved' and publish order by random() limit 60
$$;

-- Модерація: тільки для людей зі списку private.moderators ------------------

create function private.need_mod() returns void language plpgsql stable set search_path = '' as $$
begin
  if not exists (select 1 from private.moderators where user_id = auth.uid()) then raise exception 'not_moderator'; end if;
end $$;

create function public.mod_overview() returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_mod();
  return jsonb_build_object(
    'total', (select count(*) from private.answers), 'contacts', (select count(*) from private.contacts),
    'queue', (select coalesce(jsonb_agg(q), '[]') from (select id, wish, year_word, next_word, private.is_blocked(wish) flagged
              from private.answers where status = 'pending' and publish order by id limit 50) q),
    'words', (select coalesce(jsonb_agg(q), '[]') from (select w, count(*)::int n from
              (select year_word w from private.answers where status <> 'rejected' union all select next_word from private.answers where status <> 'rejected') u
              where not private.is_blocked(w) group by 1 order by 2 desc, 1 limit 200) q));
end $$;

create function public.mod_decide(p_id uuid, p_ok boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_mod();
  -- Відхилене побажання не публікуємо, але слова й демографія лишаються в портреті.
  update private.answers set status = case when p_ok then 'approved' else 'pending' end, publish = p_ok where id = p_id;
end $$;

create function public.mod_drop(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_mod();
  update private.answers set status = 'rejected' where id = p_id;   -- спам: не рахуємо ніде
  perform private.refresh_if_due();
end $$;

create function public.mod_block(p_word text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_mod();
  if char_length(private.norm(p_word)) < 3 then raise exception 'too_short'; end if;
  insert into private.blocked values (private.norm(p_word)) on conflict do nothing;
  if exists (select 1 from private.portrait) then perform private.rebuild(); end if;
end $$;

create function public.mod_contacts() returns setof text language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_mod();
  return query select contact from private.contacts order by contact;
end $$;

create function public.mod_clear_contacts() returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform private.need_mod();
  delete from private.contacts where true; get diagnostics n = row_count;
  return n;
end $$;

revoke execute on all functions in schema private from public, anon, authenticated;
do $$ declare f text; begin
  foreach f in array array['submit_answer(jsonb)','leave_contact(text,boolean)','delete_mine(text)','get_portrait()','get_wishes()'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon, authenticated';
    execute 'grant execute on function public.' || f || ' to anon, authenticated';
  end loop;
  foreach f in array array['mod_overview()','mod_decide(uuid,boolean)','mod_drop(uuid)','mod_block(text)','mod_contacts()','mod_clear_contacts()'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon, authenticated';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;

-- Telegram: бот публікує схвалені побажання в каналі ------------------------
-- Токен бота лежить у Supabase Vault під назвою telegram_bot_token, у цьому файлі його немає.
-- Увімкнути: update private.settings set tg_channel = '@назва_каналу', site_url = 'https://...';

alter table private.settings add column tg_channel text, add column site_url text;
create table private.posts (
  answer_id uuid primary key,             -- без зовнішнього ключа: запис потрібен, щоб прибрати допис після видалення відповіді
  message_id bigint, request_id bigint, sent_at timestamptz, tries int not null default 0,
  state text not null default 'sending' check (state in ('sending','posted','retry','deleting','failed'))
);
alter table private.posts enable row level security;
revoke all on private.posts from public, anon, authenticated;

create function private.tg(method text, body jsonb) returns bigint language plpgsql set search_path = '' as $$
declare t text;
begin
  select decrypted_secret into t from vault.decrypted_secrets where name = 'telegram_bot_token';
  if t is null then raise exception 'no_token'; end if;
  return net.http_post(url := 'https://api.telegram.org/bot' || t || '/' || method, body := body, timeout_milliseconds := 10000);
end $$;

-- Раз на хвилину: читає відповіді Telegram, прибирає видалене, публікує до 10 нових.
create function private.telegram_tick() returns void language plpgsql set search_path = '' as $$
declare s private.settings; p record; b jsonb;
begin
  select * into s from private.settings;
  if s.tg_channel is null then return; end if;
  perform pg_advisory_xact_lock(20262028);

  for p in select o.*, r.status_code, r.content, r.id rid from private.posts o left join net._http_response r on r.id = o.request_id
           where o.state in ('sending','deleting') and o.request_id is not null loop
    if p.state = 'sending' then
      if p.status_code = 200 then
        update private.posts set state = 'posted', message_id = (p.content::jsonb #>> '{result,message_id}')::bigint, request_id = null, tries = 0 where answer_id = p.answer_id;
      elsif p.status_code = 429 or p.status_code >= 500 then
        update private.posts set state = case when p.tries < 5 then 'retry' else 'failed' end, request_id = null where answer_id = p.answer_id;
      elsif p.rid is not null or p.sent_at < now() - interval '1 hour' then
        -- Невідомо, чи допис вийшов: повторно не надсилаємо, щоб не було двох однакових.
        update private.posts set state = 'failed', request_id = null where answer_id = p.answer_id;
      end if;
    else
      if p.status_code = 200 or p.content like '%message to delete not found%' then delete from private.posts where answer_id = p.answer_id;
      elsif p.rid is not null or p.sent_at < now() - interval '1 hour' then
        update private.posts set state = case when p.tries < 5 then 'posted' else 'failed' end, request_id = null where answer_id = p.answer_id;
      end if;
    end if;
  end loop;

  for p in select o.* from private.posts o where o.state = 'posted' and o.message_id is not null
           and not exists (select 1 from private.answers a where a.id = o.answer_id and a.status = 'approved' and a.publish) limit 10 loop
    update private.posts set state = 'deleting', sent_at = now(), tries = tries + 1,
      request_id = private.tg('deleteMessage', jsonb_build_object('chat_id', s.tg_channel, 'message_id', p.message_id)) where answer_id = p.answer_id;
  end loop;

  for p in select a.id, a.wish from private.answers a left join private.posts o on o.answer_id = a.id
           where a.status = 'approved' and a.publish and (o.answer_id is null or o.state = 'retry') order by a.id limit 10 loop
    b := jsonb_build_object('chat_id', s.tg_channel, 'text', p.wish, 'link_preview_options', jsonb_build_object('is_disabled', true));
    if s.site_url is not null then
      b := b || jsonb_build_object('reply_markup', jsonb_build_object('inline_keyboard', jsonb_build_array(jsonb_build_array(jsonb_build_object('text', 'Лишити своє побажання', 'url', s.site_url)))));
    end if;
    insert into private.posts (answer_id, request_id, sent_at, tries) values (p.id, private.tg('sendMessage', b), now(), 1)
      on conflict (answer_id) do update set state = 'sending', request_id = excluded.request_id, sent_at = now(), tries = private.posts.tries + 1;
  end loop;
end $$;
revoke execute on function private.tg(text, jsonb), private.telegram_tick() from public, anon, authenticated;

-- Стирання після строку зберігання: зведений портрет лишається, відповіді й контакти ні.
create function private.purge() returns void language plpgsql set search_path = '' as $$
begin
  if current_date > (select keep_until from private.settings) then
    if exists (select 1 from private.answers) then perform private.rebuild(); end if;
    delete from private.answers where true; delete from private.contacts where true;
    delete from private.hits where true; delete from private.salts where true;
  end if;
end $$;
revoke execute on function private.purge() from public, anon, authenticated;

do $$ begin
  create extension if not exists pg_cron;
  perform cron.schedule('purge-answers', '15 3 * * *', 'select private.purge()');
  create extension if not exists pg_net;
  perform cron.schedule('telegram', '* * * * *', 'select private.telegram_tick()');
exception when others then raise notice 'pg_cron недоступний: увімкніть його або видаліть дані вручну (%).', sqlerrm;
end $$;
