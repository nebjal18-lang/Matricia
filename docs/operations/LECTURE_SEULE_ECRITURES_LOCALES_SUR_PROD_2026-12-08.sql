-- Contrôle LECTURE SEULE : écritures possibles faites en prod par le serveur de dev local
-- le 2026-12-08. Aucune requête ne modifie de données : la transaction est READ ONLY et se termine par ROLLBACK.
-- Fenêtre : depuis 2026-12-08 00:00 UTC. Ajustez la date si la session locale a commencé plus tôt.
-- À exécuter par l'opérateur dans le SQL editor de PROD, en lecture seule.

begin transaction read only;

-- 1. Journal d'audit : actions créées pendant la fenêtre, par type d'acteur.
select action, actor_type, resource_type, count(*) as nb, min(occurred_at) as premier, max(occurred_at) as dernier
from public.audit_events
where occurred_at >= timestamptz '2026-12-08 00:00:00+00'
group by action, actor_type, resource_type
order by dernier desc;

-- 2. Rôles plateforme créés, modifiés ou révoqués pendant la fenêtre (rôles démo inclus).
select user_id, role_code, granted_by, granted_at, revoked_at
from public.platform_user_roles
where granted_at >= timestamptz '2026-12-08 00:00:00+00'
   or revoked_at >= timestamptz '2026-12-08 00:00:00+00'
   or user_id in (select id from auth.users where last_sign_in_at >= timestamptz '2026-12-08 00:00:00+00');

-- 3. Connexions réussies pendant la fenêtre (comptes démo uniquement, à comparer à la liste attendue).
-- E-mail masqué (deux premiers caractères + domaine) : assez pour reconnaître un compte démo.
select id, left(email, 2) || '***@' || split_part(email, '@', 2) as email_masque, last_sign_in_at, banned_until
from auth.users
where last_sign_in_at >= timestamptz '2026-12-08 00:00:00+00'
order by last_sign_in_at desc;

-- 4. Prédiagnostics publics enregistrés pendant la fenêtre.
select count(*) as nb, min(created_at) as premier, max(created_at) as dernier
from public.public_diagnostic_intakes
where created_at >= timestamptz '2026-12-08 00:00:00+00';

-- 5. Événements sortants (Event Outbox) pendant la fenêtre.
select event_type, count(*) as nb, min(occurred_at) as premier, max(occurred_at) as dernier
from public.event_outbox
where occurred_at >= timestamptz '2026-12-08 00:00:00+00'
group by event_type
order by dernier desc;

rollback;
