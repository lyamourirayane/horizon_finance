-- Horizon — stockage du budget dans Supabase.
-- Une ligne par élément (opération, catégorie, règle récurrente, réglages, clé du journal des récurrents).
-- Le contenu est en JSONB, validé côté application par les schémas Zod (même format que le stockage local
-- et que les sauvegardes JSON) : le modèle peut évoluer sans migration SQL.

create table if not exists public.budget_items (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  kind       text        not null check (kind in ('transaction', 'category', 'recurring', 'settings', 'recurring_log')),
  id         text        not null check (char_length(id) between 1 and 200),
  data       jsonb       not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, id)
);

-- Row Level Security : chaque utilisateur ne voit et ne modifie que ses lignes.
alter table public.budget_items enable row level security;

create policy "budget_items_select_own" on public.budget_items
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "budget_items_insert_own" on public.budget_items
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "budget_items_update_own" on public.budget_items
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "budget_items_delete_own" on public.budget_items
  for delete to authenticated using ((select auth.uid()) = user_id);

create or replace function public.touch_budget_items() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists budget_items_touch on public.budget_items;
create trigger budget_items_touch before update on public.budget_items
  for each row execute function public.touch_budget_items();

-- Remplacement atomique (import, démo, migration des données locales) : tout ou rien.
-- SECURITY INVOKER : les politiques RLS ci-dessus s'appliquent.
create or replace function public.replace_budget_items(items jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  delete from public.budget_items where user_id = auth.uid();
  insert into public.budget_items (user_id, kind, id, data)
  select auth.uid(), x.kind, x.id, x.data
  from jsonb_to_recordset(coalesce(items, '[]'::jsonb)) as x(kind text, id text, data jsonb);
end $$;

revoke all on function public.replace_budget_items(jsonb) from public, anon;
grant execute on function public.replace_budget_items(jsonb) to authenticated;
