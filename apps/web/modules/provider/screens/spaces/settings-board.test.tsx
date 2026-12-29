import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({ default: ({ children, href, ...props }: React.ComponentPropsWithoutRef<"a"> & { href: string }) => <a href={href} {...props}>{children}</a> }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/app/[locale]/notifications/actions", () => ({ saveNotificationPreference: vi.fn() }));
vi.mock("@/app/[locale]/notifications/messages", () => ({
  getNotificationMessages: () => ({
    mandatory: "Critique",
    preferences: "Préférences",
  }),
}));

import { ProviderSettingsBoard } from "./settings-board";

describe("ProviderSettingsBoard", () => {
  it("renvoie la disponibilité vers Services et disponibilité, sans la dupliquer", () => {
    const html = renderToStaticMarkup(
      <ProviderSettingsBoard
        locale="fr"
        query=""
        notifications={{
          organizationId: "00000000-0000-4000-8000-000000000001",
          organizationName: "Demo",
          canViewDeliveryOperations: false,
          categories: [{ code: "MISSION_ALERT", label: "Missions", mandatory: false }],
          preferences: [],
          notifications: [],
          templates: [],
        }}
      />,
    );
    expect(html).toContain("Disponibilité et zones");
    expect(html).toContain('href="/fr/sous-traitant/services"');
    expect(html).not.toContain("Modifier les zones");
    expect(html).toContain("Notifications");
    expect(html).not.toContain("provider-profile-rail");
  });

  it("signale des notifications indisponibles", () => {
    const html = renderToStaticMarkup(
      <ProviderSettingsBoard
        locale="fr"
        query="?organizationId=00000000-0000-4000-8000-000000000001"
        notifications={null}
        notificationsUnavailable
      />,
    );
    expect(html).toContain("préférences de notification n’ont pas pu être chargées");
    expect(html).not.toContain("Chargement temporairement indisponible");
  });
});
