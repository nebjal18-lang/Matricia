import { z } from "zod";

const criteriaSchema = z.object({ acceptance_criteria: z.array(z.object({ key: z.string(), label_fr: z.string(), label_ar: z.string() })) });

export function AmendmentScope({ reason, scope, deliverables, locale }: { reason?: string; scope?: Record<string, unknown>; deliverables?: Array<Record<string, unknown>>; locale: "fr" | "ar" }) {
  const ar = locale === "ar";
  const operation = (value: unknown) =>
    value === "ADD" ? (ar ? "إضافة" : "Ajout") : value === "REMOVE" ? (ar ? "سحب مقترح" : "Retrait proposé") : ar ? "استبدال مقترح" : "Remplacement proposé";
  return (
    <div className="client-stack">
      {reason ? <section><h4>{ar ? "سبب الملحق" : "Motif de l’avenant"}</h4><p className="whitespace-pre-wrap">{reason}</p></section> : null}
      {typeof scope?.description === "string" ? <section><h4>{ar ? "النطاق المقترح" : "Périmètre proposé"}</h4><p className="whitespace-pre-wrap">{scope.description}</p></section> : null}
      {deliverables?.length ? (
        <section>
          <h4>{ar ? "النتائج ومعايير الاستلام" : "Livrables et critères de réception"}</h4>
          <ul className="ws-lines ws-lines--list">
            {deliverables.map((item, index) => {
              const details = criteriaSchema.safeParse(item.details);
              return (
                <li key={index}>
                  <div>
                    <strong className="whitespace-pre-wrap">{String(item[ar ? "label_ar" : "label_fr"] ?? item.item_key ?? "")}</strong>
                    {details.success ? (
                      <ul>{details.data.acceptance_criteria.map((criterion) => <li key={criterion.key} className="whitespace-pre-wrap">{ar ? criterion.label_ar : criterion.label_fr}</li>)}</ul>
                    ) : <small>{ar ? "لا توجد معايير استلام مفصلة مسجلة لهذا البند." : "Aucun critère de réception détaillé enregistré pour cet élément."}</small>}
                  </div>
                  <span className="client-status-chip" data-tone={item.operation === "ADD" ? "mint" : "peach"}>{operation(item.operation)}</span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
