-- Only the recipient can accept a pending invitation. Keep participants immutable.
drop policy if exists "Users can insert friendship requests" on public.friendships;
create policy "Users can insert friendship requests" on public.friendships
  for insert to authenticated
  with check ((select auth.uid()) = requester_id and addressee_id <> requester_id and status = 'pending');

drop policy if exists "Users can update own friendships" on public.friendships;
drop policy if exists "Users can update their own received friendships" on public.friendships;
create policy "Users can accept received friendship requests" on public.friendships
  for update to authenticated
  using ((select auth.uid()) = addressee_id and status = 'pending')
  with check ((select auth.uid()) = addressee_id and status = 'accepted');

revoke update on public.friendships from public, anon, authenticated;
grant update (status) on public.friendships to authenticated;

-- Cross-account reads stay inside an unexposed schema. Normal summary RLS stays in place.
create schema if not exists qbank_private;
revoke all on schema qbank_private from public, anon, authenticated;
grant usage on schema qbank_private to authenticated;

create function qbank_private.community_content(
  friend_id uuid,
  content_type text,
  selected_banks text[]
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  recipient uuid := auth.uid();
  copied_at timestamptz := statement_timestamp();
  result jsonb;
begin
  if recipient is null or recipient = friend_id then
    raise exception using errcode = '42501', message = 'Abra o perfil de uma amizade confirmada.';
  end if;

  perform 1
  from public.friendships f
  join public.profiles p on p.id = friend_id and p.deleted_at is null
  where f.status = 'accepted' and (
    (f.requester_id = recipient and f.addressee_id = friend_id)
    or (f.requester_id = friend_id and f.addressee_id = recipient)
  )
  for share of f;
  if not found then
    raise exception using errcode = '42501', message = 'A amizade precisa estar confirmada para acessar os bancos.';
  end if;

  if selected_banks is null then
    with banks as (
      select 'questions' as kind, coalesce(nullif(bank_name, ''), 'Geral') as name, count(*) as count
      from public.questions where created_by = friend_id group by 2
      union all
      select 'flashcards', coalesce(nullif(bank_name, ''), 'Principal'), count(*)
      from public.flashcards where user_id = friend_id group by 2
      union all
      select 'summaries', coalesce(nullif(bank_name, ''), 'Meus Resumos'), count(*)
      from public.summaries where user_id = friend_id group by 2
    ), grouped as (
      select kind, jsonb_agg(jsonb_build_object('name', name, 'count', count) order by name) as collections
      from banks group by kind
    )
    select coalesce(jsonb_object_agg(kind, collections), '{}'::jsonb) into result from grouped;
    return result;
  end if;

  if cardinality(selected_banks) = 0 then
    raise exception using errcode = '22023', message = 'Selecione pelo menos um banco.';
  end if;

  -- The copy ID is stable for a recipient, source and type, including concurrent retries.
  -- ON CONFLICT preserves local edits and study progress on copies already imported.
  case content_type
    when 'questions' then
      with source as (
        select q.*, md5('community:questions:' || recipient || ':' || q.id)::uuid as copy_id,
          coalesce(nullif(q.bank_name, ''), 'Geral') as copy_bank
        from public.questions q
        where q.created_by = friend_id
          and coalesce(nullif(q.bank_name, ''), 'Geral') = any(selected_banks)
      ), copied as (
        insert into public.questions (
          id, created_by, category, subcategory, difficulty, statement, statement_image_url,
          alternatives, explanation, explanation_image_url, tags, reference, bank_name,
          statement_image_urls, wrong_explanations, maintenance_checked, created_at, updated_at
        )
        select copy_id, recipient, category, subcategory, difficulty, statement, statement_image_url,
          alternatives, explanation, explanation_image_url, tags, reference, copy_bank,
          statement_image_urls, wrong_explanations, maintenance_checked, copied_at, copied_at
        from source order by copy_id
        on conflict (id) do nothing returning id
      )
      select jsonb_build_object('imported', (select count(*) from copied),
        'ids', coalesce(jsonb_agg(copy_id), '[]'::jsonb)) into result from source;
    when 'flashcards' then
      with source as (
        select c.*, md5('community:flashcards:' || recipient || ':' || c.id)::uuid as copy_id,
          coalesce(nullif(c.bank_name, ''), 'Principal') as copy_bank
        from public.flashcards c
        where c.user_id = friend_id
          and coalesce(nullif(c.bank_name, ''), 'Principal') = any(selected_banks)
      ), copied as (
        insert into public.flashcards (
          id, user_id, front, back, category, occlusions, front_image_url, back_image_url, image_side,
          bank_name, status, interval, ease_factor, repetitions, next_review, last_review, created_at, updated_at
        )
        select copy_id, recipient, front, back, category, occlusions, front_image_url, back_image_url, image_side,
          copy_bank, 'new', 0, 2.5, 0, copied_at, null, copied_at, copied_at
        from source order by copy_id
        on conflict (id) do nothing returning id
      )
      select jsonb_build_object('imported', (select count(*) from copied),
        'ids', coalesce(jsonb_agg(copy_id), '[]'::jsonb)) into result from source;
    when 'summaries' then
      with source as (
        select s.*, md5('community:summaries:' || recipient || ':' || s.id)::uuid as copy_id,
          coalesce(nullif(s.bank_name, ''), 'Meus Resumos') as copy_bank
        from public.summaries s
        where s.user_id = friend_id
          and coalesce(nullif(s.bank_name, ''), 'Meus Resumos') = any(selected_banks)
      ), copied as (
        insert into public.summaries (
          id, user_id, title, content, category, bank_name, is_favorite, last_edited, updated_at
        )
        select copy_id, recipient, title, coalesce(content, ''), coalesce(category, 'Geral'),
          copy_bank, false, copied_at, copied_at
        from source order by copy_id
        on conflict (id) do nothing returning id
      )
      select jsonb_build_object('imported', (select count(*) from copied),
        'ids', coalesce(jsonb_agg(copy_id), '[]'::jsonb)) into result from source;
    else
      raise exception using errcode = '22023', message = 'Tipo de conteúdo inválido.';
  end case;

  return result;
end;
$$;

revoke all on function qbank_private.community_content(uuid, text, text[]) from public, anon, authenticated;
grant execute on function qbank_private.community_content(uuid, text, text[]) to authenticated;

create function public.community_content(
  friend_id uuid,
  content_type text default null,
  selected_banks text[] default null
)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select qbank_private.community_content(friend_id, content_type, selected_banks);
$$;

revoke all on function public.community_content(uuid, text, text[]) from public, anon, authenticated;
grant execute on function public.community_content(uuid, text, text[]) to authenticated;
