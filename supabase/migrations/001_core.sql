-- Soho Merch backend: core schema
-- Rules (Michael, Dec 2026): prices from 1 piece with tiers at 10/20/50, free delivery from AED 1,000 (else AED 50),
-- 5% VAT, 70% after design/sample approval and 30% on delivery, samples = 1-piece price + AED 50, refunded on return.

create sequence if not exists public.quote_ref_seq start 2101;
create sequence if not exists public.order_ref_seq start 1101;

-- ---------- people ----------
create table public.profiles(
  id uuid primary key references auth.users on delete cascade,
  email text,
  name text default '',
  company text default '',
  phone text default '',
  whatsapp_opt_in boolean not null default false,
  role text not null default 'client' check (role in ('client','team')),
  created_at timestamptz not null default now()
);
create table public.team_emails(email text primary key);

create or replace function public.is_team() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'team')
$$;

-- ---------- catalogue ----------
create table public.products(
  key text primary key,
  name text not null,
  kind text,
  tiers numeric[] not null,              -- price at 1 / 10 / 20 / 50+ pieces
  colours text[] not null,
  areas text[] not null,
  methods text[] not null,
  one_size boolean not null default false,
  active boolean not null default true,
  sort int not null default 0
);
create table public.print_methods(
  key text primary key, name text not null, unit numeric not null, setup numeric not null, moq int not null default 1
);
create table public.settings(key text primary key, value jsonb not null);

-- ---------- quotes, orders, money ----------
create table public.quotes(
  id uuid primary key default gen_random_uuid(),
  ref text unique not null default ('Q-' || nextval('public.quote_ref_seq')),
  user_id uuid references auth.users on delete set null,
  contact jsonb not null,                -- {name,email,phone,company}
  source text not null default 'website',
  status text not null default 'requested'
    check (status in ('draft','requested','sent','accepted','declined','expired','cancelled','paid')),
  lines jsonb not null default '[]',
  delivery jsonb,                        -- {mode:'deliver'|'collect', address}
  needed_by date,
  notes text,
  samples jsonb,                         -- {items:[{k,colour,size}], deposit}
  goods numeric not null default 0,
  discount_pct numeric not null default 0,
  delivery_fee numeric not null default 0,
  vat numeric not null default 0,
  total numeric not null default 0,
  estimate boolean not null default false,
  pay_now boolean not null default false,
  whatsapp_opt_in boolean not null default false,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  sent_at timestamptz,
  accepted_at timestamptz
);
create index on public.quotes(user_id);
create index on public.quotes(status);
create index on public.quotes((lower(contact->>'email')));

create table public.orders(
  id uuid primary key default gen_random_uuid(),
  ref text unique not null default ('SM-' || nextval('public.order_ref_seq')),
  quote_id uuid references public.quotes on delete set null,
  user_id uuid references auth.users on delete set null,
  contact jsonb not null,
  title text not null default '',
  lines jsonb not null default '[]',
  total numeric not null default 0,
  paid numeric not null default 0,
  stage text not null default 'design'
    check (stage in ('design','approved','printing','qc','ready','delivered','cancelled')),
  delivery jsonb,
  printer_started date,
  due_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.orders(user_id);
create index on public.orders(quote_id);

create table public.payments(
  id uuid primary key default gen_random_uuid(),
  quote_id uuid references public.quotes on delete cascade,
  order_id uuid references public.orders on delete cascade,
  kind text not null check (kind in ('full','deposit','balance','sample_deposit','refund')),
  amount numeric not null check (amount >= 0),
  status text not null default 'pending' check (status in ('pending','paid','refunded','failed','cancelled')),
  method text,                           -- stripe | bank | cash
  stripe_session text unique,
  stripe_payment_intent text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index on public.payments(quote_id);
create index on public.payments(order_id);

-- ---------- design approval ----------
create table public.proofs(
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders on delete cascade,
  version int not null default 1,
  image_path text not null,              -- storage: proofs bucket
  note text,
  status text not null default 'waiting' check (status in ('waiting','approved','changes','replaced')),
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references auth.users on delete set null,
  decision_note text
);
create index on public.proofs(order_id);

create table public.proof_comments(
  id uuid primary key default gen_random_uuid(),
  proof_id uuid not null references public.proofs on delete cascade,
  author uuid not null default auth.uid() references auth.users on delete cascade,
  from_team boolean not null default false,
  x real, y real,                        -- 0..1 position on the image, null = general comment
  body text not null check (length(body) between 1 and 2000),
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.proof_comments(proof_id);

create table public.samples(
  id uuid primary key default gen_random_uuid(),
  quote_id uuid references public.quotes on delete cascade,
  user_id uuid references auth.users on delete set null,
  k text not null, colour text not null, size text,
  deposit numeric not null default 0,
  status text not null default 'requested'
    check (status in ('requested','paid','sent','delivered','approved','rejected','returned','refunded')),
  sent_at timestamptz, delivered_at timestamptz, returned_at timestamptz, refunded_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.samples(quote_id);
create index on public.samples(user_id);

create table public.designs(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null default 'Untitled design',
  product text, colour text,
  state jsonb not null default '{}',
  preview_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.designs(user_id);

-- ---------- conversation ----------
create table public.messages(
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references auth.users on delete cascade,   -- whose thread
  order_id uuid references public.orders on delete set null,
  author uuid references auth.users on delete set null,
  from_team boolean not null default false,
  channel text not null default 'portal' check (channel in ('portal','whatsapp','email')),
  body text not null check (length(body) between 1 and 4000),
  attachment text,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index on public.messages(client_id, created_at);

create table public.notifications(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  title text not null, body text, link text,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index on public.notifications(user_id, created_at desc);

create table public.activity(
  id bigint generated always as identity primary key,
  kind text not null, ref text, body text not null,
  actor uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);

create table public.leads(
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('contact','brief','assistant')),
  name text, email text, phone text, company text, message text,
  data jsonb not null default '{}',
  user_id uuid references auth.users on delete set null,
  status text not null default 'new' check (status in ('new','contacted','quoted','closed')),
  created_at timestamptz not null default now()
);

create table public.inventory(
  product text not null references public.products on delete cascade,
  colour text not null, size text not null,
  qty int not null default 0,
  updated_at timestamptz not null default now(),
  primary key(product, colour, size)
);

-- outgoing WhatsApp and email, sent by the dispatch function once keys are in
create table public.outbox(
  id uuid primary key default gen_random_uuid(),
  channel text not null check (channel in ('whatsapp','email')),
  to_addr text not null,
  template text not null,
  payload jsonb not null default '{}',
  status text not null default 'queued' check (status in ('queued','sent','failed','skipped')),
  error text, attempts int not null default 0,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index on public.outbox(status, created_at);

-- updated_at
create or replace function public.touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
create trigger t_quotes before update on public.quotes for each row execute function public.touch();
create trigger t_orders before update on public.orders for each row execute function public.touch();
create trigger t_designs before update on public.designs for each row execute function public.touch();
