import { directionFor,type Locale } from "@/modules/shared/lib/i18n/locale";

type Sentence = readonly [title: string, detail: string];
const SENTENCES: Record<"session" | "denied" | "missing" | "scanning" | "unavailable", Record<Locale, Sentence>> = {
  session: {
    fr: ["Votre session est terminée", "Reconnectez-vous, puis ouvrez de nouveau le document."],
    ar: ["انتهت جلستكم", "أعيدوا تسجيل الدخول ثم افتحوا الوثيقة من جديد."],
  },
  denied: {
    fr: ["Ce document ne vous est pas ouvert", "Vos droits actuels ne permettent pas de le lire, ou il a expiré."],
    ar: ["هذه الوثيقة غير متاحة لكم", "لا تسمح صلاحياتكم الحالية بقراءتها، أو انتهت صلاحيتها."],
  },
  missing: {
    fr: ["Ce document n’a pas de fichier", "La fiche existe, mais aucun fichier lisible n’y est rattaché. Demandez un nouveau dépôt."],
    ar: ["لا يوجد ملف لهذه الوثيقة", "السجل موجود لكن لا يرتبط به أي ملف مقروء. اطلبوا إيداعاً جديداً."],
  },
  scanning: {
    fr: ["Ce fichier est en cours d’analyse", "Il s’ouvrira dès que l’analyse de sécurité sera terminée."],
    ar: ["هذا الملف قيد الفحص", "سيُفتح فور انتهاء الفحص الأمني."],
  },
  unavailable: {
    fr: ["Le fichier est indisponible pour le moment", "Réessayez dans quelques minutes. Si le problème dure, contactez le support."],
    ar: ["الملف غير متاح حالياً", "أعيدوا المحاولة بعد بضع دقائق. إذا استمرت المشكلة فاتصلوا بالدعم."],
  },
};
const HEADERS = { "cache-control": "no-store, private", "referrer-policy": "no-referrer", "x-content-type-options": "nosniff" } as const;

function sentenceKey(status: number): keyof typeof SENTENCES {
  if (status === 401) return "session";
  if (status === 403) return "denied";
  if (status === 409) return "scanning";
  return status === 400 || status === 404 ? "missing" : "unavailable";
}

/** The page the link came from tells the language; the address of a file does not carry one. */
function localeOf(request: Request): Locale {
  try {
    return /^\/ar(?:\/|$)/u.test(new URL(request.headers.get("referer") ?? "").pathname) ? "ar" : "fr";
  } catch {
    return request.headers.get("accept-language")?.trim().toLowerCase().startsWith("ar") ? "ar" : "fr";
  }
}

/**
 * A file that cannot be served. A program receives the code; a person who followed a link receives a sentence
 * in both languages instead of raw JSON. The status is the same for both.
 */
export function documentFailure(request: Request, code: string, status: number): Response {
  if (!request.headers.get("accept")?.includes("text/html")) return Response.json({ code }, { status, headers: HEADERS });
  const first = localeOf(request);
  const sentences = SENTENCES[sentenceKey(status)];
  const block = (locale: Locale, heading: "h1" | "h2") => `<section lang="${locale}" dir="${directionFor(locale)}"><${heading}>${sentences[locale][0]}</${heading}><p>${sentences[locale][1]}</p><p><a href="/${locale}/tableau-de-bord">${locale === "ar" ? "العودة إلى Matricia" : "Revenir à Matricia"}</a></p></section>`;
  const body = `<!doctype html><html lang="${first}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${sentences[first][0]} · Matricia</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#faf8f4;color:#1a1446;font:16px/1.6 system-ui,sans-serif}main{max-width:36rem;margin:1rem;padding:2rem;border:1px solid #e4def2;border-radius:18px;background:#fff}h1{margin:0;font-size:1.5rem}h2{margin:0;font-size:1.1rem}section+section{margin-top:1.5rem;padding-top:1.5rem;border-top:1px solid #e4def2}a{display:inline-block;padding:.7rem 0;color:#4527c4;font-weight:600}</style></head><body><main>${block(first, "h1")}${block(first === "ar" ? "fr" : "ar", "h2")}</main></body></html>`;
  return new Response(body, { status, headers: { ...HEADERS, "content-type": "text/html; charset=utf-8" } });
}
