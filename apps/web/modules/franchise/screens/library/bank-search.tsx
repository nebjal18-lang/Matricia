"use client";
import { useState,useTransition } from "react";
import { searchFranchiseBank,type BankItem } from "./bank-search-actions";
export function CatalogBankSearch({ franchiseId, kind, ar, onResults }: { franchiseId: string; kind: "QUESTION" | "RULE"; ar: boolean; onResults: (items: BankItem[]) => void }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  function load(next: number) {
    start(async () => {
      try {
        const result = await searchFranchiseBank({ franchiseId, kind, search, page: next });
        if (result.status === "error") {
          setFailed(true);
          return;
        }
        setFailed(false);
        setPage(result.page);
        setTotal(result.total);
        onResults(result.items);
      } catch {
        setFailed(true);
      }
    });
  }
  const label = kind === "QUESTION" ? (ar ? "بحث في بنك الأسئلة" : "Chercher dans la banque de questions") : ar ? "بحث في القواعد" : "Chercher une règle";
  const pages = total === null ? 1 : Math.max(1, Math.ceil(total / 25));
  return (
    <div>
      <div className="ws-search" role="search">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            load(1);
          }}
          maxLength={120}
          placeholder={label}
          aria-label={label}
        />
        <button type="button" disabled={pending} onClick={() => load(1)} className="client-ghost-link">
          {pending ? (ar ? "جارٍ البحث…" : "Recherche…") : ar ? "بحث" : "Rechercher"}
        </button>
      </div>
      {!failed && total !== null ? (
        <div className="workspace-pager">
          <span role="status">
            {ar ? `عدد النتائج: ${total}` : `${total} résultat${total > 1 ? "s" : ""}`}
            {pages > 1 ? (ar ? ` · الصفحة ${page} من ${pages}` : ` · page ${page} sur ${pages}`) : ""}
          </span>
          {page > 1 ? (
            <button type="button" disabled={pending} onClick={() => load(page - 1)}>
              {ar ? "السابق" : "Précédent"}
            </button>
          ) : null}
          {page < pages ? (
            <button type="button" disabled={pending} onClick={() => load(page + 1)}>
              {ar ? "التالي" : "Suivant"}
            </button>
          ) : null}
        </div>
      ) : null}
      {failed ? (
        <p role="alert">{ar ? "تعذر تحميل البنك. حاولوا مجدداً؛ تم الاحتفاظ بالعناصر المحددة." : "Le chargement a échoué. Réessayez ; vos choix sont conservés."}</p>
      ) : null}
    </div>
  );
}
