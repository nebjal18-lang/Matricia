"use client";

/**
 * Dernier filet de sécurité : s'affiche si la mise en page racine elle-même échoue.
 * Elle remplace <html> et <body>, donc ne dépend d'aucune feuille de style ni d'aucune session.
 * Aucun détail technique n'est affiché.
 */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="fr" dir="ltr">
      <head>
        <title>Incident · حدث عطل | Matricia</title>
        <meta name="robots" content="noindex, nofollow" />
      </head>
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", color: "#0f2a43", background: "#ffffff" }}>
        <main style={{ maxWidth: "40rem", margin: "0 auto", padding: "4rem 1.5rem", display: "grid", gap: "2rem" }}>
          <section lang="fr" dir="ltr">
            <h1 style={{ fontSize: "1.5rem", margin: 0 }}>Un incident est survenu</h1>
            <p>Le service est momentanément indisponible. Vos données n’ont pas été modifiées.</p>
            <button type="button" onClick={() => reset()} style={{ padding: "0.6rem 1rem", fontWeight: 600, cursor: "pointer" }}>
              Réessayer
            </button>
          </section>
          <section lang="ar" dir="rtl">
            <h2 style={{ fontSize: "1.5rem", margin: 0 }}>حدث عطل</h2>
            <p>الخدمة غير متاحة مؤقتاً. لم يتم تعديل بياناتكم.</p>
            <button type="button" onClick={() => reset()} style={{ padding: "0.6rem 1rem", fontWeight: 600, cursor: "pointer" }}>
              إعادة المحاولة
            </button>
          </section>
        </main>
      </body>
    </html>
  );
}
