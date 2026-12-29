import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FRANCHISE_ROUTE_BY_PAGE } from "./franchise-nav";
import { FRANCHISE_PAGE_GOALS, FranchiseEmptyState, FranchiseGoalBanner, FranchiseHowItWorks } from "./franchise-page-goal";

describe("franchise page goal frame", () => {
  it("states an objective in FR and AR for every franchise page", () => {
    for (const key of Object.keys(FRANCHISE_ROUTE_BY_PAGE) as Array<keyof typeof FRANCHISE_ROUTE_BY_PAGE>) {
      expect(FRANCHISE_PAGE_GOALS[key].fr.length).toBeGreaterThan(5);
      expect(FRANCHISE_PAGE_GOALS[key].ar.length).toBeGreaterThan(5);
    }
  });

  it("shows the status and one next action on a single strip, the objective only for screen readers", () => {
    const html = renderToStaticMarkup(<FranchiseGoalBanner locale="fr" active="network" status="2 sous-traitants actifs" nextAction={{ href: "/fr/franchise/fournisseurs/inviter", label: "Inviter un sous-traitant" }} />);
    expect(html).toContain("2 sous-traitants actifs");
    expect(html).toContain(`aria-label="Où vous en êtes : ${FRANCHISE_PAGE_GOALS.network.fr}"`);
    expect(html).not.toContain(">Objectif<");
    expect(html.match(/<a /g)).toHaveLength(1);
  });

  it("renders nothing when the page has neither status nor action", () => {
    expect(renderToStaticMarkup(<FranchiseGoalBanner locale="ar" active="home" />)).toBe("");
  });

  it("empty state gives a reason and an unblocking link; help is folded", () => {
    const empty = renderToStaticMarkup(<FranchiseEmptyState why="Aucun sous-traitant." unblock={{ href: "/x", label: "Inviter" }} />);
    expect(empty).toContain("Aucun sous-traitant.");
    expect(empty).toContain('href="/x"');
    expect(renderToStaticMarkup(<FranchiseHowItWorks locale="fr"><p>Aide</p></FranchiseHowItWorks>)).toContain("<details");
  });
});
