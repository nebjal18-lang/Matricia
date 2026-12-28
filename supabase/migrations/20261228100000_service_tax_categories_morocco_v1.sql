-- Catégories de TVA des services des trois bibliothèques du lancement (comptabilité,
-- communication, informatique) et proposition du taux, à valider par l'expert-comptable.
--
-- Code Général des Impôts, édition 2026 :
--   art. 87-1° : la TVA s'applique aux opérations commerciales, artisanales, industrielles ou
--                relevant d'une profession libérale accomplies au Maroc ;
--   art. 89-I-12° : professions d'ingénieur, conseil, expert en toute matière, comptable agréé ;
--   art. 99-A : taux normal de 20 % ; aucun de ces services ne figure dans la liste à 10 % (99-B).
--
-- Les règles sont créées en BROUILLON (validation en attente) : elles ne servent à aucun devis tant
-- qu'un administrateur fiscal ne les a pas validées avec la référence de l'expert-comptable.
-- Non couvert par une catégorie de service : l'exonération des prestataires personnes physiques
-- dont le chiffre d'affaires ne dépasse pas 500 000 DH (art. 91-II-3°), qui dépend du sous-traitant.

insert into public.tax_categories(code,name_fr,name_ar,description_fr,description_ar,category_kind,requires_source_rule,status) values
 ('ACCOUNTING_ADVISORY_SERVICE','Comptabilité, fiscalité et conseil','المحاسبة والضرائب والاستشارة',
  'Prestations comptables, fiscales et de conseil financier.','خدمات المحاسبة والضرائب والاستشارة المالية.','SERVICE',false,'ACTIVE'),
 ('COMMUNICATION_SERVICE','Communication, marketing et création','التواصل والتسويق والإبداع',
  'Prestations de communication, de marketing et de création, hors édition de journaux et de livres.','خدمات التواصل والتسويق والإبداع، دون نشر الصحف والكتب.','SERVICE',false,'ACTIVE'),
 ('IT_SERVICE','Informatique et numérique','المعلوميات والرقمنة',
  'Prestations informatiques, numériques et de cybersécurité.','خدمات المعلوميات والرقمنة والأمن السيبراني.','SERVICE',false,'ACTIVE');

insert into public.tax_rule_versions(jurisdiction_code,category_code,version,rate_basis_points,effective_from,effective_to,status,
  professional_validation_status,rule_type,priority,conditions,legal_reference,rounding_strategy,content_hash,change_reason)
select 'MA',x.code,1,2000,date '2026-01-01',null,'DRAFT','PENDING','VAT',100,
  jsonb_build_object('requires_accountant_validation',true),
  x.legal_reference,'HALF_AWAY_FROM_ZERO_TO_MINOR_UNIT',
  private.canonical_request_hash(jsonb_build_object('jurisdiction','MA','category',x.code,'version',1,'rate_bps',2000,'rule_type','VAT','legal_reference',x.legal_reference)),
  'Proposition du taux normal pour les services du lancement, en attente de validation de l’expert-comptable'
from (values
 ('ACCOUNTING_ADVISORY_SERVICE','CGI 2026, art. 87-1°, 89-I-12° (conseil, expert, comptable agréé) et 99-A : taux normal de 20 %.'),
 ('COMMUNICATION_SERVICE','CGI 2026, art. 87-1° et 99-A : taux normal de 20 % (prestations hors liste à 10 % de l’art. 99-B).'),
 ('IT_SERVICE','CGI 2026, art. 87-1°, 89-I-12° (ingénieur, conseil, expert) et 99-A : taux normal de 20 %.')
) x(code,legal_reference);
