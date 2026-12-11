-- Le Comptoir · écrans (points de vente, écrans, playlists, médiathèque)
-- À exécuter une fois dans Supabase (SQL Editor). Puis définir dans Vercel :
--   VITE_SUPABASE_URL = https://<projet>.supabase.co
--   VITE_SUPABASE_KEY = <clé publique "anon" / publishable>
do $$
declare t text;
begin
  foreach t in array array['lc_shops','lc_screens','lc_playlists','lc_media','lc_settings'] loop
    execute format('create table if not exists public.%I (id text primary key, data jsonb not null, updated_at timestamptz not null default now())', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "lc_all" on public.%I', t);
    execute format('create policy "lc_all" on public.%I for all to anon, authenticated using (true) with check (true)', t);
    begin execute format('alter publication supabase_realtime add table public.%I', t); exception when duplicate_object then null; end;
  end loop;
end $$;

-- horloge commune des télés (millisecondes) : sert à la synchro des murs d'écrans
create or replace function public.lc_now() returns double precision
language sql stable set search_path = '' as $$ select extract(epoch from clock_timestamp()) * 1000 $$;
grant execute on function public.lc_now() to anon, authenticated;

-- stockage des photos / vidéos des écrans (50 Mo par fichier)
insert into storage.buckets (id, name, public, file_size_limit)
values ('lc-media', 'lc-media', true, 52428800)
on conflict (id) do update set public = true;
drop policy if exists "lc_media_read" on storage.objects;
drop policy if exists "lc_media_write" on storage.objects;
drop policy if exists "lc_media_delete" on storage.objects;
create policy "lc_media_read" on storage.objects for select to anon, authenticated using (bucket_id = 'lc-media');
create policy "lc_media_write" on storage.objects for insert to anon, authenticated with check (bucket_id = 'lc-media');
create policy "lc_media_delete" on storage.objects for delete to anon, authenticated using (bucket_id = 'lc-media');
