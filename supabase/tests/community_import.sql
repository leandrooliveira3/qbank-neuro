-- Run against a database with the Community migration applied. All fixtures roll back.
begin;

do $$
begin
  perform set_config('community_test.reader', gen_random_uuid()::text, true);
  perform set_config('community_test.author', gen_random_uuid()::text, true);
end;
$$;

insert into auth.users (id, email, raw_user_meta_data)
select id, id || '@example.invalid', '{"full_name":"Community fixture"}'::jsonb
from (values (current_setting('community_test.reader')::uuid),
             (current_setting('community_test.author')::uuid)) fixture(id);

insert into public.profiles (id)
values (current_setting('community_test.reader')::uuid), (current_setting('community_test.author')::uuid)
on conflict (id) do nothing;

insert into public.questions (id, created_by, category, difficulty, statement, alternatives,
  bank_name, statement_image_urls, explanation_image_url, wrong_explanations)
select gen_random_uuid(), current_setting('community_test.author')::uuid, 'Teste', 'Fácil',
  'Questão ' || n, '[{"id":"a","text":"Correta","is_correct":true}]', null,
  array['https://example.invalid/image.png'], 'https://example.invalid/explanation.png', 'Distrator'
from generate_series(1, 1205) n;
insert into public.questions (id, created_by, category, difficulty, statement, alternatives, bank_name)
values (gen_random_uuid(), current_setting('community_test.author')::uuid, 'Teste', 'Fácil',
  'Banco não selecionado', '[]', 'Outro');

insert into public.flashcards (id, user_id, front, back, bank_name, status, repetitions, interval,
  next_review, last_review, front_image_url, image_side, occlusions)
values (gen_random_uuid(), current_setting('community_test.author')::uuid, 'Frente', 'Verso', 'Deck',
  'review', 7, 31, now() + interval '31 days', now(), 'https://example.invalid/card.png', 'front',
  '[{"id":"oc","x":1,"y":2,"width":3,"height":4}]');

insert into public.summaries (id, user_id, title, content, bank_name, is_favorite)
values (gen_random_uuid(), current_setting('community_test.author')::uuid, 'Resumo', 'Texto',
  '__proto__', true);

set local role authenticated;
do $$
declare
  reader uuid := current_setting('community_test.reader')::uuid;
  author uuid := current_setting('community_test.author')::uuid;
  result jsonb;
  invitation uuid;
  card_id uuid;
begin
  perform set_config('request.jwt.claim.sub', reader::text, true);
  begin
    perform public.community_content(author);
    raise exception 'Non-friend access was allowed';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.friendships (requester_id, addressee_id, status)
    values (reader, author, 'accepted');
    raise exception 'An invitation was created as accepted';
  exception when insufficient_privilege then null;
  end;

  insert into public.friendships (requester_id, addressee_id)
  values (reader, author) returning id into invitation;
  update public.friendships set status = 'accepted' where id = invitation;
  if found then raise exception 'Sender could accept invitation'; end if;

  begin
    perform public.community_content(author, 'summaries', array['__proto__']);
    raise exception 'Pending invitation allowed import';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub', author::text, true);
  begin
    update public.friendships set requester_id = author, status = 'accepted' where id = invitation;
    raise exception 'Invitation participants could be changed';
  exception when insufficient_privilege then null;
  end;
  update public.friendships set status = 'accepted' where id = invitation;
  if not found then raise exception 'Recipient could not accept invitation'; end if;

  perform set_config('request.jwt.claim.sub', reader::text, true);
  if exists (select from public.summaries where user_id = author) then
    raise exception 'Direct read of private summary was allowed';
  end if;
  result := public.community_content(author);
  if not (result->'questions' @> '[{"name":"Geral","count":1205}]'
    and result->'summaries' @> '[{"name":"__proto__","count":1}]') then
    raise exception 'Incorrect catalog counts';
  end if;

  result := public.community_content(author, 'questions', array['Geral']);
  if (result->>'imported')::int <> 1205 or jsonb_array_length(result->'ids') <> 1205
    or (select count(*) from public.questions where created_by = reader) <> 1205
    or (select count(*) from public.questions where created_by = reader and bank_name = 'Geral'
      and alternatives->0->>'is_correct' = 'true' and wrong_explanations = 'Distrator'
      and statement_image_urls[1] = 'https://example.invalid/image.png'
      and explanation_image_url = 'https://example.invalid/explanation.png') <> 1205 then
    raise exception 'Question import lost items or fields';
  end if;
  result := public.community_content(author, 'questions', array['Geral']);
  if (result->>'imported')::int <> 0 or jsonb_array_length(result->'ids') <> 1205 then
    raise exception 'Question retry returned wrong totals';
  end if;

  result := public.community_content(author, 'flashcards', array['Deck']);
  card_id := (result->'ids'->>0)::uuid;
  if (result->>'imported')::int <> 1 or not exists (
    select from public.flashcards where id = card_id and user_id = reader
    and bank_name = 'Deck' and status = 'new' and repetitions = 0 and interval = 0
    and ease_factor = 2.5 and last_review is null and next_review <= statement_timestamp()
    and front_image_url = 'https://example.invalid/card.png' and image_side = 'front'
    and occlusions->0->>'id' = 'oc'
  ) then
    raise exception 'Flashcard fields or review state were lost';
  end if;
  update public.flashcards set repetitions = 2, back = 'Editado' where id = card_id;
  result := public.community_content(author, 'flashcards', array['Deck']);
  if (result->>'imported')::int <> 0 or not exists (
    select from public.flashcards where id = card_id and repetitions = 2 and back = 'Editado'
  ) then raise exception 'Flashcard retry overwrote review or edits'; end if;

  result := public.community_content(author, 'summaries', array['__proto__']);
  if (result->>'imported')::int <> 1 or not exists (
    select from public.summaries where user_id = reader and title = 'Resumo'
    and content = 'Texto' and bank_name = '__proto__' and not is_favorite
  ) then raise exception 'Summary content or collection was lost'; end if;

  delete from public.friendships where id = invitation;
  begin
    perform public.community_content(author);
    raise exception 'Revoked friendship retained access';
  exception when insufficient_privilege then null;
  end;
end;
$$;

set local role anon;
do $$
begin
  perform public.community_content(current_setting('community_test.author')::uuid);
  raise exception 'Anonymous access was allowed';
exception when insufficient_privilege then null;
end;
$$;

rollback;

select 'community_import passed' as result;
