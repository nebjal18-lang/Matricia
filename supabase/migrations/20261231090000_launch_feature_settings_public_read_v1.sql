-- La page publique des abonnements masque elle aussi les fonctions gelées : les visiteurs doivent pouvoir
-- lire le réglage (codes de fonction et ouvert/fermé uniquement, aucune donnée d'organisation).
grant execute on function public.get_launch_feature_settings_v1() to anon;
notify pgrst, 'reload schema';
