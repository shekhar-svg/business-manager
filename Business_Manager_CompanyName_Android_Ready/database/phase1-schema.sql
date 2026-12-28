-- BUSINESS MANAGER - PHASE 1 DATABASE
-- Run ONLY in a brand-new Supabase project created for this SaaS.
-- Do not run in the existing Dos Electronics production project.
-- This script does not migrate or modify Dos Electronics records.

create extension if not exists pgcrypto;

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 120),
  slug text not null unique,
  business_type text,
  contact_name text,
  contact_email text not null,
  phone text,
  status text not null default 'pending' check (status in ('pending','active','rejected','suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.company_users (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'company_owner' check (role in ('company_owner','company_admin','manager','employee')),
  status text not null default 'pending' check (status in ('pending','active','disabled')),
  created_at timestamptz not null default now(),
  unique(company_id,user_id)
);

create table if not exists public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.branches (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  name text not null,
  address text,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.company_modules (
  company_id uuid not null references public.companies(id) on delete cascade,
  module_key text not null,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  primary key(company_id,module_key)
);

create table if not exists public.tenant_app_records (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  branch_id uuid references public.branches(id) on delete set null,
  collection text not null,
  record_id text not null,
  data jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(company_id,collection,record_id)
);

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  company_id uuid references public.companies(id) on delete set null,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists company_users_user_idx on public.company_users(user_id);
create index if not exists company_users_company_idx on public.company_users(company_id);
create index if not exists tenant_records_company_collection_idx on public.tenant_app_records(company_id,collection);
create index if not exists audit_logs_company_created_idx on public.audit_logs(company_id,created_at desc);

-- Helper functions use SECURITY DEFINER to avoid RLS recursion when checking membership.
create or replace function public.is_platform_admin()
returns boolean language sql stable security definer
set search_path = '' as $$
  select exists (
    select 1 from public.platform_admins pa
    where pa.user_id = (select auth.uid())
  );
$$;

create or replace function public.is_active_company_member(p_company_id uuid)
returns boolean language sql stable security definer
set search_path = '' as $$
  select exists (
    select 1
    from public.company_users cu
    join public.companies c on c.id = cu.company_id
    where cu.user_id = (select auth.uid())
      and cu.company_id = p_company_id
      and cu.status = 'active'
      and c.status = 'active'
  );
$$;

create or replace function public.has_company_role(p_company_id uuid, p_roles text[])
returns boolean language sql stable security definer
set search_path = '' as $$
  select exists (
    select 1
    from public.company_users cu
    join public.companies c on c.id = cu.company_id
    where cu.user_id = (select auth.uid())
      and cu.company_id = p_company_id
      and cu.status = 'active'
      and c.status = 'active'
      and cu.role = any(p_roles)
  );
$$;

-- Registration RPC: authenticated user creates a pending company and pending owner membership.
create or replace function public.request_company_registration(
  p_name text,
  p_business_type text,
  p_contact_name text,
  p_phone text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_email text;
  v_slug text;
  v_company_id uuid;
begin
  if v_user is null then raise exception 'You must be signed in to register a company.'; end if;
  select lower(email) into v_email from auth.users where id = v_user;
  if v_email is null then raise exception 'Authenticated email not found.'; end if;
  if p_name is null or char_length(trim(p_name)) < 2 then raise exception 'Enter a valid company name.'; end if;
  if exists (select 1 from public.company_users where user_id=v_user and status in ('pending','active')) then
    raise exception 'This user already has a pending or active company membership.';
  end if;
  v_slug := regexp_replace(lower(trim(p_name)), '[^a-z0-9]+', '-', 'g');
  v_slug := trim(both '-' from v_slug);
  if v_slug = '' then v_slug := 'company'; end if;
  v_slug := v_slug || '-' || substr(replace(gen_random_uuid()::text,'-',''),1,8);
  insert into public.companies(name,slug,business_type,contact_name,contact_email,phone,status)
  values(trim(p_name),v_slug,nullif(trim(p_business_type),''),nullif(trim(p_contact_name),''),v_email,nullif(trim(p_phone),''),'pending')
  returning id into v_company_id;
  insert into public.company_users(company_id,user_id,role,status)
  values(v_company_id,v_user,'company_owner','pending');
  return v_company_id;
end;
$$;

create or replace function public.approve_company_registration(p_company_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'Platform administrator access required.'; end if;
  update public.companies set status='active',updated_at=now()
  where id=p_company_id and status='pending';
  if not found then raise exception 'Pending company registration not found.'; end if;
  update public.company_users set status='active'
  where company_id=p_company_id and role='company_owner' and status='pending';
  insert into public.company_modules(company_id,module_key,enabled)
  select p_company_id,m,true
  from unnest(array[
    'dashboard','customers','suppliers','products','inventory','purchases','sales',
    'quotations','invoices','payments','expenses','employees','reports','branches',
    'dispatch','service_jobs','notifications'
  ]) as m
  on conflict(company_id,module_key) do update set enabled=true;
  insert into public.audit_logs(company_id,actor_user_id,action,entity_type,entity_id)
  values(p_company_id,(select auth.uid()),'company_approved','company',p_company_id::text);
end;
$$;

-- Enable RLS on every exposed table.
alter table public.companies enable row level security;
alter table public.company_users enable row level security;
alter table public.platform_admins enable row level security;
alter table public.branches enable row level security;
alter table public.company_modules enable row level security;
alter table public.tenant_app_records enable row level security;
alter table public.audit_logs enable row level security;

-- Companies: members see their own active/pending company; platform admins see all.
create policy "company_select_member_or_platform_admin" on public.companies
for select to authenticated
using (public.is_platform_admin() or exists (
  select 1 from public.company_users cu
  where cu.company_id=companies.id and cu.user_id=(select auth.uid())
));
create policy "company_update_owner_admin_or_platform_admin" on public.companies
for update to authenticated
using (public.is_platform_admin() or public.has_company_role(id,array['company_owner','company_admin']))
with check (public.is_platform_admin() or public.has_company_role(id,array['company_owner','company_admin']));

-- Memberships: users can see their own memberships; company owners/admins manage members of their company.
create policy "membership_select_self_or_company_admin" on public.company_users
for select to authenticated
using (user_id=(select auth.uid()) or public.is_platform_admin() or public.has_company_role(company_id,array['company_owner','company_admin']));
-- Membership changes are intentionally not exposed directly to browser users in Phase 1.
-- A controlled invitation / role-management RPC will be added in a later phase.

-- Platform admin records are visible only to platform admins and the matching user.
create policy "platform_admin_select_self_or_admin" on public.platform_admins
for select to authenticated
using (user_id=(select auth.uid()) or public.is_platform_admin());

create policy "branches_select_company_member" on public.branches
for select to authenticated
using (public.is_platform_admin() or public.is_active_company_member(company_id));
create policy "branches_write_company_admin" on public.branches
for all to authenticated
using (public.is_platform_admin() or public.has_company_role(company_id,array['company_owner','company_admin']))
with check (public.is_platform_admin() or public.has_company_role(company_id,array['company_owner','company_admin']));

create policy "modules_select_company_member" on public.company_modules
for select to authenticated
using (public.is_platform_admin() or public.is_active_company_member(company_id));
create policy "modules_manage_platform_admin" on public.company_modules
for all to authenticated
using (public.is_platform_admin())
with check (public.is_platform_admin());

create policy "tenant_records_select_company_member" on public.tenant_app_records
for select to authenticated
using (public.is_platform_admin() or public.is_active_company_member(company_id));
create policy "tenant_records_insert_company_manager" on public.tenant_app_records
for insert to authenticated
with check (public.is_platform_admin() or public.has_company_role(company_id,array['company_owner','company_admin','manager']));
create policy "tenant_records_update_company_manager" on public.tenant_app_records
for update to authenticated
using (public.is_platform_admin() or public.has_company_role(company_id,array['company_owner','company_admin','manager']))
with check (public.is_platform_admin() or public.has_company_role(company_id,array['company_owner','company_admin','manager']));
create policy "tenant_records_delete_company_admin" on public.tenant_app_records
for delete to authenticated
using (public.is_platform_admin() or public.has_company_role(company_id,array['company_owner','company_admin']));

create policy "audit_select_company_admin" on public.audit_logs
for select to authenticated
using (public.is_platform_admin() or public.has_company_role(company_id,array['company_owner','company_admin']));
create policy "audit_insert_company_member" on public.audit_logs
for insert to authenticated
with check (public.is_platform_admin() or public.is_active_company_member(company_id));

grant usage on schema public to authenticated;
grant select,update on public.companies to authenticated;
grant select on public.company_users to authenticated;
grant select on public.platform_admins to authenticated;
grant select,insert,update,delete on public.branches to authenticated;
grant select,insert,update,delete on public.company_modules to authenticated;
grant select,insert,update,delete on public.tenant_app_records to authenticated;
grant select,insert on public.audit_logs to authenticated;
grant execute on function public.request_company_registration(text,text,text,text) to authenticated;
grant execute on function public.approve_company_registration(uuid) to authenticated;
revoke all on function public.is_platform_admin() from public, anon;
revoke all on function public.is_active_company_member(uuid) from public, anon;
revoke all on function public.has_company_role(uuid,text[]) from public, anon;
grant execute on function public.is_platform_admin() to authenticated;
grant execute on function public.is_active_company_member(uuid) to authenticated;
grant execute on function public.has_company_role(uuid,text[]) to authenticated;

-- IMPORTANT: after creating your own Auth user, make that user a platform admin:
-- insert into public.platform_admins(user_id)
-- select id from auth.users where lower(email)=lower('YOUR-ADMIN-EMAIL');
-- Run that statement manually with your own email. Do not expose service_role keys.
