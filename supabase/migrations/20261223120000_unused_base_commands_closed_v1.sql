-- Commandes de base que l'application n'appelle jamais : elle passe par une commande qui ajoute un contrôle
-- (document justificatif, consentement et refus de l'auto-parrainage, refus de l'auto-approbation et
-- confirmation de la traduction). Appelées directement par l'API, elles sautaient ce contrôle.
-- Les commandes enveloppantes sont SECURITY DEFINER et continuent de les utiliser.
revoke all on function public.capture_verified_baseline(uuid,text,uuid,text,bigint,text,date,date,text,text,jsonb,text,text,text,uuid)
  from public, anon, authenticated;
revoke all on function public.record_verified_savings(uuid,bigint,date,date,text,text,jsonb,text,text,text,uuid)
  from public, anon, authenticated;
revoke all on function public.calculate_recommendation_roi(uuid,uuid,bigint,bigint,date,date,text,text,jsonb,text,text,text,uuid)
  from public, anon, authenticated;
revoke all on function public.register_referral_conversion(text,uuid,jsonb,jsonb,text,text,uuid)
  from public, anon, authenticated;
revoke all on function public.record_referral_touchpoint(text,text,text,text,uuid)
  from public, anon, authenticated;
revoke all on function public.decide_catalog_change(uuid,boolean,text,integer,text,uuid)
  from public, anon, authenticated;
revoke all on function public.decide_catalog_change(uuid,text,text,integer,text,uuid)
  from public, anon, authenticated;
