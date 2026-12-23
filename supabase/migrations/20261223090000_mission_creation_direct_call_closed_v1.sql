begin;
-- create_mission inserts the milestones, deliverables and acceptance criteria it
-- receives, without comparing them to the signed contract. A client could call it
-- directly and create deliverables nobody signed, or drop the proof requirement.
-- create_client_prepared_mission_v1 derives them from the signed contract and stays
-- the only entry point: it is SECURITY DEFINER and still calls create_mission.
revoke all on function public.create_mission(uuid,uuid,jsonb,jsonb,jsonb,text,uuid) from public,anon,authenticated,service_role;
commit;
