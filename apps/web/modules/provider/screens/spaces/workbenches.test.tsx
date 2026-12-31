import { renderToStaticMarkup } from "react-dom/server";
import { describe,expect,it } from "vitest";
import { CompanySecurityWorkbench,MissionDeliveryWorkbench,ProviderOutOfScope } from "./workbenches";
import { ConsultationDetailWorkbench } from "@/modules/provider/screens/devis/consultation-detail";
import { QuoteEditorWorkbench } from "@/modules/provider/screens/devis/quote-editor";
import { InvoiceSettlementWorkbench } from "@/modules/provider/screens/facturation/invoice-settlement";
import type { ProviderQuoteDashboard } from "@/modules/provider/data/quotes/model";

const uid = (value: number) => `${String(value).padStart(8, "0")}-1111-4111-8111-111111111111`;
type Invitation = ProviderQuoteDashboard["invitations"][number];
const request: Invitation = {
  id: uid(1), status: "ACCEPTED", rowVersion: 1, rfqId: uid(2), deadline: "2027-01-01T12:00:00.000Z", requestId: uid(3), description: "Rénovation lot CVC", regionCode: "RABAT", currency: "MAD", taxCategoryCode: null,
  quote: { id: uid(4), status: "DRAFT", currentVersionId: uid(5), versionNumber: 2, currency: "MAD", subtotalMinor: "175050", taxMinor: "35010", totalMinor: "210060" },
};
const mission = { id: uid(6), contractId: uid(7), signedScopePending: false, scopeReconciliationRequired: false, status: "IN_PROGRESS", startedAt: null, completedAt: null, contract: null, contractVersionId: uid(8), milestones: [{ id: uid(9), key: "A", title: "Livraison du rapport", status: "PENDING", dueAt: "2026-10-05T12:00:00Z", rowVersion: 1 }], checklistItems: [], deliverables: [] } as never;

describe("provider nested workbenches 09-15", () => {
  it("keeps unavailable team, sessions and security distinct from empty and verified states",()=>{
    const html=renderToStaticMarkup(<CompanySecurityWorkbench locale="fr" query="" membersUnavailable sessionsUnavailable securityUnavailable />);
    expect(html).toContain("Chargement de l’équipe indisponible");expect(html).toContain("Chargement des sessions indisponible");expect(html).toContain("État de protection du compte indisponible");expect(html).not.toContain("Aucun membre visible");expect(html).not.toContain("Aucune session");
  });
  it("shows the declared sector, or a link to fill it in, never a bare dash", () => {
    const filled = renderToStaticMarkup(<CompanySecurityWorkbench locale="fr" query="" organizationName="Studio Atlas" legal={{ legalName: "Studio Atlas SARL", sector: "Bâtiment", activity: "Maçonnerie" }} />);
    expect(filled).toContain("Studio Atlas SARL");
    expect(filled).toContain("Bâtiment");
    expect(filled).toContain("Maçonnerie");
    const empty = renderToStaticMarkup(<CompanySecurityWorkbench locale="fr" query="" organizationName="Studio Atlas" legal={{ legalName: "Studio Atlas SARL", sector: null, activity: null }} />);
    expect(empty).toContain("Renseignez votre secteur d’activité");
    expect(empty).toContain('href="/fr/sous-traitant/identite"');
  });
  it("compose les écrans de détail sans exemple illustratif ni devis concurrent", () => {
    const html = [
      renderToStaticMarkup(<ConsultationDetailWorkbench locale="fr" query="" consultationId="cr1" />),
      renderToStaticMarkup(<QuoteEditorWorkbench locale="fr" query="" invitation={request} quotePanel={<p>formulaire</p>} history={[]} />),
      renderToStaticMarkup(<MissionDeliveryWorkbench locale="fr" query="" mission={mission} missionsPanel={<p>travail</p>} />),
      renderToStaticMarkup(<CompanySecurityWorkbench locale="fr" query="" organizationName="Studio Atlas" />),
    ].join("\n");
    expect(html).toContain("Rien à faire sur cette demande");
    expect(html).toContain("Aucun devis d’un autre sous-traitant n’est visible");
    expect(html).toContain("Aucun montant d’un autre sous-traitant n’est visible");
    expect(html).toMatch(/2[.\s]100,60/u);
    expect(html).toContain(`/fr/sous-traitant/devis/${request.quote!.id}/apercu`);
    expect(html).toContain("Prochaine action");
    expect(html).toContain("Livraison du rapport");
    expect(html).toContain("Protection de mon compte");
    expect(html).not.toMatch(/exemple illustratif/i);
    expect(html).not.toMatch(/TODO:|FIXME:|\bTBD\b/);
    expect(html).not.toContain("TVA (20 %)");
  });

  it("ne montre l’historique du devis que s’il y a quelque chose à comparer", () => {
    const version = (id: number, number: number) => ({ id: uid(id), version: number, createdAt: "2026-11-02T12:00:00Z", changeReason: `Motif ${number}`, contentHash: "a".repeat(64) });
    const render = (history: ReturnType<typeof version>[], showHistory = false) => renderToStaticMarkup(<QuoteEditorWorkbench locale="fr" query="" invitation={request} quotePanel={null} history={history as never} showHistory={showHistory} />);
    expect(render([version(10, 1)])).not.toContain("Motif 1");
    expect(render([version(10, 1)], true)).toContain("Motif 1");
    const two = render([version(11, 2), version(10, 1)]);
    expect(two).toContain("Historique des versions (2)");
    expect(two).not.toContain("a".repeat(64));
  });

  it("expose un état FR/AR et un refus de périmètre sans redirection vide", () => {
    const ar = renderToStaticMarkup(<ConsultationDetailWorkbench locale="ar" query="" consultationId="cr1" />);
    const scope = renderToStaticMarkup(<ProviderOutOfScope locale="fr" query="" />);
    expect(ar).toMatch(/[\u0600-\u06ff]/u);
    expect(ar).toContain("لا يظهر أي عرض لمقدم خدمة آخر");
    expect(scope).toContain("n’est pas dans votre périmètre autorisé");
    expect(scope).toContain("Aucun devis concurrent");
  });

  it("affiche les pièces RFQ partagées et refuse les documents de qualification du prestataire", () => {
    const invitation = {
      id: "11111111-1111-4111-8111-111111111111",
      status: "INVITED" as const,
      rowVersion: 1,
      rfqId: "22222222-2222-4222-8222-222222222222",
      deadline: "2027-01-01T12:00:00.000Z",
      requestId: "33333333-3333-4333-8333-333333333333",
      description: "Rénovation lot CVC",
      regionCode: "RABAT",
      currency: "MAD",
      taxCategoryCode: null,
      quote: null,
      pack: {
        objective: "Mettre à niveau le CVC",
        scope: ["Lot CVC"],
        deliverables: ["Devis détaillé"],
        constraints: ["Horaires scolaires"],
        documents: [
          { id: "55555555-5555-4555-8555-555555555555", title: "Cahier des charges", type: "PDF", size: "2,4 Mo" },
          { title: "Note interne sans fichier" },
        ],
      },
    };
    const withPack = renderToStaticMarkup(<ConsultationDetailWorkbench locale="fr" query="" consultationId={invitation.id} invitation={invitation} />);
    expect(withPack).toContain("Cahier des charges");
    expect(withPack).toContain("2,4 Mo");
    expect(withPack).toContain("Mettre à niveau le CVC");
    expect(withPack).toContain(`/api/provider/consultations/${invitation.id}/documents/55555555-5555-4555-8555-555555555555`);
    expect(withPack).toContain(`/sous-traitant/messages?rfq=${invitation.rfqId}`);
    expect(withPack).toContain("client-feed-download");
    expect(withPack).toContain("Télécharger");
    expect(withPack).not.toContain("Extrait d’immatriculation");
    expect(withPack.match(/client-feed-download/g)?.length).toBe(1);
    const empty = renderToStaticMarkup(<ConsultationDetailWorkbench locale="fr" query="" consultationId={invitation.id} invitation={{ ...invitation, pack: { objective: null, scope: [], deliverables: [], constraints: [], documents: [] } }} />);
    expect(empty).toContain("Aucun document n’a encore été partagé");
    expect(empty).not.toContain("Extrait d’immatriculation");
    expect(empty).not.toContain("Attestation fiscale");

    const open = renderToStaticMarkup(<ConsultationDetailWorkbench locale="fr" query="" consultationId={invitation.id} invitation={invitation} />);
    expect(open).toContain("Rien à faire sur cette demande");
    expect(open).not.toContain("data-state=\"done\"");
    const submitted = renderToStaticMarkup(
      <ConsultationDetailWorkbench
        locale="fr"
        query=""
        consultationId={invitation.id}
        invitation={{ ...invitation, status: "ACCEPTED", quote: { id: "77777777-7777-4777-8777-777777777777", status: "SUBMITTED", currentVersionId: null, versionNumber: 1, currency: "MAD", subtotalMinor: "100", taxMinor: "20", totalMinor: "120" } }}
       
      />,
    );
    expect(submitted).toContain("Votre devis est envoyé");
    expect(submitted.match(/data-state="done"/g)?.length).toBe(1);
    expect(submitted.match(/data-state="current"/g)?.length).toBe(1);
  });

  it("propose la décision tant que l’invitation attend une réponse", () => {
    const html = renderToStaticMarkup(<ConsultationDetailWorkbench locale="fr" query="" consultationId={request.id} invitation={{ ...request, status: "VIEWED", quote: null }} canManage decisionIdentity={{ decision: uid(20), correlation: uid(21) }} />);
    expect(html).toContain("Voulez-vous répondre à cette demande ?");
    expect(html).toContain('name="decision"');
    expect(html).not.toContain("Préparer mon devis");
  });

  it("affiche une facture réelle, ce qu’il reste à payer et le formulaire de cette facture", () => {
    const invoice = { id: uid(12), number: "F-2026-01", currency: "MAD", totalMinor: "1250", paidMinor: "0", outstandingMinor: "1250", creditedMinor: "0", paymentStatus: "OPEN", dueOn: "2026-10-01" };
    const html = renderToStaticMarkup(<InvoiceSettlementWorkbench locale="fr" query="" invoice={invoice} dossier={null} paymentForm={<form data-pay="true" />} />);
    expect(html).toContain("F-2026-01");
    expect(html).toContain("12,50");
    expect(html).toContain("data-pay");
    expect(html).toContain("Le détail de cette facture est indisponible");
    expect(html).not.toContain("Télécharger");
    const settled = renderToStaticMarkup(<InvoiceSettlementWorkbench locale="fr" query="" invoice={{ ...invoice, paidMinor: "1250", outstandingMinor: "0", paymentStatus: "PAID" }} dossier={null} paymentForm={null} />);
    expect(settled).toContain("Rien à payer");
    expect(settled).not.toContain("data-pay");
  });

  it.each(["fr", "ar"] as const)("traduit l’état du devis et garde les mots du client en %s", (locale) => {
    const html = renderToStaticMarkup(<ConsultationDetailWorkbench locale={locale} query="" consultationId={request.id} invitation={{ ...request, description: "SELECTED saisi librement par le client", quote: { ...request.quote!, status: "SELECTED" }, pack: { objective: "SELECTED saisi librement par le client", scope: [], deliverables: [], constraints: [], documents: [] } }} />);
    expect(html).toContain(locale === "ar" ? "مختار" : "Sélectionné");
    expect(html.match(/\bSELECTED\b/gu)).toHaveLength(1);
  });
});
