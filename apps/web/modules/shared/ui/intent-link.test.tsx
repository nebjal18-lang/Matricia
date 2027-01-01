import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const received = vi.hoisted(() => [] as { prefetch?: unknown }[]);
vi.mock("next/link", () => ({
  default: ({ prefetch, children, href }: { prefetch?: unknown; children: React.ReactNode; href: string }) => {
    received.push({ prefetch });
    return <a href={href}>{children}</a>;
  },
}));

import IntentLink from "./intent-link";

describe("IntentLink", () => {
  it("prepares nothing while the person has not pointed at the link", () => {
    received.length = 0;
    expect(renderToStaticMarkup(<IntentLink href="/fr/client/demandes">Demandes</IntentLink>)).toBe('<a href="/fr/client/demandes">Demandes</a>');
    expect(received).toEqual([{ prefetch: false }]);
  });

  it("keeps an explicit choice of the page", () => {
    received.length = 0;
    renderToStaticMarkup(<IntentLink href="/fr/client/demandes" prefetch>Demandes</IntentLink>);
    expect(received).toEqual([{ prefetch: true }]);
  });
});
