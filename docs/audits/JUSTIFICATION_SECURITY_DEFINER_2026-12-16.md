# Justification des fonctions SECURITY DEFINER exposées

Document généré par `scripts/security-definer-caller-audit.mjs --markdown` sur la base locale de développement (lecture seule). Il classe chaque fonction exposée par la famille de contrôle d'appelant que le texte SQL montre, directement ou à travers les fonctions appelées (profondeur 4). C'est une aide à la revue : une famille repérée prouve qu'un contrôle existe, pas qu'il est suffisant.

## Pourquoi SECURITY DEFINER

Les tables métier sont fermées par RLS et n'accordent aucun droit d'écriture direct au rôle `authenticated`. Les mutations sensibles passent donc par des fonctions exposées qui s'exécutent avec les droits de leur propriétaire : elles font l'autorisation côté serveur (identité de la session, rôle, appartenance à l'organisation), écrivent dans une transaction, auditent et émettent l'événement sortant. Les fonctions de lecture du même type rendent des projections réduites (colonnes autorisées, périmètre de l'appelant) sans ouvrir la table. Les fonctions SECURITY INVOKER ne sont pas concernées ici : la RLS s'y applique à l'appelant.

## Synthèse

- Fonctions exposées (schéma public, EXECUTE pour authenticated ou anon) : **816**
  - famille principale PLATEFORME : 626
  - famille principale FRANCHISE : 26
  - famille principale ORGANISATION : 146
  - famille principale BIBLIOTHEQUE : 0
  - famille principale SESSION : 15
  - famille principale AUCUN : 3
- Écrivent directement (insert, update, delete, verrou) : 524
- Sans `search_path` fixé : **0**
- Exécutables par anon : 3
- Verrou ou écriture avant le premier contrôle d'appelant : **0**
- Sans contrôle d'appelant visible : **3**

## Exceptions à justifier une par une

| Fonction | anon | Sans contrôle visible | Ordre | search_path fixé |
|---|---|---|---|---|
| `prepare_current_auth_request_v1` | oui | non | non | oui |
| `complete_diagnostic_session` | non | oui | non | oui |
| `get_prediagnostic_rules_v1` | oui | oui | non | oui |
| `get_public_subscription_plans` | oui | oui | non | oui |

Justifications connues : `get_public_subscription_plans` et `get_prediagnostic_rules_v1` sont publiques par conception (catalogue des offres et règles de pré-diagnostic, aucune donnée de client) ; `prepare_current_auth_request_v1` est le crochet de pré-requête de l'API : il s'exécute pour toute requête, y compris anonyme, et refuse une session révoquée ou expirée ; `complete_diagnostic_session` est une pierre tombale qui refuse tout appel.

## Liste par famille

### PLATEFORME (626)

| Fonction | Familles repérées | Écrit | anon |
|---|---|---|---|
| `accept_client_compliance_response` | PLATEFORME, SESSION | oui | non |
| `acknowledge_my_dsr_erasure_report_v1` | PLATEFORME, SESSION | oui | non |
| `activate_benefit_version` | PLATEFORME, SESSION | oui | non |
| `activate_box_version` | PLATEFORME, SESSION | oui | non |
| `activate_credit_pack_version` | PLATEFORME, SESSION | oui | non |
| `activate_credit_promotion_version` | PLATEFORME, SESSION | oui | non |
| `activate_framework_pool` | PLATEFORME, SESSION | oui | non |
| `activate_marketing_schedule_rule_version_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `activate_mission_reassignment` | PLATEFORME, SESSION | oui | non |
| `activate_platform_parameter_version` | PLATEFORME, SESSION | oui | non |
| `activate_subscription` | PLATEFORME, SESSION | oui | non |
| `add_catalog_questionnaire_question` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `add_catalog_questionnaire_rule` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `add_catalog_questionnaire_section` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `add_catalog_release_item` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `admin_case_is_lab_fixture_v1` | PLATEFORME, SESSION | non | non |
| `admin_special_space_snapshot_access_v1` | PLATEFORME, SESSION | non | non |
| `admit_provider_payable_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `adopt_legacy_provider_billing_source_policy` | PLATEFORME, SESSION | oui | non |
| `advance_benefit_fulfillment_v1` | PLATEFORME, SESSION | oui | non |
| `advance_client_referral_with_document_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `advance_franchise_pipeline` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `advance_organization_exit` | PLATEFORME, SESSION | oui | non |
| `advance_provider_collection_case` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `advance_referral_conversion` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `allocate_mission_commission_v2` | PLATEFORME, SESSION | oui | non |
| `allocate_provider_from_pool` | PLATEFORME, SESSION | oui | non |
| `appeal_mission_dispute` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `apply_dsr_processing_restriction_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `approve_admin_configuration_v1` | PLATEFORME, SESSION | oui | non |
| `approve_box_configuration_v1` | PLATEFORME, SESSION | oui | non |
| `approve_client_billing_policy_v1` | PLATEFORME, SESSION | oui | non |
| `approve_franchise_governance_review_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `approve_marketing_campaign` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `approve_operational_replay_v1` | PLATEFORME, SESSION | oui | non |
| `approve_purchase_request` | PLATEFORME, SESSION | oui | non |
| `approve_vendor_bank_account_version` | PLATEFORME, SESSION | oui | non |
| `archive_catalog_service` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `assert_privacy_production_ready` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `assign_dispute_reviewer_v41` | PLATEFORME, SESSION | oui | non |
| `attest_catalog_ar_translation` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `authorize_client_assistance_document` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `authorize_client_commercial_document_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `authorize_client_dispute_attachment_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `authorize_dsr_file_review_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `authorize_dsr_file_upload_commit_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `authorize_finance_cost_document_read_v1` | PLATEFORME, SESSION | oui | non |
| `authorize_quote_attachment_download_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `autosave_questionnaire_answers` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `award_reward` | PLATEFORME, SESSION | oui | non |
| `begin_catalog_import` | PLATEFORME, SESSION | oui | non |
| `begin_provider_document_upload` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `begin_provider_document_upload_v2` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `begin_provider_payment_proof_upload` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `begin_provider_receipt_proof_upload` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `bind_franchise_application_mandate` | PLATEFORME, SESSION | oui | non |
| `calculate_client_roi_with_document_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `calculate_recommendation_roi` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `cancel_catalog_release` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `cancel_development_signature_envelope_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `cancel_dsr_redacted_file_upload_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `cancel_my_provider_billing_intent` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `capture_admin_dsr_all_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `capture_client_baseline_with_document_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `catalog_editorial_review_detail` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `catalog_editorial_review_queue` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `catalog_questionnaire_review_bundle` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `catalog_questionnaire_review_queue` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `change_subscription_plan` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `claim_admin_work_item` | PLATEFORME, SESSION | oui | non |
| `claim_client_referral_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `client_central_calendar_items` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `clone_catalog_questionnaire` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `clone_contract_clause_set` | PLATEFORME, SESSION | oui | non |
| `clone_service_checklist` | PLATEFORME, SESSION | oui | non |
| `clone_service_request` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `close_franchise_profit_period` | PLATEFORME, SESSION | oui | non |
| `close_franchise_wizard_draft_v1` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `close_platform_core_pot_period` | PLATEFORME, SESSION | oui | non |
| `commit_catalog_import` | PLATEFORME, SESSION | oui | non |
| `commit_finance_cost_document_upload_v1` | PLATEFORME, SESSION | oui | non |
| `complete_service_request_information` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `configure_dsr_all_inventory_source_v1` | PLATEFORME, SESSION | oui | non |
| `configure_dsr_erasure_source_v1` | PLATEFORME, SESSION | oui | non |
| `configure_franchise_daily_digest` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `configure_franchise_followup_preference` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `confirm_goods_service_receipt` | PLATEFORME, SESSION | oui | non |
| `confirm_my_dsr_erasure_scope_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `consume_benefit_credits` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `consume_service_units` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `contract_signature_source_availability_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `create_abuse_rule_version` | PLATEFORME, SESSION | non | non |
| `create_benefit_version` | PLATEFORME, SESSION | oui | non |
| `create_box_version` | PLATEFORME, SESSION | oui | non |
| `create_catalog_category` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `create_catalog_library` | PLATEFORME, SESSION | oui | non |
| `create_catalog_question` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `create_catalog_questionnaire` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `create_catalog_release` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `create_catalog_rule` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `create_catalog_service` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `create_catalog_subcategory` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `create_client_benefit_rfq_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `create_client_billing_policy_v1` | PLATEFORME, SESSION | oui | non |
| `create_client_compliance_question` | PLATEFORME, SESSION | oui | non |
| `create_client_cost_center` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `create_client_project` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `create_client_site` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `create_contract_amendment` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `create_contract_policy_version_v1` | PLATEFORME, SESSION | oui | non |
| `create_credit_pack_version` | PLATEFORME, SESSION | oui | non |
| `create_credit_promotion_version` | PLATEFORME, SESSION | oui | non |
| `create_credit_revenue_policy_v1` | PLATEFORME, SESSION | oui | non |
| `create_current_contract_amendment_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `create_dsr_all_inventory_draft_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `create_dsr_erasure_draft_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `create_framework_agreement_draft` | PLATEFORME, SESSION | oui | non |
| `create_franchise_entry_fee_schedule` | PLATEFORME, SESSION | oui | non |
| `create_franchise_finance_rule` | PLATEFORME, SESSION | oui | non |
| `create_marketing_campaign` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `create_marketing_schedule_rule_version_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `create_platform_core_pot_rule` | PLATEFORME, SESSION | oui | non |
| `create_platform_parameter_version` | PLATEFORME, SESSION | oui | non |
| `create_provider_badge_policy_version` | PLATEFORME, SESSION | oui | non |
| `create_recurring_service_plan` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `create_referral_link` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `create_reward_rule_version` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `create_service_request` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `create_service_request_from_need_intake` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `create_service_request_from_opportunity` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `create_vendor` | PLATEFORME, SESSION | oui | non |
| `create_vendor_bank_account` | PLATEFORME, SESSION | oui | non |
| `deactivate_admin_configuration_v1` | PLATEFORME, SESSION | oui | non |
| `decide_abuse_case` | PLATEFORME, SESSION | non | non |
| `decide_admin_dsr_all_exclusion_v1` | PLATEFORME, SESSION | oui | non |
| `decide_admin_external_validation_v41` | PLATEFORME, SESSION | oui | non |
| `decide_admin_operational_action` | PLATEFORME, SESSION | oui | non |
| `decide_assisted_suggestion` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `decide_benefit_admission_policy_v1` | PLATEFORME, SESSION | oui | non |
| `decide_benefit_native_binding_v1` | PLATEFORME, SESSION | oui | non |
| `decide_benefit_refund_policy_v1` | PLATEFORME, SESSION | oui | non |
| `decide_benefit_refund_v1` | PLATEFORME, SESSION | oui | non |
| `decide_catalog_change` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `decide_catalog_change` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `decide_catalog_editorial_review` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `decide_catalog_release_window_closure_v1` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `decide_client_compliance` | PLATEFORME, SESSION | oui | non |
| `decide_contract_policy_version_v1` | PLATEFORME, SESSION | oui | non |
| `decide_credit_economic_cost_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `decide_credit_revenue_policy_v1` | PLATEFORME, SESSION | oui | non |
| `decide_dead_letter_reprocess` | PLATEFORME, SESSION | oui | non |
| `decide_dsr_all_inventory_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `decide_dsr_file_disposition_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `decide_franchise_followup_policy` | PLATEFORME, SESSION | oui | non |
| `decide_franchise_governance` | PLATEFORME, SESSION | oui | non |
| `decide_franchise_questionnaire_bundle` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `decide_legacy_benefit_admission_v1` | PLATEFORME, SESSION | oui | non |
| `decide_measurement_baseline` | PLATEFORME, SESSION | oui | non |
| `decide_mission_commission_rule_v2` | PLATEFORME, SESSION | oui | non |
| `decide_mission_dispute` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `decide_morocco_tax_rule` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `decide_notification_template_pair_v1` | PLATEFORME, SESSION | oui | non |
| `decide_organization_access_request` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `decide_organization_join_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `decide_organization_merge_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `decide_platform_account_change_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `decide_prediagnostic_rule_version` | PLATEFORME, SESSION | oui | non |
| `decide_provider_badge` | PLATEFORME, SESSION | oui | non |
| `decide_provider_billing_recipient_review_v1` | PLATEFORME, SESSION | oui | non |
| `decide_provider_closing_policy_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `decide_provider_company` | PLATEFORME, SESSION | oui | non |
| `decide_provider_invoice_recipient_correction_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `decide_provider_payment_plan` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `decide_provider_qualification` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `decide_provider_restriction` | PLATEFORME, SESSION | oui | non |
| `decide_refund_reconciliation_v1` | PLATEFORME, SESSION | oui | non |
| `decide_reward_award` | PLATEFORME, SESSION | oui | non |
| `decide_service_tax_category_mapping_v1` | PLATEFORME, SESSION | oui | non |
| `decide_signature_policy_v1` | PLATEFORME, SESSION | oui | non |
| `decide_subscription_plan_version_v1` | PLATEFORME, SESSION | oui | non |
| `decide_subscription_refund_v1` | PLATEFORME, SESSION | oui | non |
| `decide_subscription_upgrade_policy_v1` | PLATEFORME, SESSION | oui | non |
| `declare_provider_capacity` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `declare_provider_intervention_modes` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `declare_provider_regions` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `declare_provider_work_scope_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `delivery_preparation_overview` | PLATEFORME, SESSION | non | non |
| `disable_signature_policy_v1` | PLATEFORME, SESSION | oui | non |
| `discover_assistance_scope` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `duplicate_catalog_question` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `duplicate_catalog_service` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `edit_client_project_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `enable_single_admin_bootstrap_v1` | PLATEFORME, SESSION | oui | non |
| `ensure_client_credit_wallet` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `ensure_trial_subscription` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `evaluate_abuse_signal` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `evaluate_client_compliance` | PLATEFORME, SESSION | oui | non |
| `evaluate_provider_badge` | PLATEFORME, SESSION | oui | non |
| `execute_benefit_native_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `execute_client_approved_commitment_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `execute_client_referral_reward_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `execute_dsr_erasure_sources_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `execute_manual_credit_grant_v1` | PLATEFORME, SESSION | oui | non |
| `expire_credit_lot` | PLATEFORME, SESSION | oui | non |
| `expire_my_benefit_reservation_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `explain_client_compliance_four_eyes` | PLATEFORME, SESSION | non | non |
| `explain_provider_service_eligibility` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `finalize_my_provider_billing_intent` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `franchise_actor_capabilities` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `franchise_application_organization_candidates` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `franchise_book_opening_context_v1` | PLATEFORME, SESSION | non | non |
| `franchise_catalog_bank` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `franchise_catalog_page` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `franchise_catalog_workspace_v1` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `franchise_finance_book_binding_review_v1` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `franchise_finance_book_matches_scope_v1` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `franchise_finance_scope_has_unbound_book_v1` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `franchise_statement_export` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `fulfil_notification_template_review_v1` | PLATEFORME, SESSION | oui | non |
| `generate_admin_dsr_export_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `generate_recurring_service_requests` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `get_admin_account_access_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_admin_actor_directory_snapshot_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_admin_benefit_admission_context_v1` | PLATEFORME, SESSION | non | non |
| `get_admin_benefit_legacy_admissions_v1` | PLATEFORME, SESSION | non | non |
| `get_admin_benefit_legacy_history_v1` | PLATEFORME, SESSION | non | non |
| `get_admin_capability_reviews_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_admin_client_compliance_projection` | PLATEFORME, SESSION | non | non |
| `get_admin_configuration_v1` | PLATEFORME, SESSION | non | non |
| `get_admin_contract_policy_console_v1` | PLATEFORME, SESSION | non | non |
| `get_admin_conversation_attachment_v1` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `get_admin_dsr_rectification_console_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_admin_execution_environment_v1` | PLATEFORME, SESSION | non | non |
| `get_admin_network_invitations_supervision_v1` | PLATEFORME, SESSION | non | non |
| `get_admin_network_readiness_counts_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_admin_organization_fiche` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_admin_organization_identity_edit_context_v1` | PLATEFORME, SESSION | non | non |
| `get_admin_privacy_console_v1` | PLATEFORME, SESSION | non | non |
| `get_admin_resource_history_page_v1` | PLATEFORME, SESSION | non | non |
| `get_admin_resource_history_v1` | PLATEFORME, SESSION | non | non |
| `get_admin_retention_execution_console_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_admin_role_editor_context_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_admin_supervision_snapshot_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_admin_thread_message_page_v1` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `get_admin_volume_dashboard` | PLATEFORME, SESSION | non | non |
| `get_amendment_signature_document_source_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_amendment_signature_readiness_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_approved_billing_policy_v1` | PLATEFORME, SESSION | non | non |
| `get_assistance_request_input` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `get_benefit_admission_availability_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_box_configuration_approval_context_v1` | PLATEFORME, SESSION | non | non |
| `get_catalog_import_report` | PLATEFORME, SESSION | non | non |
| `get_catalog_release_window_context_v1` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_client_benefit_lifecycle_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_client_billing_console_v1` | PLATEFORME, SESSION | non | non |
| `get_client_credit_pack_catalogue_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_client_identity_review_context_v1` | PLATEFORME, SESSION | non | non |
| `get_client_subscription_funding_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_contract_signature_document_source_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_contract_signature_readiness_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_credit_economic_profit_context_v1` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_customer_box_configuration_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_customer_box_envelopes_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_customer_box_recommendations_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_dispute_evidence_context_v1` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_dsr_all_case_console_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `get_dsr_all_inventory_console_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_dsr_all_inventory_version_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_dsr_delivery_console_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_dsr_erasure_console_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_dsr_file_disposition_history_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_dsr_file_review_context_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_dsr_processing_restriction_console_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_finance_cost_documents_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_finance_cost_upload_context_v1` | PLATEFORME, SESSION | non | non |
| `get_franchise_control_owner_context_v1` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_franchise_governance_signals_v1` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_internal_message_attachment_operations_v1` | PLATEFORME, SESSION | non | non |
| `get_internal_message_attachment_v1` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `get_internal_message_thread` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_internal_message_thread_page` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_internal_message_thread_page_for_organization_v1` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_manual_credit_grant_console_v1` | PLATEFORME, SESSION | non | non |
| `get_mission_amendment_preparation_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_mission_commission_rules_v2` | PLATEFORME, SESSION | non | non |
| `get_mission_dispute_economic_context_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_mission_signed_scope_states_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_morocco_tax_context_v1` | PLATEFORME, SESSION | non | non |
| `get_my_account_security_requirement` | PLATEFORME, SESSION | non | non |
| `get_my_admin_support_case_v1` | PLATEFORME, SESSION | oui | non |
| `get_my_provider_identity_status_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_my_provider_payment_proof_status` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_my_provider_planning_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_my_yousign_preparation_for_signer_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_my_yousign_preparation_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_my_yousign_preparations_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_notification_template_editor_v1` | PLATEFORME, SESSION | non | non |
| `get_notification_template_review_requests_v1` | PLATEFORME, SESSION | non | non |
| `get_organization_merge_console_v1` | PLATEFORME, SESSION | non | non |
| `get_organization_merge_context_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_prediagnostic_measure_v1` | PLATEFORME, SESSION | non | non |
| `get_privacy_file_operations_v1` | PLATEFORME, SESSION | non | non |
| `get_private_dsr_erasure_report_v1` | PLATEFORME, SESSION | oui | non |
| `get_private_dsr_response_v1` | PLATEFORME, SESSION | oui | non |
| `get_private_dsr_restriction_proof_v1` | PLATEFORME, SESSION | oui | non |
| `get_provider_billing_document_states` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_provider_billing_recipient_review_context_v1` | PLATEFORME, SESSION | non | non |
| `get_provider_billing_scheduler_health_v1` | PLATEFORME, SESSION | non | non |
| `get_provider_declaration_proof_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_provider_finance_admin_context_v1` | PLATEFORME, SESSION | non | non |
| `get_provider_identity_review_context_v1` | PLATEFORME, SESSION | non | non |
| `get_provider_invoice_overdue_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_provider_qualification_questionnaire_review_v1` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `get_questionnaire_abandonment_analytics` | PLATEFORME, SESSION | non | non |
| `get_questionnaire_abandonment_policy` | PLATEFORME, SESSION | non | non |
| `get_selected_quote_identity_reconfirmation_context_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_service_request_quote_questions` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_service_tax_category_mapping_context_v1` | PLATEFORME, SESSION | non | non |
| `get_service_tax_category_policy_v1` | PLATEFORME, SESSION | non | non |
| `get_signature_document_archive_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_single_admin_bootstrap_v1` | PLATEFORME, SESSION | non | non |
| `get_subscription_checkout_operations_v1` | PLATEFORME, SESSION | non | non |
| `get_subscription_credit_grant_context_v1` | PLATEFORME, SESSION | non | non |
| `get_subscription_credit_worker_operations_v1` | PLATEFORME, SESSION | non | non |
| `get_subscription_plan_governance_v1` | PLATEFORME, SESSION | non | non |
| `get_unified_financial_value_center_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `get_verified_payment_inbox_operations_v1` | PLATEFORME, SESSION | non | non |
| `get_yousign_native_evidence_binding_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `grant_credit_pack` | PLATEFORME, SESSION | oui | non |
| `grant_credit_promotion` | PLATEFORME, SESSION | non | non |
| `ingest_platform_core_pot_sources_v1` | PLATEFORME, SESSION | non | non |
| `initialize_standard_marketing_templates_v1` | PLATEFORME, SESSION | oui | non |
| `inspect_franchise_governance_review_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `instruct_franchise_dispute` | FRANCHISE, PLATEFORME, SESSION | oui | non |
| `invite_organization_member_by_email` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `issue_client_commercial_document_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `issue_credits` | PLATEFORME, SESSION | non | non |
| `issue_provider_credit_note` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `issue_provider_dispute_reversal_credit_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `issue_purchase_order` | PLATEFORME, SESSION | oui | non |
| `issue_scoped_client_commercial_document_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `issue_subscription_credit_grant_v1` | PLATEFORME, SESSION | oui | non |
| `join_benefit_waitlist_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `link_contract_to_client_project` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `link_franchise_application_organization` | PLATEFORME, SESSION | oui | non |
| `link_franchise_provider_organization` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `link_plan_box_rule` | PLATEFORME, SESSION | oui | non |
| `list_admin_actor_directory_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `list_admin_assignable_franchises_v1` | PLATEFORME, SESSION | non | non |
| `list_admin_benefit_admission_versions_v1` | PLATEFORME, SESSION | non | non |
| `list_admin_benefit_policy_boxes_v1` | PLATEFORME, SESSION | non | non |
| `list_admin_boxes_dashboard` | PLATEFORME, SESSION | non | non |
| `list_admin_client_referral_reward_queue_v1` | PLATEFORME, SESSION | non | non |
| `list_admin_commerce_catalog` | PLATEFORME, SESSION | non | non |
| `list_admin_document_vault` | PLATEFORME, SESSION | non | non |
| `list_admin_external_validations_v41` | PLATEFORME, SESSION | non | non |
| `list_admin_finance_dashboard` | PLATEFORME, SESSION | non | non |
| `list_admin_operations_projection` | PLATEFORME, SESSION | non | non |
| `list_admin_pnl_dashboard` | PLATEFORME, SESSION | non | non |
| `list_admin_provider_closure_dashboard` | PLATEFORME, SESSION | non | non |
| `list_admin_provider_organization_names_v1` | PLATEFORME, SESSION | non | non |
| `list_admin_supervision_page_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `list_admin_supervision_projection` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `list_admin_v41_overview` | PLATEFORME, SESSION | non | non |
| `list_admin_volume_demand` | PLATEFORME, SESSION | non | non |
| `list_admin_wholesale_offers_by_territory_v1` | PLATEFORME, SESSION | non | non |
| `list_amendment_signature_readiness_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `list_benefit_fulfillment_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `list_benefit_refunds_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `list_client_allocation_invoice_targets` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `list_client_billable_sources_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `list_client_commercial_documents_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `list_client_credit_catalog_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `list_client_measurement_context_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `list_client_project_assignees_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `list_client_referral_reward_statuses_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `list_client_subscription_upgrade_options_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `list_contract_signature_readiness_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `list_credit_lot_funding_statuses_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `list_delivery_preparation` | PLATEFORME, SESSION | non | non |
| `list_dispute_reassignment_candidates` | PLATEFORME, SESSION | non | non |
| `list_finance_cost_reconciliation_targets_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `list_franchise_crm_aggregate_metrics` | PLATEFORME, SESSION | non | non |
| `list_franchise_native_control_v1` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `list_internal_message_open_options_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `list_mission_amendment_preparations_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `list_morocco_tax_rules` | PLATEFORME, SESSION | non | non |
| `list_my_client_approval_command_states_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `list_my_client_trials` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `list_my_provider_billing_intents` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `list_platform_account_change_reviews_v1` | PLATEFORME, SESSION | non | non |
| `list_provider_invoice_due_states_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `list_service_tax_category_sources_v1` | PLATEFORME, SESSION | non | non |
| `list_signature_policy_governance_v1` | PLATEFORME, SESSION | non | non |
| `list_social_media_operations_v1` | PLATEFORME, SESSION | non | non |
| `list_social_native_operations_v1` | PLATEFORME, SESSION | non | non |
| `list_subscription_refund_operations_v1` | PLATEFORME, SESSION | non | non |
| `mark_outbound_payment_paid` | PLATEFORME, SESSION | oui | non |
| `mark_service_request_ready` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `open_admin_work_item` | PLATEFORME, SESSION | oui | non |
| `open_franchise_application_invite_v1` | PLATEFORME, SESSION | oui | non |
| `open_franchise_pnl_book` | PLATEFORME, SESSION | non | non |
| `open_franchise_pnl_book_for_mandate_v1` | PLATEFORME, SESSION | oui | non |
| `open_platform_core_pot_book` | PLATEFORME, SESSION | oui | non |
| `open_provider_collection_case` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `open_rfq_message_thread` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `open_service_request_rfq` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `operational_health_v1` | PLATEFORME, SESSION | non | non |
| `post_financial_journal` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `post_franchise_pnl_entry` | PLATEFORME, SESSION | oui | non |
| `post_platform_core_pot_entry` | PLATEFORME, SESSION | oui | non |
| `prepare_admin_dsr_all_response_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `prepare_admin_dsr_private_response_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `prepare_credit_pack_native_order_review_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `prepare_dsr_erasure_report_v1` | PLATEFORME, SESSION | oui | non |
| `prepare_organization_merge_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `prepare_subscription_native_order_review_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `preview_notification_template_pair_v1` | PLATEFORME, SESSION | non | non |
| `preview_provider_grouped_statements_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `propose_admin_dsr_all_exclusion_v1` | PLATEFORME, SESSION | oui | non |
| `propose_benefit_admission_policy_v1` | PLATEFORME, SESSION | oui | non |
| `propose_benefit_delivery_v1` | PLATEFORME, SESSION | oui | non |
| `propose_benefit_native_binding_v1` | PLATEFORME, SESSION | oui | non |
| `propose_benefit_refund_policy_v1` | PLATEFORME, SESSION | oui | non |
| `propose_credit_economic_cost_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `propose_credit_economic_zero_cost_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `propose_dsr_file_disposition_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `propose_dsr_processing_restriction_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `propose_franchise_control_model_v1` | PLATEFORME, SESSION | oui | non |
| `propose_franchise_control_owner_v1` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `propose_franchise_followup_policy` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `propose_franchise_from_application` | PLATEFORME, SESSION | oui | non |
| `propose_franchise_governance` | PLATEFORME, SESSION | oui | non |
| `propose_franchise_governance_review_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `propose_franchise_volume_purchase` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `propose_franchise_volume_purchase_for_mandate_v1` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `propose_legacy_benefit_admission_v1` | PLATEFORME, SESSION | oui | non |
| `propose_mission_commission_rule_v2` | PLATEFORME, SESSION | oui | non |
| `propose_mission_reassignment` | PLATEFORME, SESSION | oui | non |
| `propose_morocco_tax_rule` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `propose_notification_template_pair_v1` | PLATEFORME, SESSION | oui | non |
| `propose_prediagnostic_rule_version` | PLATEFORME, SESSION | oui | non |
| `propose_provider_closing_policy_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `propose_provider_contract_amendment_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `propose_selected_quote_identity_reconfirmation_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `propose_service_tax_category_mapping_v1` | PLATEFORME, SESSION | oui | non |
| `propose_signature_policy_v1` | PLATEFORME, SESSION | oui | non |
| `propose_subscription_plan_version_v1` | PLATEFORME, SESSION | oui | non |
| `propose_subscription_proration_policy_v1` | PLATEFORME, SESSION | oui | non |
| `propose_subscription_upgrade_policy_v1` | PLATEFORME, SESSION | oui | non |
| `propose_vendor_bank_account_version` | PLATEFORME, SESSION | oui | non |
| `publish_benchmark_privacy_policy` | PLATEFORME, SESSION | oui | non |
| `publish_benchmark_registry_version` | PLATEFORME, SESSION | oui | non |
| `publish_not_selected_feedback` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `publish_questionnaire_abandonment_policy` | PLATEFORME, SESSION | oui | non |
| `publish_questionnaire_version` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `publish_service_checklist_template` | PLATEFORME, SESSION | oui | non |
| `questionnaire_prefill_suggestions` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `questionnaire_session_presentation` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `queue_franchise_network_invitations_v1` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `reconcile_credit_economic_consumption_v1` | PLATEFORME, SESSION | non | non |
| `reconcile_credit_economic_funding_v1` | PLATEFORME, SESSION | non | non |
| `reconcile_credit_economic_profit_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `reconcile_outbound_payment` | PLATEFORME, SESSION | oui | non |
| `reconcile_paid_outbound_payment` | PLATEFORME, SESSION | oui | non |
| `reconcile_provider_commission_forecast` | PLATEFORME, SESSION | oui | non |
| `reconcile_provider_payment` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `record_catalog_content_review_findings_v41` | PLATEFORME, SESSION | oui | non |
| `record_client_cost_allocation` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `record_client_savings_with_document_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `record_client_typed_cost_allocation` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `record_contract_authority_v41` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `record_contract_lifecycle_event_v41` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `record_contract_obligation_delivery_v41` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `record_direct_client_provider_payment` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `record_dispute_governance_v41` | PLATEFORME, SESSION | oui | non |
| `record_franchise_activity` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `record_franchise_control_plan_event_v1` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `record_franchise_distribution_payout` | PLATEFORME, SESSION | oui | non |
| `record_franchise_governance_control_v41` | PLATEFORME, SESSION | oui | non |
| `record_franchise_performance_snapshot` | PLATEFORME, SESSION | oui | non |
| `record_marketing_brand_authorization_v41` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `record_marketing_metric` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `record_organization_merge_exception_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `record_platform_core_pot_payout` | PLATEFORME, SESSION | oui | non |
| `record_prefill_fact` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `record_privacy_consent` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `record_probative_contract_notice_v41` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `record_probative_notice_delivery_v41` | PLATEFORME, SESSION | oui | non |
| `record_provider_commission_forecast` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `record_provider_document_version` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `record_provider_payable_event` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `record_provider_payment` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `record_restore_test_result` | PLATEFORME, SESSION | oui | non |
| `record_reward_source_event` | PLATEFORME, SESSION | oui | non |
| `record_security_control_result` | PLATEFORME, SESSION | oui | non |
| `record_social_connection_security_v41` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `record_verified_savings` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `redact_expired_assistance_inputs` | PLATEFORME, SESSION | oui | non |
| `refresh_provider_reputation_from_events` | PLATEFORME, SESSION | oui | non |
| `refresh_selected_quote_contract_draft_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `register_data_subject_request` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `register_referral_conversion` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `register_supplier_invoice_payable` | PLATEFORME, SESSION | oui | non |
| `register_third_party_service_version` | PLATEFORME, SESSION | oui | non |
| `release_benefit_credits` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `release_my_box_reservation_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `reply_client_assistance` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `request_admin_operational_action` | PLATEFORME, SESSION | oui | non |
| `request_catalog_release_window_closure_v1` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `request_credit_revenue_policy_revocation_v1` | PLATEFORME, SESSION | oui | non |
| `request_dead_letter_reprocess` | PLATEFORME, SESSION | oui | non |
| `request_franchise_governance_review_v1` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `request_manual_credit_grant_v1` | PLATEFORME, SESSION | oui | non |
| `request_marketing_campaign_approval_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `request_operational_replay_v1` | PLATEFORME, SESSION | oui | non |
| `request_organization_export` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `request_platform_account_change_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `request_privacy_retention_action` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `request_provider_billing_recipient_review_v1` | PLATEFORME, SESSION | oui | non |
| `request_provider_invoice_recipient_correction_v1` | PLATEFORME, SESSION | oui | non |
| `request_provider_payment_plan` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `request_provider_service` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `request_refund_reconciliation_v1` | PLATEFORME, SESSION | oui | non |
| `request_signature_mock_step_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `request_social_media_investigation_v1` | PLATEFORME, SESSION | oui | non |
| `request_social_native_verification_v1` | PLATEFORME, SESSION | oui | non |
| `request_subscription_credit_retry_v1` | PLATEFORME, SESSION | oui | non |
| `request_subscription_refund_v1` | PLATEFORME, SESSION | oui | non |
| `reserve_benefit_credits` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `reserve_dsr_redacted_file_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `reserve_finance_cost_document_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `reserve_my_box_benefit_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `reserve_service_units` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `reserve_social_media_asset_v1` | PLATEFORME, SESSION | oui | non |
| `reset_demo_box_network_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `reset_demo_workspace_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `resolve_admin_capability_review_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `resolve_admin_work_item` | PLATEFORME, SESSION | oui | non |
| `resolve_benefit_waitlist_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `resolve_provider_billing_line_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `respond_to_mission_dispute` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `restore_catalog_service_version` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `resume_questionnaire_session` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `retry_dsr_redacted_file_scan_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `retry_finance_cost_document_scan_v1` | PLATEFORME, SESSION | oui | non |
| `revalidate_provider_identity_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `review_admin_dsr_private_response_v1` | PLATEFORME, SESSION | oui | non |
| `review_client_canonical_identifiers_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `review_client_compliance_document` | PLATEFORME, SESSION | oui | non |
| `review_dsr_erasure_plan_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `review_dsr_erasure_report_v1` | PLATEFORME, SESSION | oui | non |
| `review_dsr_processing_restriction_v1` | PLATEFORME, SESSION | oui | non |
| `review_franchise_application` | PLATEFORME, SESSION | oui | non |
| `review_franchise_control_model_v1` | PLATEFORME, SESSION | oui | non |
| `review_franchise_control_owner_v1` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `review_manual_credit_grant_v1` | PLATEFORME, SESSION | oui | non |
| `review_marketing_brand_evidence_v1` | PLATEFORME, SESSION | oui | non |
| `review_provider_document` | PLATEFORME, SESSION | oui | non |
| `review_provider_financial_declaration_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `review_subscription_credit_retry_v1` | PLATEFORME, SESSION | oui | non |
| `revoke_admin_support_access_v1` | PLATEFORME, SESSION | oui | non |
| `revoke_catalog_library_mandate` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `revoke_catalog_permission_policy` | PLATEFORME, SESSION | oui | non |
| `revoke_dsr_erasure_plan_v1` | PLATEFORME, SESSION | oui | non |
| `revoke_finance_cost_document_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `revoke_single_admin_bootstrap_v1` | PLATEFORME, SESSION | oui | non |
| `rollback_catalog_release` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `rotate_franchise_application_invitation_code` | PLATEFORME, SESSION | oui | non |
| `run_assisted_analysis` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `run_assisted_anomaly_similarity` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `run_service_request_matching` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `save_admin_configuration_v1` | PLATEFORME, SESSION | oui | non |
| `save_catalog_category_draft` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `save_catalog_library_draft` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `save_catalog_question_draft` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `save_catalog_rule_draft` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `save_catalog_service_draft` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `save_catalog_subcategory_draft` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `save_client_annual_budget` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `save_client_project_task` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `save_client_project_version` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `save_delivery_preparation` | PLATEFORME, SESSION | oui | non |
| `save_franchise_prospect` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `save_franchise_questionnaire_composition` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `save_franchise_wizard_draft_v1` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `save_marketing_brand_kit_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `save_my_provider_billing_intent` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `schedule_catalog_release` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `schedule_client_calendar_event` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `schedule_marketing_campaign` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `schedule_outbound_payment` | PLATEFORME, SESSION | oui | non |
| `schedule_reviewed_catalog_release` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `search_client_allocation_invoice_targets_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `search_client_allocation_targets_v1` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `select_quote_and_notify` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `set_catalog_question_archived` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `set_marketing_kill_switch_v41` | PLATEFORME, SESSION | oui | non |
| `set_provider_review_sla_v1` | PLATEFORME, SESSION | oui | non |
| `simulate_catalog_service_impact` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `simulate_morocco_tax` | PLATEFORME, SESSION | non | non |
| `simulate_questionnaire_rule_engine` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `stage_catalog_import_rows` | PLATEFORME, SESSION | oui | non |
| `start_admin_configuration_probe_v1` | PLATEFORME, SESSION | oui | non |
| `start_questionnaire_session` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `submit_admin_external_validation_v41` | PLATEFORME, SESSION | oui | non |
| `submit_catalog_change` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `submit_catalog_release` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `submit_dsr_all_inventory_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `submit_dsr_erasure_plan_v1` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `submit_franchise_catalog_publication` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `submit_franchise_catalog_questionnaire` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `submit_franchise_catalog_rule` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `submit_franchise_catalog_service` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `submit_provider_profile` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `submit_purchase_request` | PLATEFORME, SESSION | oui | non |
| `submit_questionnaire_session` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `subscription_has_entitlement` | ORGANISATION, PLATEFORME, SESSION | non | non |
| `sweep_admin_exceptions` | PLATEFORME, SESSION | oui | non |
| `terminate_questionnaire_session` | FRANCHISE, ORGANISATION, PLATEFORME, SESSION | oui | non |
| `transition_data_subject_request` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `transition_recurring_service_plan` | ORGANISATION, PLATEFORME, SESSION | oui | non |
| `validate_catalog_import` | PLATEFORME, SESSION | oui | non |
| `validate_questionnaire_rule_engine` | BIBLIOTHEQUE, FRANCHISE, ORGANISATION, PLATEFORME, SESSION | non | non |
| `verify_benchmark_source` | PLATEFORME, SESSION | oui | non |
| `withdraw_subscription_upgrade_policy_v1` | PLATEFORME, SESSION | oui | non |

### FRANCHISE (26)

| Fonction | Familles repérées | Écrit | anon |
|---|---|---|---|
| `cancel_internal_message_draft_v1` | FRANCHISE, ORGANISATION, SESSION | oui | non |
| `commit_internal_message_attachment_upload_v1` | FRANCHISE, ORGANISATION, SESSION | oui | non |
| `finalize_internal_message_draft_v1` | FRANCHISE, ORGANISATION, SESSION | oui | non |
| `find_provider_rfq_message_thread_v1` | FRANCHISE, ORGANISATION, SESSION | non | non |
| `franchise_catalog_scope` | FRANCHISE, ORGANISATION, SESSION | non | non |
| `franchise_document_reference` | FRANCHISE, ORGANISATION, SESSION | oui | non |
| `franchise_mandate_choices_v1` | FRANCHISE, ORGANISATION, SESSION | non | non |
| `franchise_message_counterparties` | FRANCHISE, ORGANISATION, SESSION | non | non |
| `franchise_operation_permissions_v1` | FRANCHISE, ORGANISATION, SESSION | non | non |
| `franchise_operational_missions_v1` | FRANCHISE, ORGANISATION, SESSION | non | non |
| `franchise_partner_contract_history` | FRANCHISE, ORGANISATION, SESSION | non | non |
| `franchise_provider_dossiers` | FRANCHISE, ORGANISATION, SESSION | non | non |
| `franchise_supervision_metrics` | FRANCHISE, ORGANISATION, SESSION | non | non |
| `get_internal_message_attachment_drafts_v1` | FRANCHISE, ORGANISATION, SESSION | non | non |
| `list_franchise_message_inbox` | FRANCHISE, ORGANISATION, SESSION | non | non |
| `list_internal_message_inbox` | FRANCHISE, ORGANISATION, SESSION | non | non |
| `open_franchise_rfq_message_thread` | FRANCHISE, ORGANISATION, SESSION | oui | non |
| `remove_internal_message_draft_file_v1` | FRANCHISE, ORGANISATION, SESSION | oui | non |
| `reserve_internal_message_attachment_v1` | FRANCHISE, ORGANISATION, SESSION | oui | non |
| `save_internal_message_draft_v1` | FRANCHISE, ORGANISATION, SESSION | oui | non |
| `search_franchise_message_inbox` | FRANCHISE, ORGANISATION, SESSION | non | non |
| `search_internal_message_inbox` | FRANCHISE, ORGANISATION, SESSION | non | non |
| `send_internal_message` | FRANCHISE, ORGANISATION, SESSION | oui | non |
| `upsert_franchise_anomaly_definition` | FRANCHISE, ORGANISATION, SESSION | oui | non |
| `upsert_franchise_recommendation_definition` | FRANCHISE, ORGANISATION, SESSION | oui | non |
| `upsert_franchise_risk_definition` | FRANCHISE, ORGANISATION, SESSION | oui | non |

### ORGANISATION (146)

| Fonction | Familles repérées | Écrit | anon |
|---|---|---|---|
| `accept_delivery` | ORGANISATION, SESSION | oui | non |
| `accept_delivery_version_v1` | ORGANISATION, SESSION | oui | non |
| `accept_franchise_invitation` | ORGANISATION, SESSION | non | non |
| `accept_franchise_network_invitation_v1` | ORGANISATION, SESSION | oui | non |
| `accept_organization_invitation` | ORGANISATION, SESSION | non | non |
| `accept_provider_client_invitation_v1` | ORGANISATION, SESSION | oui | non |
| `accept_signed_franchise_invitation` | ORGANISATION, SESSION | non | non |
| `act_on_public_diagnostic_opportunity` | ORGANISATION, SESSION | oui | non |
| `activate_business_approval_policy` | ORGANISATION, SESSION | oui | non |
| `add_signature_signer` | ORGANISATION, SESSION | oui | non |
| `approve_assisted_marketing_calendar_v1` | ORGANISATION, SESSION | oui | non |
| `approve_reassignment_cost` | ORGANISATION, SESSION | oui | non |
| `assign_provider_mission_v1` | ORGANISATION, SESSION | oui | non |
| `authorize_client_bound_document` | ORGANISATION, SESSION | oui | non |
| `authorize_provider_consultation_document` | ORGANISATION, SESSION | oui | non |
| `authorize_signature_signer` | ORGANISATION, SESSION | oui | non |
| `begin_client_compliance_document_upload` | ORGANISATION, SESSION | oui | non |
| `capture_verified_baseline` | ORGANISATION, SESSION | oui | non |
| `compare_quotes` | ORGANISATION, SESSION | non | non |
| `complete_mission_checklist_item` | ORGANISATION, SESSION | oui | non |
| `complete_published_client_diagnostic_v1` | ORGANISATION, SESSION | oui | non |
| `configure_customer_box_v1` | ORGANISATION, SESSION | oui | non |
| `configure_yousign_signer_v1` | ORGANISATION, SESSION | oui | non |
| `confirm_my_dsr_scope_v1` | ORGANISATION, SESSION | oui | non |
| `confirm_my_processing_restriction_scope_v1` | ORGANISATION, SESSION | oui | non |
| `confirm_notification_email_consent` | ORGANISATION, SESSION | oui | non |
| `confirm_provider_receipt_declaration_v1` | ORGANISATION, SESSION | oui | non |
| `count_client_request_results` | ORGANISATION, SESSION | non | non |
| `create_amendment_signature_envelope` | ORGANISATION, SESSION | oui | non |
| `create_anomaly_solution_set` | ORGANISATION, SESSION | oui | non |
| `create_client_prepared_mission_v1` | ORGANISATION, SESSION | oui | non |
| `create_client_subscription_upgrade_quote_v1` | ORGANISATION, SESSION | oui | non |
| `create_mission` | ORGANISATION, SESSION | non | non |
| `create_or_request_organization` | ORGANISATION, SESSION | oui | non |
| `create_quote_revision` | ORGANISATION, SESSION | oui | non |
| `create_signature_envelope` | ORGANISATION, SESSION | oui | non |
| `decide_business_approval` | ORGANISATION, SESSION | oui | non |
| `decide_mission_milestone` | ORGANISATION, SESSION | oui | non |
| `decide_my_benefit_delivery_v1` | ORGANISATION, SESSION | oui | non |
| `dispute_provider_billing_line_v1` | ORGANISATION, SESSION | oui | non |
| `execute_signed_mission_amendment_v1` | ORGANISATION, SESSION | oui | non |
| `finalize_client_compliance_document_upload` | ORGANISATION, SESSION | oui | non |
| `franchise_invitation_activation_preview` | ORGANISATION, SESSION | non | non |
| `generate_contract` | ORGANISATION, SESSION | non | non |
| `generate_selected_quote_contract_v1` | ORGANISATION, SESSION | non | non |
| `get_client_benefit_rfq_context_v1` | ORGANISATION, SESSION | non | non |
| `get_client_catalog_service` | ORGANISATION, SESSION | non | non |
| `get_client_credit_pack_payment_status_v1` | ORGANISATION, SESSION | non | non |
| `get_client_dispute_open_context_v1` | ORGANISATION, SESSION | non | non |
| `get_client_mission_preparation_v1` | ORGANISATION, SESSION | non | non |
| `get_client_provider_receipts_v1` | ORGANISATION, SESSION | non | non |
| `get_client_subscription_historical_plan_projection` | ORGANISATION, SESSION | non | non |
| `get_client_subscription_payment_status_v1` | ORGANISATION, SESSION | non | non |
| `get_my_box_workspace_v1` | ORGANISATION, SESSION | non | non |
| `get_my_provider_legal_identity_v1` | ORGANISATION, SESSION | non | non |
| `get_organization_join_workspace_v1` | ORGANISATION, SESSION | non | non |
| `get_provider_delivery_command_receipt_v1` | ORGANISATION, SESSION | non | non |
| `get_selected_quote_contract_context_v1` | ORGANISATION, SESSION | non | non |
| `invite_provider_client_v1` | ORGANISATION, SESSION | oui | non |
| `link_my_franchise_application_organization` | ORGANISATION, SESSION | oui | non |
| `link_verified_client_document` | ORGANISATION, SESSION | oui | non |
| `list_client_approval_subjects_v1` | ORGANISATION, SESSION | non | non |
| `list_client_catalog_libraries` | ORGANISATION, SESSION | non | non |
| `list_client_document_page` | ORGANISATION, SESSION | non | non |
| `list_client_financial_page` | ORGANISATION, SESSION | non | non |
| `list_client_request_page` | ORGANISATION, SESSION | non | non |
| `list_client_solution_sets_page` | ORGANISATION, SESSION | non | non |
| `list_client_subscription_cycle_page_v1` | ORGANISATION, SESSION | non | non |
| `list_my_admin_consultation_proposals_v1` | ORGANISATION, SESSION | non | non |
| `list_my_admin_document_reuse_requests_v1` | ORGANISATION, SESSION | non | non |
| `list_my_anonymized_provider_feedback` | ORGANISATION, SESSION | non | non |
| `list_notification_center` | ORGANISATION, SESSION | non | non |
| `list_notification_center_page_v1` | ORGANISATION, SESSION | non | non |
| `list_provider_consultation_documents` | ORGANISATION, SESSION | non | non |
| `list_provider_entry_documents_v1` | ORGANISATION, SESSION | non | non |
| `list_provider_mission_assignment_options_v1` | ORGANISATION, SESSION | non | non |
| `list_provider_questionnaire_documents_v1` | ORGANISATION, SESSION | non | non |
| `list_provider_quote_attachment_choices_v1` | ORGANISATION, SESSION | non | non |
| `list_provider_quote_invitation_page_v1` | ORGANISATION, SESSION | non | non |
| `list_provider_quote_service_tax_policies_v1` | ORGANISATION, SESSION | non | non |
| `mark_notification_read` | ORGANISATION, SESSION | oui | non |
| `open_client_contract_dispute_v1` | ORGANISATION, SESSION | non | non |
| `open_franchise_network_invitation_v1` | ORGANISATION, SESSION | oui | non |
| `open_mission_dispute` | ORGANISATION, SESSION | oui | non |
| `open_provider_client_invitation_v1` | ORGANISATION, SESSION | oui | non |
| `prepare_client_subscription_upgrade_payment_v1` | ORGANISATION, SESSION | oui | non |
| `prepare_credit_pack_payment_capture_v1` | ORGANISATION, SESSION | oui | non |
| `prepare_credit_pack_payment_intent_v1` | ORGANISATION, SESSION | oui | non |
| `prepare_subscription_payment_capture` | ORGANISATION, SESSION | non | non |
| `prepare_subscription_payment_capture_v2` | ORGANISATION, SESSION | oui | non |
| `prepare_subscription_payment_intent_v1` | ORGANISATION, SESSION | non | non |
| `prepare_subscription_payment_intent_v2` | ORGANISATION, SESSION | non | non |
| `promote_public_diagnostic_intake` | ORGANISATION, SESSION | oui | non |
| `propose_business_approval_policy` | ORGANISATION, SESSION | oui | non |
| `propose_client_approval_policy_v1` | ORGANISATION, SESSION | oui | non |
| `provider_mission_query_access_v1` | ORGANISATION, SESSION | non | non |
| `publish_solution_bundle` | ORGANISATION, SESSION | oui | non |
| `ready_signature_envelope` | ORGANISATION, SESSION | oui | non |
| `record_contract_lifecycle_bundle_v41` | ORGANISATION, SESSION | oui | non |
| `record_marketing_consent` | ORGANISATION, SESSION | oui | non |
| `record_solution_decision` | ORGANISATION, SESSION | oui | non |
| `register_subscription_payment_intent` | ORGANISATION, SESSION | non | non |
| `reopen_provider_quote_for_identity_review_v1` | ORGANISATION, SESSION | oui | non |
| `request_additional_organization_role` | ORGANISATION, SESSION | oui | non |
| `request_benefit_refund_v1` | ORGANISATION, SESSION | oui | non |
| `request_business_approval` | ORGANISATION, SESSION | oui | non |
| `request_notification_email_consent` | ORGANISATION, SESSION | oui | non |
| `request_organization_join_v1` | ORGANISATION, SESSION | oui | non |
| `request_quote_revision` | ORGANISATION, SESSION | oui | non |
| `respond_admin_document_reuse_v1` | ORGANISATION, SESSION | oui | non |
| `respond_client_compliance_question` | ORGANISATION, SESSION | oui | non |
| `respond_selected_quote_identity_reconfirmation_v1` | ORGANISATION, SESSION | oui | non |
| `respond_to_rfq_invitation` | ORGANISATION, SESSION | oui | non |
| `resubmit_mission_milestone_v1` | ORGANISATION, SESSION | oui | non |
| `retry_notification_delivery` | ORGANISATION, SESSION | oui | non |
| `revalidate_provider_favorite` | ORGANISATION, SESSION | non | non |
| `revoke_client_document_binding` | ORGANISATION, SESSION | oui | non |
| `revoke_notification_email_consent` | ORGANISATION, SESSION | oui | non |
| `revoke_signature_signer_authority_v1` | ORGANISATION, SESSION | oui | non |
| `save_client_assistance` | ORGANISATION, SESSION | oui | non |
| `save_client_profile_draft` | ORGANISATION, SESSION | non | non |
| `save_prediagnostic_intake_v3` | ORGANISATION, SESSION | oui | non |
| `save_provider_legal_profile_v1` | ORGANISATION, SESSION | oui | non |
| `save_public_diagnostic_intake` | ORGANISATION, SESSION | oui | non |
| `save_public_domain_diagnostic_intake` | ORGANISATION, SESSION | oui | non |
| `save_public_need_intake` | ORGANISATION, SESSION | oui | non |
| `search_client_catalog_release` | ORGANISATION, SESSION | non | non |
| `set_client_solution_bookmark` | ORGANISATION, SESSION | oui | non |
| `set_customer_box_envelope_v1` | ORGANISATION, SESSION | oui | non |
| `set_notification_preference` | ORGANISATION, SESSION | oui | non |
| `set_provider_favorite` | ORGANISATION, SESSION | oui | non |
| `sign_and_activate_contract_amendment` | ORGANISATION, SESSION | non | non |
| `sign_contract` | ORGANISATION, SESSION | non | non |
| `simulate_franchise_invitation_acceptance` | ORGANISATION, SESSION | non | non |
| `submit_benchmark_contribution` | ORGANISATION, SESSION | oui | non |
| `submit_client_compliance` | ORGANISATION, SESSION | non | non |
| `submit_contract_amendment_for_signature` | ORGANISATION, SESSION | oui | non |
| `submit_contract_for_signature` | ORGANISATION, SESSION | oui | non |
| `submit_delivery` | ORGANISATION, SESSION | oui | non |
| `submit_mission_milestone` | ORGANISATION, SESSION | oui | non |
| `submit_mission_provider_feedback` | ORGANISATION, SESSION | oui | non |
| `submit_provider_legal_identity_v1` | ORGANISATION, SESSION | oui | non |
| `submit_provider_quote_with_identity_v1` | ORGANISATION, SESSION | oui | non |
| `submit_quote` | ORGANISATION, SESSION | non | non |
| `transition_diagnostic_opportunity` | ORGANISATION, SESSION | oui | non |
| `withdraw_client_assistance_consent` | ORGANISATION, SESSION | oui | non |

### SESSION (15)

| Fonction | Familles repérées | Écrit | anon |
|---|---|---|---|
| `accept_account_legal_consent_v1` | SESSION | oui | non |
| `acknowledge_my_dsr_response_file_v1` | SESSION | oui | non |
| `acknowledge_my_dsr_response_v1` | SESSION | oui | non |
| `acknowledge_my_dsr_restriction_v1` | SESSION | oui | non |
| `authorize_my_dsr_response_file_v1` | SESSION | oui | non |
| `confirm_registration_consent` | SESSION | oui | non |
| `decline_organization_invitation` | SESSION | oui | non |
| `get_my_dsr_response_files_v1` | SESSION | non | non |
| `get_my_legal_consent_v1` | SESSION | non | non |
| `get_provider_review_sla_v1` | SESSION | non | non |
| `list_my_sessions` | SESSION | non | non |
| `prepare_current_auth_request_v1` | SESSION | non | oui |
| `provider_review_due_at_v1` | SESSION | non | non |
| `record_referral_touchpoint` | SESSION | oui | non |
| `revoke_my_session` | SESSION | oui | non |

### AUCUN (3)

| Fonction | Familles repérées | Écrit | anon |
|---|---|---|---|
| `complete_diagnostic_session` | — | non | non |
| `get_prediagnostic_rules_v1` | — | non | oui |
| `get_public_subscription_plans` | — | non | oui |

