import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProjectTimelineCard } from "./project-timeline-view";

const hrefs = { complete: "#complete-information", compare: "/fr/client/demandes/r/comparer", contracts: "/fr/client/contrats", missions: "/fr/client/missions", help: "/fr/client/litiges?organizationId=o" };

describe("ProjectTimelineCard", () => {
  it.each(["fr", "ar"] as const)("%s keeps a way to report a problem from the project", (locale) => {
    const html = renderToStaticMarkup(<ProjectTimelineCard status="QUOTES_RECEIVED" locale={locale} hrefs={{ ...hrefs, help: hrefs.help.replace("/fr/", `/${locale}/`) }} />);
    expect(html).toContain(`href="/${locale}/client/litiges?organizationId=o"`);
    expect(html).toContain(locale === "fr" ? "Signaler un problème" : "الإبلاغ عن مشكلة");
    expect(html).toContain('aria-current="step"');
  });
});
