import { describe, expect, it, vi } from "vitest";
import { ensureDemoRegionalActor } from "./demo-regional-ensure";
import type { DemoRegionalActor } from "./demo-regional-directory";

const actor: DemoRegionalActor = {
  kind: "provider",
  persona: "provider",
  territoryCode: "TANGER_TETOUAN_AL_HOCEIMA",
  territoryNameFr: "Tanger",
  territoryNameAr: "طنجة",
  slot: "A",
  email: "demo.st.tanger-tetouan-al-hoceima.a@matricia.test",
  labelFr: "Prestataire démo",
  labelAr: "مقدم خدمات تجريبي",
};

describe("regional demo provisioning after an Auth creation race", () => {
  it("refuses to relabel a non-demo identity occupying the deterministic user ID", async () => {
    const updateUserById = vi.fn();
    const createUser = vi.fn();
    const rpc = vi.fn();
    const result = await ensureDemoRegionalActor({
      actor,
      admin: {
        auth: { admin: {
          getUserById: vi.fn().mockResolvedValue({
            data: { user: { id: "a4160000-0000-4000-8000-000000000010", email: actor.email, app_metadata: {} } },
            error: null,
          }),
          listUsers: vi.fn(),
          createUser,
          updateUserById,
        } },
        rpc,
      },
    });

    expect(result).toBeNull();
    expect(createUser).not.toHaveBeenCalled();
    expect(updateUserById).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([
    { matricia_demo: false, demo_persona: "provider", demo_territory: actor.territoryCode, demo_slot: actor.slot },
    { matricia_demo: true, demo_persona: "client", demo_territory: actor.territoryCode, demo_slot: actor.slot },
  ])("refuses to relabel an existing identity with metadata %j", async (app_metadata) => {
    const raced = { id: "a4160000-0000-4000-8000-000000000010", email: actor.email, app_metadata };
    const getUserById = vi.fn()
      .mockResolvedValueOnce({ data: { user: null }, error: null })
      .mockResolvedValueOnce({ data: { user: raced }, error: null });
    const updateUserById = vi.fn();
    const rpc = vi.fn();
    const result = await ensureDemoRegionalActor({
      actor,
      admin: {
        auth: { admin: {
          getUserById,
          listUsers: vi.fn().mockResolvedValue({ data: { users: [] }, error: null }),
          createUser: vi.fn().mockResolvedValue({ data: { user: null }, error: { message: "duplicate" } }),
          updateUserById,
        } },
        rpc,
      },
    });

    expect(result).toBeNull();
    expect(updateUserById).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });
});
