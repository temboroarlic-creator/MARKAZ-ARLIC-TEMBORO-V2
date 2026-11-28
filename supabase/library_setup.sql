-- MARKAZ ARLIC TEMBORO - Digital Library setup
-- Jalankan seluruh skrip ini melalui Supabase Dashboard > SQL Editor.
-- Superadmin tunggal: TEMBOROARLIC@GMAIL.COM
-- Jangan pernah menaruh service_role key di frontend.

begin;

-- 1. Tabel referensi dan kategori.
create table if not exists public.reference_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.teaching_references (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  category_id uuid references public.reference_categories(id) on delete set null,
  marhalah text not null default '',
  subject text not null default '',
  cover_url text,
  cover_path text,
  file_path text,
  file_size bigint not null default 0,
  source_type text not null default 'upload' check (source_type in ('upload','drive')),
  drive_id text,
  status text not null default 'draft' check (status in ('draft','published')),
  is_featured boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Kolom tambahan untuk instalasi yang sudah memiliki tabel sebelumnya.
alter table public.reference_categories add column if not exists name text not null default '';
alter table public.reference_categories add column if not exists slug text;
alter table public.reference_categories add column if not exists sort_order integer not null default 0;
alter table public.reference_categories add column if not exists created_at timestamptz not null default now();

alter table public.teaching_references add column if not exists title text not null default '';
alter table public.teaching_references add column if not exists description text not null default '';
alter table public.teaching_references add column if not exists category_id uuid references public.reference_categories(id) on delete set null;
alter table public.teaching_references add column if not exists marhalah text not null default '';
alter table public.teaching_references add column if not exists subject text not null default '';
alter table public.teaching_references add column if not exists cover_url text;
alter table public.teaching_references add column if not exists cover_path text;
alter table public.teaching_references add column if not exists file_path text;
alter table public.teaching_references add column if not exists file_size bigint not null default 0;
alter table public.teaching_references add column if not exists source_type text not null default 'upload';
alter table public.teaching_references add column if not exists drive_id text;
alter table public.teaching_references add column if not exists status text not null default 'draft';
alter table public.teaching_references add column if not exists is_featured boolean not null default false;
alter table public.teaching_references add column if not exists sort_order integer not null default 0;
alter table public.teaching_references add column if not exists created_at timestamptz not null default now();
alter table public.teaching_references add column if not exists updated_at timestamptz not null default now();

create table if not exists public.library_settings (
  id text primary key,
  title text not null default 'Kumpulan Referensi Mengajar',
  description text not null default 'Pusat bahan ajar, modul, buku, dan referensi pembelajaran Markaz Lughoh Temboro.',
  layout text not null default 'grid' check (layout in ('grid','list')),
  updated_at timestamptz not null default now()
);
alter table public.library_settings add column if not exists title text not null default 'Kumpulan Referensi Mengajar';
alter table public.library_settings add column if not exists description text not null default '';
alter table public.library_settings add column if not exists layout text not null default 'grid';
alter table public.library_settings add column if not exists updated_at timestamptz not null default now();

create table if not exists public.admin_activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  reference_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.admin_activity_logs add column if not exists actor_id uuid references auth.users(id) on delete set null;
alter table public.admin_activity_logs add column if not exists action text not null default 'unknown';
alter table public.admin_activity_logs add column if not exists reference_id uuid;
alter table public.admin_activity_logs add column if not exists details jsonb not null default '{}'::jsonb;
alter table public.admin_activity_logs add column if not exists created_at timestamptz not null default now();

insert into public.library_settings (id, title, description, layout)
values ('main', 'Kumpulan Referensi Mengajar', 'Pusat bahan ajar, modul, buku, dan referensi pembelajaran Markaz Lughoh Temboro.', 'grid')
on conflict (id) do nothing;

create index if not exists teaching_references_status_sort_idx
  on public.teaching_references (status, is_featured desc, sort_order, created_at desc);
create index if not exists teaching_references_category_idx
  on public.teaching_references (category_id);
create unique index if not exists reference_categories_slug_unique_idx
  on public.reference_categories (slug) where slug is not null;

-- 2. Fungsi verifikasi Superadmin. Email diperiksa di server/database, bukan hanya UI.
create or replace function public.is_superadmin()
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = 'temboroarlic@gmail.com';
$$;

grant execute on function public.is_superadmin() to anon, authenticated;

-- 3. RLS. Hapus policy lama pada tabel khusus perpustakaan agar tidak ada policy
-- permissive lama yang tanpa sengaja tetap memberi hak tulis ke pengguna lain.
do $$
declare p record;
begin
  for p in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('reference_categories','teaching_references','library_settings','admin_activity_logs')
  loop
    execute format('drop policy if exists %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;

alter table public.reference_categories enable row level security;
alter table public.teaching_references enable row level security;
alter table public.library_settings enable row level security;
alter table public.admin_activity_logs enable row level security;

grant select on public.reference_categories, public.teaching_references, public.library_settings to anon, authenticated;
grant insert, update, delete on public.reference_categories, public.teaching_references, public.library_settings to authenticated;
grant select, insert on public.admin_activity_logs to authenticated;

create policy "Public can read categories"
  on public.reference_categories for select to anon, authenticated using (true);
create policy "Only ARLIC superadmin can insert categories"
  on public.reference_categories for insert to authenticated with check (public.is_superadmin());
create policy "Only ARLIC superadmin can update categories"
  on public.reference_categories for update to authenticated using (public.is_superadmin()) with check (public.is_superadmin());
create policy "Only ARLIC superadmin can delete categories"
  on public.reference_categories for delete to authenticated using (public.is_superadmin());

create policy "Public can read published references"
  on public.teaching_references for select to anon, authenticated
  using (status = 'published' or public.is_superadmin());
create policy "Only ARLIC superadmin can insert references"
  on public.teaching_references for insert to authenticated with check (public.is_superadmin());
create policy "Only ARLIC superadmin can update references"
  on public.teaching_references for update to authenticated using (public.is_superadmin()) with check (public.is_superadmin());
create policy "Only ARLIC superadmin can delete references"
  on public.teaching_references for delete to authenticated using (public.is_superadmin());

create policy "Public can read library settings"
  on public.library_settings for select to anon, authenticated using (true);
create policy "Only ARLIC superadmin can insert settings"
  on public.library_settings for insert to authenticated with check (public.is_superadmin());
create policy "Only ARLIC superadmin can update settings"
  on public.library_settings for update to authenticated using (public.is_superadmin()) with check (public.is_superadmin());
create policy "Only ARLIC superadmin can delete settings"
  on public.library_settings for delete to authenticated using (public.is_superadmin());

create policy "Only ARLIC superadmin can read activity logs"
  on public.admin_activity_logs for select to authenticated using (public.is_superadmin());
create policy "Only ARLIC superadmin can insert activity logs"
  on public.admin_activity_logs for insert to authenticated with check (public.is_superadmin());

-- 4. Storage buckets: PDF privat (hanya PDF referensi terpublikasi yang dapat dibaca publik),
-- sampul publik agar gambar pada kartu referensi dapat ditampilkan.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('teaching-references', 'teaching-references', false, 20971520, array['application/pdf']),
  ('teaching-reference-covers', 'teaching-reference-covers', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Bersihkan hanya policy yang dipakai skrip ini, bukan policy storage bucket lain.
drop policy if exists "Public can read published reference PDFs" on storage.objects;
drop policy if exists "ARLIC superadmin can upload reference PDFs" on storage.objects;
drop policy if exists "ARLIC superadmin can update reference PDFs" on storage.objects;
drop policy if exists "ARLIC superadmin can delete reference PDFs" on storage.objects;
drop policy if exists "Public can read reference covers" on storage.objects;
drop policy if exists "ARLIC superadmin can upload reference covers" on storage.objects;
drop policy if exists "ARLIC superadmin can update reference covers" on storage.objects;
drop policy if exists "ARLIC superadmin can delete reference covers" on storage.objects;

create policy "Public can read published reference PDFs"
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'teaching-references'
    and (
      public.is_superadmin()
      or exists (
        select 1 from public.teaching_references r
        where r.file_path = name and r.status = 'published'
      )
    )
  );
create policy "ARLIC superadmin can upload reference PDFs"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'teaching-references' and public.is_superadmin());
create policy "ARLIC superadmin can update reference PDFs"
  on storage.objects for update to authenticated
  using (bucket_id = 'teaching-references' and public.is_superadmin())
  with check (bucket_id = 'teaching-references' and public.is_superadmin());
create policy "ARLIC superadmin can delete reference PDFs"
  on storage.objects for delete to authenticated
  using (bucket_id = 'teaching-references' and public.is_superadmin());

create policy "Public can read reference covers"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'teaching-reference-covers');
create policy "ARLIC superadmin can upload reference covers"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'teaching-reference-covers' and public.is_superadmin());
create policy "ARLIC superadmin can update reference covers"
  on storage.objects for update to authenticated
  using (bucket_id = 'teaching-reference-covers' and public.is_superadmin())
  with check (bucket_id = 'teaching-reference-covers' and public.is_superadmin());
create policy "ARLIC superadmin can delete reference covers"
  on storage.objects for delete to authenticated
  using (bucket_id = 'teaching-reference-covers' and public.is_superadmin());

commit;

-- CATATAN:
-- 1) Buat/invite user TEMBOROARLIC@GMAIL.COM melalui Supabase Authentication > Users.
-- 2) Isi Project URL dan anon/public key pada assets/js/config.js.
-- 3) Jangan gunakan service_role key di browser.
