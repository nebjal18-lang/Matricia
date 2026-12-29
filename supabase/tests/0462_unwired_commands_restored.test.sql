begin;
set local search_path=public,extensions,pg_temp;
select no_plan();
grant usage on schema extensions to authenticated;

-- Ces commandes échouaient à chaque appel sur leur chemin normal. Chacune est exécutée ici
-- jusqu'au bout, avec des données synthétiques annulées par le rollback.
create function pg_temp.u(n integer) returns uuid language sql immutable as $$ select ('04620000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.h(c text) returns text language sql immutable as $$ select repeat(c,64) $$;
create function pg_temp.act(n integer) returns void language sql as $$
 select set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.u(n),'role','authenticated','aal','aal2')::text,true)
$$;
create temp table t462(k text primary key,v jsonb);
grant all on t462 to authenticated;

insert into auth.users(id,email) values
 (pg_temp.u(1),'admin462@example.invalid'),(pg_temp.u(2),'client462@example.invalid'),(pg_temp.u(3),'provider462@example.invalid');
insert into public.platform_user_roles(user_id,role_code) values
 (pg_temp.u(1),'SUPER_ADMIN'),(pg_temp.u(1),'FINANCE_MANAGER');

set local session_replication_role=replica;
insert into public.organizations(id,legal_name,display_name,country_code,status,created_by) values
 (pg_temp.u(10),'TEST462 Platform','TEST462 Platform','MA','ACTIVE',pg_temp.u(1)),
 (pg_temp.u(11),'TEST462 Client SARL','TEST462 Client','MA','ACTIVE',pg_temp.u(2)),
 (pg_temp.u(13),'TEST462 Provider','TEST462 Provider','MA','ACTIVE',pg_temp.u(3));
insert into public.organization_memberships(id,organization_id,user_id,status) values
 (pg_temp.u(20),pg_temp.u(11),pg_temp.u(2),'ACTIVE');
insert into public.organization_member_roles(membership_id,role_code,granted_by) values
 (pg_temp.u(20),'CLIENT_OWNER',pg_temp.u(2));

-- Achat émis : 2 unités à 500 MAD.
insert into public.vendors(id,organization_id,legal_name,category,created_by) values
 (pg_temp.u(30),pg_temp.u(10),'TEST462 Fournisseur','SERVICES',pg_temp.u(1));
insert into public.purchase_requests(id,organization_id,request_number,need_description,currency,total_minor,approval_threshold_minor,requested_by)
 values (pg_temp.u(31),pg_temp.u(10),'T462-PR-1','Achat de test','MAD',100000,100000,pg_temp.u(1));
insert into public.purchase_orders(id,organization_id,purchase_request_id,vendor_id,order_number,currency,total_minor,status,issued_by)
 values (pg_temp.u(32),pg_temp.u(10),pg_temp.u(31),pg_temp.u(30),'T462-PO-1','MAD',100000,'ISSUED',pg_temp.u(1));
insert into public.purchase_order_lines(id,organization_id,purchase_order_id,line_no,description,quantity_milli,unit_price_minor,line_total_minor)
 values (pg_temp.u(33),pg_temp.u(10),pg_temp.u(32),1,'Prestation de test',2000,50000,100000);
insert into public.tax_rule_versions(id,jurisdiction_code,category_code,version,rate_basis_points,effective_from,status,professional_validation_status,rule_type,priority,conditions,legal_reference,rounding_strategy,content_hash,change_reason,approved_by,approved_at,validation_reference)
 values (pg_temp.u(34),'MA','TEST462',1,2000,'2026-01-01','ACTIVE','VALIDATED','VAT',1,'{}','Référence légale de test 462','HALF_AWAY_FROM_ZERO_TO_MINOR_UNIT',pg_temp.h('2'),'Règle de test annulée',pg_temp.u(1),clock_timestamp(),'T462');

-- Contrat entre le client et le prestataire.
insert into public.contracts(id,client_organization_id,provider_organization_id,created_by)
 values (pg_temp.u(40),pg_temp.u(11),pg_temp.u(13),pg_temp.u(1));
insert into public.contract_versions(id,contract_id,version,selected_quote_version_id,request_snapshot,quote_snapshot,clauses,price_minor,currency,commission_rule_snapshot,content_hash,change_reason,created_by)
 values (pg_temp.u(41),pg_temp.u(40),1,pg_temp.u(42),jsonb_build_object('service_version_id',pg_temp.u(43)),'{}','{}',100000,'MAD','{}',pg_temp.h('3'),'Version de test',pg_temp.u(1));
set local session_replication_role=origin;

set local role authenticated;
select pg_temp.act(1);

select lives_ok($$insert into t462 values('receipt1',public.confirm_goods_service_receipt(pg_temp.u(32),'T462-REC-1','SERVICE',current_date,pg_temp.h('4'),jsonb_build_array(jsonb_build_object('purchase_order_line_id',pg_temp.u(33),'quantity_milli',1000)),'t462-receipt-1'))$$,
 'a partial reception is confirmed');
select lives_ok($$insert into t462 values('invoice1',public.register_supplier_invoice_payable(pg_temp.u(32),'T462-INV-1',current_date,current_date+30,'MAD',null,pg_temp.h('5'),jsonb_build_array(jsonb_build_object('purchase_order_line_id',pg_temp.u(33),'quantity_milli',500,'subtotal_minor',25000,'tax_minor',5000,'description','Prestation de test')),'t462-invoice-1'))$$,
 'an invoice without tax rule is registered for the accountant');
select lives_ok($$insert into t462 values('invoice2',public.register_supplier_invoice_payable(pg_temp.u(32),'T462-INV-2',current_date,current_date+30,'MAD',pg_temp.u(34),pg_temp.h('6'),jsonb_build_array(jsonb_build_object('purchase_order_line_id',pg_temp.u(33),'quantity_milli',500,'subtotal_minor',25000,'tax_minor',5000,'description','Prestation de test')),'t462-invoice-2'))$$,
 'an invoice with an active tax rule becomes payable');
select lives_ok($$insert into t462 values('receipt2',public.confirm_goods_service_receipt(pg_temp.u(32),'T462-REC-2','SERVICE',current_date,pg_temp.h('7'),jsonb_build_array(jsonb_build_object('purchase_order_line_id',pg_temp.u(33),'quantity_milli',1000)),'t462-receipt-2'))$$,
 'the remaining quantity is received');
select lives_ok($$insert into t462 values('rule',public.create_platform_core_pot_rule(pg_temp.u(10),5000,5000,'{"revenue_categories":["ENTRY_FEE"],"deduction_categories":["MARKETING"],"vat_treatment":"EXCLUDED_FROM_REVENUE_AND_PROFIT","rounding_policy":"ASMA_MATRICIA_REMAINDER"}',date '2099-01-01',null,'Nouvelle version de test','t462-pot-rule'))$$,
 'a new pot rule version is created');
select lives_ok($$insert into t462 values('authority',public.record_contract_authority_v41(pg_temp.u(41),pg_temp.u(11),pg_temp.u(2),'LEGAL_REPRESENTATIVE','Registre de commerce de test',pg_temp.h('8'),clock_timestamp(),clock_timestamp(),null,'t462-authority'))$$,
 'the signing authority is recorded');
reset role;

select is((select v->>'order_status' from t462 where k='receipt1'),'PARTIALLY_RECEIVED','the order is partially received');
select is((select v->>'order_status' from t462 where k='receipt2'),'RECEIVED','the order is fully received');
select is((select sum(quantity_milli) from public.goods_service_receipt_lines where purchase_order_line_id=pg_temp.u(33)),2000::numeric,'the received quantities are stored');
select is((select v->>'outcome' from t462 where k='invoice1'),'ACCOUNTANT_REVIEW_REQUIRED','no payable without a validated tax rule');
select is((select v->>'outcome' from t462 where k='invoice2'),'SUPPLIER_INVOICE_PAYABLE_REGISTERED','the validated invoice is payable');
select is((select amount_due_minor from public.accounts_payable where id=(select (v->>'accounts_payable_id')::uuid from t462 where k='invoice2')),30000::bigint,'the amount due includes the tax');
select is((select content_hash from public.platform_core_pot_rule_versions where id=(select (v->>'rule_version_id')::uuid from t462 where k='rule')),(select v->>'content_hash' from t462 where k='rule'),'the returned rule is the stored one');
select is((select count(*) from public.contract_authority_snapshots where contract_version_id=pg_temp.u(41) and signer_user_id=pg_temp.u(2)),1::bigint,'the authority is stored once');
select is((select count(*) from public.event_outbox where idempotency_key in('t462-receipt-1','t462-invoice-1','t462-invoice-2','t462-receipt-2','t462-pot-rule','t462-authority')),6::bigint,'each command emits its event');

set local role authenticated;
select pg_temp.act(2);
select throws_ok($$select public.create_platform_core_pot_rule(pg_temp.u(10),5000,5000,'{}',date '2099-02-01',null,'Tentative sans rôle','t462-denied-rule')$$,'42501','PLATFORM_CORE_POT_RULE_DENIED','a client cannot create a pot rule');
select throws_ok($$select public.confirm_goods_service_receipt(pg_temp.u(32),'T462-REC-3','SERVICE',current_date,pg_temp.h('9'),'[]','t462-denied-receipt')$$,'42501','PURCHASE_RECEIPT_DENIED','a client cannot confirm a reception');
reset role;

select * from finish();
rollback;
