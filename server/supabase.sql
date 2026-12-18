-- Collecte SignaVoix : base Supabase (PostgreSQL). À coller dans « SQL Editor » d'un projet Supabase.
-- Principe : n'importe qui peut AJOUTER des exemples (clé publique « anon »), personne ne peut les LIRE
-- avec cette clé ; seule la personne qui a envoyé (elle garde un secret sur son téléphone) peut les retirer.
-- La lecture pour l'entraînement se fait avec la clé « service_role », qui ne doit jamais être publiée.

create extension if not exists pgcrypto;

create table if not exists public.signes (
  id           bigint generated always as identity primary key,
  recu_le      timestamptz not null default now(),
  contrib      text not null check (contrib ~ '^[0-9a-f]{32}$'),          -- identifiant au hasard
  secret_hash  text not null check (secret_hash ~ '^[0-9a-f]{64}$'),      -- sha256 du secret
  consentement int  not null check (consentement >= 1),                   -- version du texte accepté
  mot          text not null check (char_length(mot) between 1 and 80),
  raw          text not null check (raw like 'r1:%' and char_length(raw) < 120000),
  auto         boolean not null default false,
  gaucher      boolean not null default false,
  app          text check (char_length(app) < 40),
  jour         date
);
create index if not exists signes_contrib on public.signes (contrib);

alter table public.signes enable row level security;
-- ajout seulement (pas de lecture, modification ni suppression directe avec la clé publique)
drop policy if exists ajout_public on public.signes;
create policy ajout_public on public.signes for insert to anon with check (true);
revoke select, update, delete on public.signes from anon;

-- Limite simple contre les abus : 400 exemples par identifiant et par jour
create or replace function public.limite_envois() returns trigger language plpgsql as $$
begin
  if (select count(*) from public.signes where contrib = new.contrib and recu_le > now() - interval '1 day') >= 400 then
    raise exception 'trop d''envois aujourd''hui';
  end if;
  return new;
end $$;
drop trigger if exists limite_envois on public.signes;
create trigger limite_envois before insert on public.signes for each row execute function public.limite_envois();

-- Droit de retrait : efface tout ce qu'un identifiant a envoyé, si le secret correspond
create or replace function public.retirer_mes_signes(p_contrib text, p_secret text) returns integer
language plpgsql security definer set search_path = public, extensions as $$
declare n integer;
begin
  delete from public.signes where contrib = p_contrib and secret_hash = encode(digest(p_secret, 'sha256'), 'hex');
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.retirer_mes_signes(text, text) from public;
grant execute on function public.retirer_mes_signes(text, text) to anon;
