begin;
set local search_path = public, extensions;
select plan(2);
select is((select string_agg(n, ', ') from (values
  ('Demo Conseil SARL'),
  ('Société Démo Atlas'),
  ('Client Test Maroc'),
  ('P12 Logistique'),
  ('Lot 4 Construction'),
  ('Test & Mesure SARL'),
  ('Textile Synthétique SARL'),
  ('E2E Logistics'),
  ('Atlas Testing Lab'),
  ('Cabinet Benali'),
  ('Matricia Baseline Development'),
  ('Laboratoire de Validation Rabat'),
  ('Film Demo Studio'),
  ('GM Motors Maroc')
) v(n) where public.admin_lab_organization_name_v1(n)), null, 'aucune raison sociale plausible n''est masquée');
select is((select string_agg(n, ', ') from (values
  ('P05 E2E A a2290000-0000-4000-8000-000000000003'),
  ('Lot2 Provider FB52D68073C2'),
  ('P05 rôles P24-P26 694d4e9dc9e740eaaaafe02665aaf082'),
  ('P23 Provider cible'),
  ('Service de recette locale'),
  ('P05'),
  ('P05 A'),
  ('Client test A'),
  ('TEST local franchise CRM'),
  ('GM25 local 0508366b-86b8-4a47-8120-d5980d029a75'),
  ('Franchisé · Démo Matricia'),
  ('Candidat Démo Matricia'),
  ('Demo provider A film COM'),
  ('Demo client COM film'),
  ('Comparatif Démo IT'),
  ('Prestataire - Bibliothèque concurrence')
) v(n) where not public.admin_lab_organization_name_v1(n)), null, 'les jeux de recette et de démonstration restent écartés');
select * from finish();
rollback;
