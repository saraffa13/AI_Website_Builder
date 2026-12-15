create table public.profiles(
 id uuid primary key references auth.users on delete cascade,
 display_name text not null,created_at timestamptz not null default now()
);
create function public.init_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,display_name) values(new.id,split_part(coalesce(new.email,'Member'),'@',1));
 return new;
end $$;
create trigger create_profile after insert on auth.users for each row execute function public.init_profile();
create table public.projects(
 id uuid primary key default gen_random_uuid(),owner_id uuid not null references auth.users on delete cascade,
 name text not null check(length(name) between 1 and 70),
 slug text unique not null check(slug ~ '^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]$'),
 revision int not null default 0,version int not null default 0,
 published_at timestamptz,status text generated always as(case when published_at is null then 'draft' else 'published' end) stored,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index recent on public.projects(owner_id,updated_at desc);
create table public.project_pages(
 id uuid primary key default gen_random_uuid(),project_id uuid not null references public.projects on delete cascade,
 path text not null check(path ~ '^/[a-z0-9-]{0,60}$'),draft_schema jsonb not null check(jsonb_typeof(draft_schema)='array'),
 updated_at timestamptz not null default now(),unique(project_id,path)
);
create table public.publications(
 id uuid primary key default gen_random_uuid(),project_id uuid not null references public.projects on delete cascade,
 snapshot jsonb not null,version int not null check(version>0),published_at timestamptz not null default now(),unique(project_id,version)
);
create function public.immutable_version() returns trigger language plpgsql as $$
begin raise exception 'Published versions are immutable';end $$;
create trigger freeze_version before update on public.publications for each row execute function public.immutable_version();
create table public.domains(
 id uuid primary key default gen_random_uuid(),project_id uuid not null references public.projects on delete cascade,
 hostname text unique not null check(hostname=lower(hostname)),verification_status text default 'pending' not null check(verification_status in ('pending','verified','failed'))
);
create index domain_projects on public.domains(project_id);
create table public.assets(
 id uuid primary key default gen_random_uuid(),project_id uuid not null references public.projects on delete cascade,
 storage_path text not null unique,mime_type text not null,created_at timestamptz not null default now()
);
create index asset_projects on public.assets(project_id);
insert into storage.buckets(id,name,public) values('media','media',true) on conflict do nothing;
create table public.ai_usage(key text primary key,n int not null);
alter table public.ai_usage enable row level security;
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
create policy read_profile on public.profiles for select to authenticated using(id=(select auth.uid()));
create policy read_projects on public.projects for select to authenticated using(owner_id=(select auth.uid()));
do $$ declare t text;
begin
 foreach t in array array['project_pages','publications','domains','assets'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('create policy read_own on public.%I for select to authenticated using(exists(select 1 from public.projects p where p.id=project_id and p.owner_id=(select auth.uid())))',t);
 end loop;
end $$;
-- All writes pass through authenticated server actions. Only service_role can execute the mutation.
create function public.commit_site(uid uuid,doc jsonb,expected int,action text) returns void language plpgsql set search_path=public as $$
declare pid uuid:=(doc->>'id')::uuid; rec jsonb;
begin
 if action='create' then
 insert into projects(id,owner_id,name,slug) values(pid,uid,doc->>'name',doc->>'slug');
 else
 perform 1 from projects where id=pid and owner_id=uid and revision=expected for update;
 if not found then raise exception 'Conflict';end if;
 if action='delete' then delete from projects where id=pid;return;end if;
 if action='publish' then
 insert into publications(project_id,snapshot,version,published_at) values(pid,doc,(doc->>'version')::int,(doc->>'published_at')::timestamptz);
 end if;
 update projects set name=doc->>'name',revision=expected+1,updated_at=now(),version=(doc->>'version')::int,published_at=(doc->>'published_at')::timestamptz where id=pid;
 end if;
 if action in ('create','save') then
 delete from project_pages where project_id=pid and path not in (select value->>'path' from jsonb_array_elements(doc->'pages'));
 for rec in select value from jsonb_array_elements(doc->'pages') loop
 insert into project_pages(project_id,path,draft_schema) values(pid,rec->>'path',rec->'nodes')
 on conflict(project_id,path) do update set draft_schema=excluded.draft_schema,updated_at=now();
 end loop;
 end if;
end $$;
create function public.live_site(site_slug text) returns jsonb language sql stable set search_path=public as $$
 select v.snapshot from projects p join publications v on v.project_id=p.id and v.version=p.version where p.slug=site_slug and p.published_at is not null
$$;
create function public.take_credit(bucket text) returns boolean language sql set search_path=public as $$
 insert into ai_usage values(bucket,1) on conflict(key) do update set n=ai_usage.n+1 returning n<=10
$$;
revoke all on function public.commit_site(uuid,jsonb,int,text),public.live_site(text),public.take_credit(text) from public,anon,authenticated;
grant execute on function public.commit_site(uuid,jsonb,int,text),public.live_site(text),public.take_credit(text) to service_role;
grant all on public.projects,public.project_pages,public.publications,public.domains,public.assets,public.ai_usage,public.profiles to service_role;
grant select on public.projects,public.project_pages,public.publications,public.domains,public.assets,public.profiles to authenticated;
