-- ---------- money ----------
create or replace function public.r2(n numeric) returns numeric language sql immutable set search_path = '' as $$ select round(n, 2) $$;

-- Prices every line on the server from the catalogue, so a browser can't set its own prices.
create or replace function public.price_lines(p_lines jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  l jsonb; out jsonb := '[]'; pr public.products; m public.print_methods; dtf public.print_methods;
  q int; idx int; g numeric; per numeric; setup numeric; est boolean; any_est boolean := false; goods numeric := 0;
  design text; areas text[]; a text; f jsonb; sizes jsonb; ssum int;
begin
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then
    raise exception 'Add at least one item.' using errcode = 'P0001';
  end if;
  if jsonb_array_length(p_lines) > 30 then raise exception 'A quote can have up to 30 items.' using errcode = 'P0001'; end if;
  select value into f from public.settings where key = 'area_factor';
  select * into dtf from public.print_methods where key = 'dtf';
  for l in select * from jsonb_array_elements(p_lines) loop
    select * into pr from public.products where key = l->>'k' and active;
    if not found then raise exception 'Unknown item %.', l->>'k' using errcode = 'P0001'; end if;
    if not (l->>'colour') = any(pr.colours) then raise exception '% doesn''t come in %.', pr.name, l->>'colour' using errcode = 'P0001'; end if;
    q := coalesce((l->>'qty')::int, 0);
    if q < 1 or q > 5000 then raise exception 'Quantity for % must be between 1 and 5,000.', pr.name using errcode = 'P0001'; end if;
    design := coalesce(l->>'design', 'plain');
    if design not in ('plain','diy','artwork','custom') then raise exception 'Choose how to design the %.', pr.name using errcode = 'P0001'; end if;
    sizes := null;
    if not pr.one_size and jsonb_typeof(l->'sizes') = 'object' then
      select coalesce(sum(greatest(0, coalesce(value::text::int, 0))), 0) into ssum
        from jsonb_each(l->'sizes') where key in ('S','M','L','XL','XXL');
      if ssum = q then
        select jsonb_object_agg(key, value) into sizes from jsonb_each(l->'sizes') where key in ('S','M','L','XL','XXL');
      end if;
    end if;
    idx := case when q >= 50 then 4 when q >= 20 then 3 when q >= 10 then 2 else 1 end;
    g := pr.tiers[idx]; per := 0; setup := 0; est := false; areas := '{}';
    if design = 'diy' then
      select * into m from public.print_methods where key = coalesce(l->>'method', 'dtf') and key = any(pr.methods);
      if not found then select * into m from public.print_methods where key = 'dtf'; end if;
      select coalesce(array_agg(distinct x), '{}') into areas
        from jsonb_array_elements_text(coalesce(l->'areas', '[]')) x where x = any(pr.areas);
      if cardinality(areas) = 0 then raise exception 'Add your design to at least one area of the %.', pr.name using errcode = 'P0001'; end if;
      foreach a in array areas loop per := per + m.unit * coalesce((f->>a)::numeric, 1); end loop;
      setup := m.setup * cardinality(areas);
    elsif design in ('artwork','custom') then
      per := dtf.unit; est := true; any_est := true;
      select coalesce(array_agg(distinct x), '{}') into areas
        from jsonb_array_elements_text(coalesce(l->'areas', '[]')) x where x = any(pr.areas);
    end if;
    goods := goods + (g + per) * q + setup;
    out := out || jsonb_build_object(
      'k', pr.key, 'name', pr.name, 'colour', l->>'colour', 'qty', q, 'sizes', sizes,
      'design', design, 'method', case when design = 'diy' then m.key else null end, 'areas', to_jsonb(areas),
      'unit_blank', g, 'unit_print', public.r2(per), 'setup', setup, 'line_total', public.r2((g + per) * q + setup),
      'estimate', est,
      'notes', left(coalesce(l->>'notes', ''), 1000),
      'art', coalesce(l->'art', '[]'::jsonb),           -- storage paths of uploaded artwork
      'preview', l->>'preview',                          -- storage path of the mockup image
      'design_state', l->'design_state');                -- studio settings, so the team can reopen it
  end loop;
  return jsonb_build_object('lines', out, 'goods', public.r2(goods), 'estimate', any_est);
end $$;

create or replace function public.totals(p_goods numeric, p_discount numeric default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb; g numeric; del numeric; vat numeric;
begin
  select value into r from public.settings where key = 'rules';
  g := public.r2(p_goods * (1 - coalesce(p_discount, 0) / 100));
  del := case when g >= (r->>'free_delivery')::numeric then 0 else (r->>'delivery_fee')::numeric end;
  vat := public.r2((g + del) * (r->>'vat')::numeric);
  return jsonb_build_object('goods', g, 'delivery_fee', del, 'vat', vat, 'total', public.r2(g + del + vat));
end $$;

-- ---------- messages out ----------
create or replace function public.enqueue(p_channel text, p_to text, p_template text, p_payload jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_to is null or btrim(p_to) = '' then return; end if;
  insert into public.outbox(channel, to_addr, template, payload) values (p_channel, btrim(p_to), p_template, coalesce(p_payload, '{}'));
end $$;

-- Tell a client: portal notification (if they have an account), email, and WhatsApp if they opted in.
create or replace function public.notify_client(p_user uuid, p_contact jsonb, p_wa boolean, p_title text, p_body text,
                                                p_link text, p_template text, p_payload jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare em text := p_contact->>'email'; ph text := p_contact->>'phone'; pf public.profiles;
begin
  if p_user is not null then
    insert into public.notifications(user_id, title, body, link) values (p_user, p_title, p_body, p_link);
    select * into pf from public.profiles where id = p_user;
    if found then
      em := coalesce(nullif(pf.email, ''), em);
      if pf.whatsapp_opt_in and coalesce(pf.phone, '') <> '' then ph := pf.phone; p_wa := true; end if;
    end if;
  end if;
  perform public.enqueue('email', em, p_template,
    coalesce(p_payload, '{}') || jsonb_build_object('title', p_title, 'body', p_body, 'link', p_link, 'name', p_contact->>'name'));
  if coalesce(p_wa, false) then
    perform public.enqueue('whatsapp', ph, p_template,
      coalesce(p_payload, '{}') || jsonb_build_object('title', p_title, 'body', p_body, 'link', p_link, 'name', p_contact->>'name'));
  end if;
end $$;

-- Tell the team: activity log, email to every team address, WhatsApp to the team numbers in settings.
create or replace function public.notify_team(p_kind text, p_ref text, p_body text, p_template text, p_payload jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare e text; n text;
begin
  insert into public.activity(kind, ref, body, actor) values (p_kind, p_ref, p_body, auth.uid());
  for e in select email from public.team_emails loop
    perform public.enqueue('email', e, p_template, coalesce(p_payload, '{}') || jsonb_build_object('body', p_body, 'ref', p_ref));
  end loop;
  for n in select jsonb_array_elements_text(value) from public.settings where key = 'team_whatsapp' loop
    perform public.enqueue('whatsapp', n, p_template, coalesce(p_payload, '{}') || jsonb_build_object('body', p_body, 'ref', p_ref));
  end loop;
end $$;

-- ---------- website: quote requests and enquiries (anyone, signed in or not) ----------
create or replace function public.submit_quote(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c jsonb := p->'contact'; em text := lower(btrim(p->'contact'->>'email')); priced jsonb; t jsonb;
  qid uuid; qref text; r jsonb; smp jsonb := null; s jsonb; pr public.products; dep numeric := 0;
  pay_id uuid := null; all_plain boolean; uid uuid := auth.uid(); wa boolean := coalesce((p->>'whatsapp_opt_in')::boolean, false);
begin
  if coalesce(btrim(c->>'name'), '') = '' or length(c->>'name') > 120 then raise exception 'Add your name.' using errcode = 'P0001'; end if;
  if em is null or em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(em) > 200 then raise exception 'Enter an email we can reply to.' using errcode = 'P0001'; end if;
  if (select count(*) from public.quotes where lower(contact->>'email') = em and created_at > now() - interval '1 hour') >= 8 then
    raise exception 'You''ve sent several quotes in the last hour. Give us a moment, or message us on WhatsApp.' using errcode = 'P0001';
  end if;
  if coalesce(p->'delivery'->>'mode', 'deliver') = 'deliver' and coalesce(btrim(p->'delivery'->>'address'), '') = '' then
    raise exception 'Add a delivery address, or choose to collect from the studio.' using errcode = 'P0001';
  end if;
  priced := public.price_lines(p->'lines');
  t := public.totals((priced->>'goods')::numeric, 0);
  select value into r from public.settings where key = 'rules';
  select bool_and(x->>'design' = 'plain') into all_plain from jsonb_array_elements(priced->'lines') x;

  if jsonb_typeof(p->'samples'->'items') = 'array' and jsonb_array_length(p->'samples'->'items') > 0 then
    for s in select * from jsonb_array_elements(p->'samples'->'items') loop
      select * into pr from public.products where key = s->>'k';
      if found then dep := dep + pr.tiers[1]; end if;
    end loop;
    dep := dep + (r->>'sample_delivery')::numeric;
    smp := jsonb_build_object('items', p->'samples'->'items', 'deposit', dep);
  end if;

  insert into public.quotes(user_id, contact, source, status, lines, delivery, needed_by, notes, samples,
                            goods, delivery_fee, vat, total, estimate, pay_now, whatsapp_opt_in)
  values (uid,
          jsonb_build_object('name', left(btrim(c->>'name'), 120), 'email', em, 'phone', left(coalesce(c->>'phone', ''), 40),
                             'company', left(coalesce(c->>'company', ''), 160)),
          'website', 'requested', priced->'lines', p->'delivery', nullif(p->>'needed_by', '')::date,
          left(coalesce(p->>'notes', ''), 2000), smp,
          (t->>'goods')::numeric, (t->>'delivery_fee')::numeric, (t->>'vat')::numeric, (t->>'total')::numeric,
          (priced->>'estimate')::boolean, coalesce((p->>'pay_now')::boolean, false) and all_plain, wa)
  returning id, ref into qid, qref;

  if smp is not null then
    insert into public.samples(quote_id, user_id, k, colour, size, deposit)
    select qid, uid, x->>'k', x->>'colour', nullif(x->>'size', ''), pr2.tiers[1]
      from jsonb_array_elements(smp->'items') x join public.products pr2 on pr2.key = x->>'k';
    insert into public.payments(quote_id, kind, amount) values (qid, 'sample_deposit', dep) returning id into pay_id;
  end if;
  if coalesce((p->>'pay_now')::boolean, false) and all_plain and smp is null then
    insert into public.payments(quote_id, kind, amount) values (qid, 'full', (t->>'total')::numeric) returning id into pay_id;
  end if;

  if uid is not null then
    update public.profiles set
      name = case when coalesce(name, '') = '' then left(btrim(c->>'name'), 120) else name end,
      company = case when coalesce(company, '') = '' then left(coalesce(c->>'company', ''), 160) else company end,
      phone = case when coalesce(phone, '') = '' then left(coalesce(c->>'phone', ''), 40) else phone end,
      whatsapp_opt_in = whatsapp_opt_in or wa
    where id = uid;
  end if;

  perform public.notify_team('quote', qref,
    format('New quote %s from %s%s: %s, %s', qref, btrim(c->>'name'),
           case when coalesce(c->>'company', '') <> '' then ' (' || (c->>'company') || ')' else '' end,
           (select string_agg((x->>'qty') || ' × ' || (x->>'name'), ', ') from jsonb_array_elements(priced->'lines') x),
           'AED ' || to_char((t->>'total')::numeric, 'FM999,999,990')),
    'team_new_quote', jsonb_build_object('quote_id', qid));
  perform public.notify_client(uid, jsonb_build_object('name', c->>'name', 'email', em, 'phone', c->>'phone'), wa,
    'We got your quote request ' || qref,
    case when smp is not null then 'Next: pay the sample deposit and we''ll send your samples.'
         when pay_id is not null then 'Next: pay online and we''ll start packing.'
         else 'We''ll send your mockup and final price soon. Custom designs: first version in 3 working days.' end,
    '/v2/portal#/quotes/' || qref, 'client_quote_received', jsonb_build_object('ref', qref, 'total', t->>'total'));

  return jsonb_build_object('id', qid, 'ref', qref, 'total', (t->>'total')::numeric, 'payment_id', pay_id,
                            'sample_deposit', case when smp is null then null else dep end);
end $$;

create or replace function public.submit_lead(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare em text := lower(btrim(p->>'email')); k text := coalesce(p->>'kind', 'contact'); lid uuid;
begin
  if k not in ('contact','brief','assistant') then k := 'contact'; end if;
  if coalesce(btrim(p->>'name'), '') = '' then raise exception 'Add your name.' using errcode = 'P0001'; end if;
  if em is null or em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Enter an email we can reply to.' using errcode = 'P0001'; end if;
  if (select count(*) from public.leads where lower(email) = em and created_at > now() - interval '1 hour') >= 6 then
    raise exception 'We already have your message. We''ll reply soon.' using errcode = 'P0001';
  end if;
  insert into public.leads(kind, name, email, phone, company, message, data, user_id)
  values (k, left(btrim(p->>'name'), 120), em, left(coalesce(p->>'phone', ''), 40), left(coalesce(p->>'company', ''), 160),
          left(coalesce(p->>'message', ''), 4000), coalesce(p->'data', '{}'), auth.uid())
  returning id into lid;
  perform public.notify_team('lead', null,
    format('New %s from %s%s: %s', case k when 'brief' then 'design brief' else 'enquiry' end, btrim(p->>'name'),
           case when coalesce(p->>'company', '') <> '' then ' (' || (p->>'company') || ')' else '' end, left(coalesce(p->>'message', ''), 140)),
    'team_new_lead', jsonb_build_object('lead_id', lid, 'email', em));
  perform public.enqueue('email', em, 'client_lead_received', jsonb_build_object('name', p->>'name', 'kind', k));
  return jsonb_build_object('id', lid);
end $$;

-- ---------- payments (shared by Stripe webhook and team "mark as paid") ----------
create or replace function public.apply_payment(p_payment uuid, p_method text, p_session text default null, p_intent text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare pay public.payments; q public.quotes; o public.orders; oid uuid;
begin
  if not (public.is_team() or coalesce(auth.role(), '') = 'service_role') then raise exception 'Not allowed.' using errcode = '42501'; end if;
  select * into pay from public.payments where id = p_payment for update;
  if not found then raise exception 'Payment not found.' using errcode = 'P0001'; end if;
  if pay.status = 'paid' then return jsonb_build_object('already', true); end if;
  update public.payments set status = 'paid', paid_at = now(), method = p_method,
         stripe_session = coalesce(p_session, stripe_session), stripe_payment_intent = coalesce(p_intent, stripe_payment_intent)
   where id = p_payment;
  select * into q from public.quotes where id = pay.quote_id;
  if pay.kind = 'sample_deposit' then
    update public.samples set status = 'paid' where quote_id = pay.quote_id and status = 'requested';
    perform public.notify_team('payment', q.ref, format('Sample deposit AED %s paid for %s. Pick and send the samples.', pay.amount, q.ref), 'team_payment', '{}');
  elsif pay.kind = 'full' then
    insert into public.orders(quote_id, user_id, contact, title, lines, total, paid, stage, delivery, due_date)
    values (q.id, q.user_id, q.contact, (select string_agg((x->>'qty') || ' × ' || (x->>'name'), ', ') from jsonb_array_elements(q.lines) x),
            q.lines, q.total, pay.amount, 'approved', q.delivery, current_date + 14)
    returning id into oid;
    update public.payments set order_id = oid where id = p_payment;
    update public.quotes set status = 'paid', accepted_at = coalesce(accepted_at, now()) where id = q.id;
    perform public.notify_team('payment', q.ref, format('%s paid AED %s online for plain apparel. Pick and pack.', q.contact->>'name', pay.amount), 'team_payment', '{}');
    perform public.notify_client(q.user_id, q.contact, q.whatsapp_opt_in, 'Payment received', 'Thanks, we''re packing your order now.', '/v2/portal#/orders', 'client_payment', jsonb_build_object('amount', pay.amount));
  elsif pay.kind in ('deposit','balance') then
    update public.orders set paid = paid + pay.amount where id = pay.order_id returning * into o;
    perform public.notify_team('payment', o.ref, format('%s payment of AED %s received for %s.', initcap(pay.kind), pay.amount, o.ref), 'team_payment', '{}');
    perform public.notify_client(o.user_id, o.contact, coalesce(q.whatsapp_opt_in, false), 'Payment received', format('AED %s received for %s. Thank you.', pay.amount, o.ref), '/v2/portal#/invoices', 'client_payment', jsonb_build_object('amount', pay.amount));
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- ---------- client actions ----------
create or replace function public.decide_proof(p_proof uuid, p_decision text, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare pf public.proofs; o public.orders; r jsonb; dep numeric; q public.quotes;
begin
  select * into pf from public.proofs where id = p_proof for update;
  if not found then raise exception 'Mockup not found.' using errcode = 'P0001'; end if;
  select * into o from public.orders where id = pf.order_id;
  if o.user_id is distinct from auth.uid() then raise exception 'Not allowed.' using errcode = '42501'; end if;
  if pf.status <> 'waiting' then raise exception 'This version has already been decided.' using errcode = 'P0001'; end if;
  if p_decision not in ('approved','changes') then raise exception 'Choose approve or ask for changes.' using errcode = 'P0001'; end if;
  update public.proofs set status = p_decision, decided_at = now(), decided_by = auth.uid(), decision_note = left(p_note, 2000) where id = p_proof;
  if p_decision = 'approved' then
    select value into r from public.settings where key = 'rules';
    update public.orders set stage = 'approved', due_date = coalesce(due_date, current_date + 14) where id = o.id and stage = 'design';
    update public.quotes set status = 'accepted', accepted_at = coalesce(accepted_at, now()) where id = o.quote_id and status in ('sent','requested');
    dep := public.r2(o.total * (r->>'deposit_pct')::numeric) - o.paid;
    if dep > 0 and not exists(select 1 from public.payments where order_id = o.id and kind = 'deposit' and status in ('pending','paid')) then
      insert into public.payments(order_id, quote_id, kind, amount) values (o.id, o.quote_id, 'deposit', dep);
    end if;
    perform public.notify_team('approval', o.ref, format('%s approved mockup v%s for %s. 70%% payment requested.', o.contact->>'name', pf.version, o.ref), 'team_proof_decided', '{}');
    select * into q from public.quotes where id = o.quote_id;
    perform public.notify_client(o.user_id, o.contact, coalesce(q.whatsapp_opt_in, false), 'Design approved',
      format('Next: pay 70%% (AED %s) and we start printing. Delivery in 7 to 10 working days.', to_char(greatest(dep, 0), 'FM999,999,990.00')),
      '/v2/portal#/invoices', 'client_deposit_due', jsonb_build_object('ref', o.ref, 'amount', dep));
  else
    perform public.notify_team('approval', o.ref, format('%s asked for changes on %s v%s: %s', o.contact->>'name', o.ref, pf.version, coalesce(left(p_note, 200), 'see comments')), 'team_proof_decided', '{}');
  end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.decide_sample(p_sample uuid, p_decision text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.samples; q public.quotes;
begin
  select * into s from public.samples where id = p_sample for update;
  if not found or s.user_id is distinct from auth.uid() then raise exception 'Not allowed.' using errcode = '42501'; end if;
  if p_decision not in ('approved','rejected') then raise exception 'Choose approve or reject.' using errcode = 'P0001'; end if;
  if s.status not in ('sent','delivered','paid') then raise exception 'You can decide once the sample has arrived.' using errcode = 'P0001'; end if;
  update public.samples set status = p_decision where id = p_sample;
  select * into q from public.quotes where id = s.quote_id;
  perform public.notify_team('sample', q.ref, format('%s %s the %s sample (%s).', q.contact->>'name', p_decision, s.k, s.colour), 'team_sample_decided', '{}');
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.respond_quote(p_quote uuid, p_decision text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q public.quotes;
begin
  select * into q from public.quotes where id = p_quote for update;
  if not found or q.user_id is distinct from auth.uid() then raise exception 'Not allowed.' using errcode = '42501'; end if;
  if q.status <> 'sent' then raise exception 'This quote can''t be changed now.' using errcode = 'P0001'; end if;
  if p_decision not in ('accepted','declined') then raise exception 'Choose accept or decline.' using errcode = 'P0001'; end if;
  update public.quotes set status = p_decision, accepted_at = case when p_decision = 'accepted' then now() end where id = p_quote;
  perform public.notify_team('quote', q.ref, format('%s %s quote %s.', q.contact->>'name', p_decision, q.ref), 'team_quote_response', '{}');
  return jsonb_build_object('ok', true);
end $$;

-- ---------- team actions ----------
create or replace function public.team_create_quote(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c jsonb := p->'contact'; em text := lower(btrim(p->'contact'->>'email')); priced jsonb; t jsonb; d numeric;
        qid uuid; qref text; uid uuid;
begin
  if not public.is_team() then raise exception 'Team only.' using errcode = '42501'; end if;
  if coalesce(btrim(c->>'company'), '') = '' and coalesce(btrim(c->>'name'), '') = '' then raise exception 'Add the company or contact name.' using errcode = 'P0001'; end if;
  priced := public.price_lines(p->'lines');
  d := least(greatest(coalesce((p->>'discount_pct')::numeric, 0), 0), 50);
  t := public.totals((priced->>'goods')::numeric, d);
  select id into uid from public.profiles where email = em;
  insert into public.quotes(user_id, contact, source, status, lines, delivery, needed_by, notes, samples, goods, discount_pct,
                            delivery_fee, vat, total, estimate, whatsapp_opt_in, created_by)
  values (uid, jsonb_build_object('name', btrim(coalesce(c->>'name', '')), 'email', em, 'phone', coalesce(c->>'phone', ''), 'company', btrim(coalesce(c->>'company', ''))),
          coalesce(nullif(p->>'source', ''), 'phone'), 'draft', priced->'lines', p->'delivery', nullif(p->>'needed_by', '')::date,
          left(coalesce(p->>'notes', ''), 2000),
          case when coalesce((p->>'samples')::boolean, false) then jsonb_build_object('items', '[]'::jsonb, 'offered', true) end,
          (t->>'goods')::numeric, d, (t->>'delivery_fee')::numeric, (t->>'vat')::numeric, (t->>'total')::numeric,
          (priced->>'estimate')::boolean, coalesce((p->>'whatsapp_opt_in')::boolean, false), auth.uid())
  returning id, ref into qid, qref;
  insert into public.activity(kind, ref, body, actor) values ('quote', qref, format('Quote %s drafted for %s.', qref, coalesce(nullif(c->>'company', ''), c->>'name')), auth.uid());
  return jsonb_build_object('id', qid, 'ref', qref, 'total', t->>'total');
end $$;

-- Approve and send: final price goes to the client, and an order opens for the mockups.
create or replace function public.team_send_quote(p_quote uuid, p_discount numeric default null, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q public.quotes; t jsonb; oid uuid; oref text;
begin
  if not public.is_team() then raise exception 'Team only.' using errcode = '42501'; end if;
  select * into q from public.quotes where id = p_quote for update;
  if not found then raise exception 'Quote not found.' using errcode = 'P0001'; end if;
  if q.status not in ('draft','requested','sent') then raise exception 'This quote is already %.', q.status using errcode = 'P0001'; end if;
  t := public.totals(q.goods, coalesce(p_discount, q.discount_pct));
  update public.quotes set status = 'sent', sent_at = now(), discount_pct = coalesce(p_discount, discount_pct),
         delivery_fee = (t->>'delivery_fee')::numeric, vat = (t->>'vat')::numeric, total = (t->>'total')::numeric,
         notes = case when p_note is not null then left(p_note, 2000) else notes end
   where id = p_quote;
  select id, ref into oid, oref from public.orders where quote_id = p_quote;
  if oid is null then
    insert into public.orders(quote_id, user_id, contact, title, lines, total, delivery, stage)
    values (q.id, q.user_id, q.contact, (select string_agg((x->>'qty') || ' × ' || (x->>'name'), ', ') from jsonb_array_elements(q.lines) x),
            q.lines, (t->>'total')::numeric, q.delivery, 'design')
    returning id, ref into oid, oref;
  else
    update public.orders set total = (t->>'total')::numeric where id = oid;
  end if;
  insert into public.activity(kind, ref, body, actor) values ('quote', q.ref, format('Quote %s sent to %s (AED %s). Order %s opened.', q.ref, q.contact->>'name', t->>'total', oref), auth.uid());
  perform public.notify_client(q.user_id, q.contact, q.whatsapp_opt_in, 'Your quote ' || q.ref || ' is ready',
    format('Total AED %s incl. VAT. Your mockup follows in your portal.', to_char((t->>'total')::numeric, 'FM999,999,990.00')),
    '/v2/portal#/quotes/' || q.ref, 'client_quote_sent', jsonb_build_object('ref', q.ref, 'total', t->>'total'));
  return jsonb_build_object('order_id', oid, 'order_ref', oref);
end $$;

create or replace function public.team_add_proof(p_order uuid, p_path text, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.orders; v int; pid uuid; q public.quotes;
begin
  if not public.is_team() then raise exception 'Team only.' using errcode = '42501'; end if;
  select * into o from public.orders where id = p_order;
  if not found then raise exception 'Order not found.' using errcode = 'P0001'; end if;
  select coalesce(max(version), 0) + 1 into v from public.proofs where order_id = p_order;
  update public.proofs set status = 'replaced' where order_id = p_order and status = 'waiting';
  insert into public.proofs(order_id, version, image_path, note, created_by) values (p_order, v, p_path, left(p_note, 2000), auth.uid()) returning id into pid;
  insert into public.activity(kind, ref, body, actor) values ('proof', o.ref, format('Mockup v%s sent to %s for %s.', v, o.contact->>'name', o.ref), auth.uid());
  select * into q from public.quotes where id = o.quote_id;
  perform public.notify_client(o.user_id, o.contact, coalesce(q.whatsapp_opt_in, false), format('Mockup v%s is ready for %s', v, o.ref),
    'Zoom in, leave comments on the design, then approve or ask for changes.', '/v2/portal#/approvals/' || pid,
    'client_proof_ready', jsonb_build_object('ref', o.ref, 'version', v));
  return jsonb_build_object('proof_id', pid, 'version', v);
end $$;

create or replace function public.team_set_stage(p_order uuid, p_stage text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.orders; q public.quotes; bal numeric; msg text;
begin
  if not public.is_team() then raise exception 'Team only.' using errcode = '42501'; end if;
  if p_stage not in ('design','approved','printing','qc','ready','delivered','cancelled') then raise exception 'Unknown stage.' using errcode = 'P0001'; end if;
  update public.orders set stage = p_stage,
         printer_started = case when p_stage = 'printing' then coalesce(printer_started, current_date) else printer_started end,
         due_date = case when p_stage = 'printing' then coalesce(due_date, current_date + 10) else due_date end
   where id = p_order returning * into o;
  if not found then raise exception 'Order not found.' using errcode = 'P0001'; end if;
  select * into q from public.quotes where id = o.quote_id;
  if p_stage in ('ready','delivered') then
    bal := o.total - o.paid - coalesce((select sum(amount) from public.payments where order_id = o.id and status = 'pending'), 0);
    if bal > 0.5 then insert into public.payments(order_id, quote_id, kind, amount) values (o.id, o.quote_id, 'balance', public.r2(bal)); end if;
  end if;
  msg := case p_stage
    when 'printing' then 'Your order is at the printer. Delivery in 7 to 10 working days.'
    when 'qc' then 'Printing is done. We''re checking and packing every piece.'
    when 'ready' then 'Your order is packed and ready. The last 30% is paid on delivery.'
    when 'delivered' then 'Delivered. Thanks for ordering with Soho Merch.'
    else null end;
  insert into public.activity(kind, ref, body, actor) values ('stage', o.ref, format('%s moved to %s.', o.ref, p_stage), auth.uid());
  if msg is not null then
    perform public.notify_client(o.user_id, o.contact, coalesce(q.whatsapp_opt_in, false), o.ref || ': ' || initcap(p_stage), msg,
      '/v2/portal#/orders/' || o.ref, 'client_stage', jsonb_build_object('ref', o.ref, 'stage', p_stage));
  end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.team_sample_status(p_sample uuid, p_status text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.samples; q public.quotes;
begin
  if not public.is_team() then raise exception 'Team only.' using errcode = '42501'; end if;
  if p_status not in ('requested','paid','sent','delivered','approved','rejected','returned','refunded') then raise exception 'Unknown status.' using errcode = 'P0001'; end if;
  update public.samples set status = p_status,
    sent_at = case when p_status = 'sent' then now() else sent_at end,
    delivered_at = case when p_status = 'delivered' then now() else delivered_at end,
    returned_at = case when p_status = 'returned' then now() else returned_at end,
    refunded_at = case when p_status = 'refunded' then now() else refunded_at end
  where id = p_sample returning * into s;
  select * into q from public.quotes where id = s.quote_id;
  insert into public.activity(kind, ref, body, actor) values ('sample', q.ref, format('Sample %s (%s) marked %s.', s.k, s.colour, p_status), auth.uid());
  if p_status in ('sent','delivered','refunded') then
    perform public.notify_client(s.user_id, q.contact, q.whatsapp_opt_in, 'Sample ' || p_status,
      case p_status when 'sent' then 'Your sample is on its way.' when 'delivered' then 'Your sample has arrived. Approve or reject it in your portal.'
           else 'Your sample deposit has been refunded.' end,
      '/v2/portal#/samples', 'client_sample', jsonb_build_object('ref', q.ref, 'status', p_status));
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- messages: tell the other side
create or replace function public.on_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare pf public.profiles;
begin
  select * into pf from public.profiles where id = new.client_id;
  if new.from_team then
    perform public.notify_client(new.client_id, jsonb_build_object('name', pf.name, 'email', pf.email, 'phone', pf.phone), pf.whatsapp_opt_in,
      'New message from Soho Merch', left(new.body, 200), '/v2/portal#/messages', 'client_message', '{}');
  elsif new.channel = 'portal' then
    perform public.notify_team('message', null, format('Message from %s: %s', coalesce(nullif(pf.name, ''), pf.email), left(new.body, 200)), 'team_message', '{}');
  else
    insert into public.activity(kind, ref, body) values ('message', null, format('WhatsApp from %s: %s', coalesce(nullif(pf.name, ''), pf.phone), left(new.body, 200)));
  end if;
  return new;
end $$;
create trigger on_message after insert on public.messages for each row execute function public.on_message();

create or replace function public.on_proof_comment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select o2.* into o from public.proofs p join public.orders o2 on o2.id = p.order_id where p.id = new.proof_id;
  if not new.from_team then
    insert into public.activity(kind, ref, body, actor) values ('comment', o.ref, format('%s commented on %s: %s', o.contact->>'name', o.ref, left(new.body, 160)), new.author);
  elsif o.user_id is not null then
    insert into public.notifications(user_id, title, body, link) values (o.user_id, 'Reply on your mockup', left(new.body, 200), '/v2/portal#/approvals/' || new.proof_id);
  end if;
  return new;
end $$;
create trigger on_proof_comment after insert on public.proof_comments for each row execute function public.on_proof_comment();

-- printer reminders on day 3 and day 5 (run daily)
create or replace function public.daily_reminders() returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders; n text; d int;
begin
  for o in select * from public.orders where stage = 'printing' and printer_started is not null loop
    d := current_date - o.printer_started;
    if d in (3, 5) then
      for n in select jsonb_array_elements_text(value) from public.settings where key = 'printer_whatsapp' loop
        perform public.enqueue('whatsapp', n, 'printer_reminder', jsonb_build_object('ref', o.ref, 'day', d, 'due', o.due_date, 'title', o.title));
      end loop;
      insert into public.activity(kind, ref, body) values ('reminder', o.ref, format('Printer reminded about %s (day %s of printing).', o.ref, d));
    end if;
  end loop;
end $$;

-- who may call what
revoke execute on all functions in schema public from public, anon;
grant execute on function public.submit_quote(jsonb), public.submit_lead(jsonb) to anon, authenticated;
grant execute on function public.is_team(), public.owns_order(uuid), public.can_see_proof(uuid), public.totals(numeric, numeric),
  public.decide_proof(uuid, text, text), public.decide_sample(uuid, text), public.respond_quote(uuid, text),
  public.apply_payment(uuid, text, text, text), public.team_create_quote(jsonb), public.team_send_quote(uuid, numeric, text),
  public.team_add_proof(uuid, text, text), public.team_set_stage(uuid, text), public.team_sample_status(uuid, text)
  to authenticated;
grant execute on function public.apply_payment(uuid, text, text, text) to service_role;
grant execute on function public.is_team() to anon;
