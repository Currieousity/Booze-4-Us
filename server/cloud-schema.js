// Produces a reviewable hosted migration with a hash, never the actual store key.
export function cloudSchemaSQL(keyHash) {
  if (!/^[a-f0-9]{64}$/.test(keyHash)) throw new Error('A SHA-256 hash is required.');
  const guard = `(select encode(sha256(convert_to(coalesce(nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-khaotic-store-key', ''), 'UTF8')), 'hex')) = '${keyHash}'`;
  return `
create table public.khaotic_rooms (
  code text primary key check (code ~ '^[A-Z2-9]{6}$'),
  revision bigint not null check (revision >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and payload ->> 'code' = code and (payload ->> 'revision')::bigint = revision),
  expires_at timestamptz not null
);
create index khaotic_rooms_expiry_idx on public.khaotic_rooms (expires_at);
create table public.khaotic_limits (
  key text not null check (key ~ '^[a-z]+:[a-f0-9]{64}$'),
  bucket bigint not null,
  hits integer not null check (hits > 0),
  expires_at timestamptz not null default (now() + interval '5 minutes'),
  primary key (key, bucket)
);
create index khaotic_limits_expiry_idx on public.khaotic_limits (expires_at);
alter table public.khaotic_rooms enable row level security;
alter table public.khaotic_limits enable row level security;
revoke all on public.khaotic_rooms, public.khaotic_limits from public, anon, authenticated;
grant select, insert, update, delete on public.khaotic_rooms, public.khaotic_limits to anon;
create policy khaotic_backend_rooms on public.khaotic_rooms for all to anon using (${guard}) with check (${guard});
create policy khaotic_backend_limits on public.khaotic_limits for all to anon using (${guard}) with check (${guard});
create function public.khaotic_hit_limit(p_key text, p_bucket bigint)
returns integer language sql volatile security invoker set search_path = '' as $$
  insert into public.khaotic_limits (key, bucket, hits) values (p_key, p_bucket, 1)
  on conflict (key, bucket) do update set hits = public.khaotic_limits.hits + 1
  returning hits;
$$;
revoke all on function public.khaotic_hit_limit(text, bigint) from public, authenticated;
grant execute on function public.khaotic_hit_limit(text, bigint) to anon;
comment on table public.khaotic_rooms is 'Private KHAOTIC room documents. Access requires a server-only application key checked by RLS; the publishable API key alone grants no rows.';
comment on table public.khaotic_limits is 'Short-lived application rate buckets. Client addresses are hashed with the server key, never stored directly.';
notify pgrst, 'reload schema';
`;
}
