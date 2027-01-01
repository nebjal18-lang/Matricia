import { beforeEach,describe,expect,it,vi } from "vitest";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), rpc: vi.fn(), download: vi.fn(), from: vi.fn() }));
vi.mock("@/modules/shared/lib/supabase/server", () => ({ getSupabaseServerClient: async () => ({ auth: { getUser: mocks.getUser }, rpc: mocks.rpc }) }));
vi.mock("@/modules/shared/lib/supabase/admin", () => ({ getSupabaseAdminClient: () => ({ storage: { from: mocks.from } }) }));

import { GET } from "./route";

const documentId = "11111111-1111-4111-8111-111111111111";
const grant = { outcome: "CLIENT_DOCUMENT_AUTHORIZED", document_id: documentId, bucket: "client-compliance", object_path: "organisation/documents/0123456789abcdef.pdf", file_name: "registre é.pdf", mime_type: "application/pdf", size_bytes: 4 };
const call = (id = documentId) => GET(new Request("http://localhost/api/client/documents/x"), { params: Promise.resolve({ documentId: id }) });

describe("client document download", () => {
  beforeEach(() => {
    mocks.getUser.mockReset().mockResolvedValue({ data: { user: { id: "u" } } });
    mocks.rpc.mockReset().mockResolvedValue({ data: grant, error: null });
    mocks.download.mockReset().mockResolvedValue({ data: new Blob(["abcd"]), error: null });
    mocks.from.mockReset().mockReturnValue({ download: mocks.download });
  });

  it("refuses a bad identifier and a visitor before any authorisation or storage read", async () => {
    expect((await call("../secret")).status).toBe(400);
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    expect((await call()).status).toBe(401);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("never reads storage when the database refuses or is unreachable", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { code: "42501", message: "x" } }).mockResolvedValueOnce({ data: null, error: { code: "42501", message: "x" } }).mockResolvedValueOnce({ data: null, error: { code: "57014", message: "timeout" } });
    expect((await call()).status).toBe(403);
    expect((await call()).status).toBe(503);
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("lets a reviewer open the file through the audited grant only after the client rule refused", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { code: "42501", message: "CLIENT_DOCUMENT_DENIED" } }).mockResolvedValueOnce({ data: grant, error: null });
    expect((await call()).status).toBe(200);
    expect(mocks.rpc.mock.calls.map(([name]) => name)).toEqual(["authorize_client_bound_document", "authorize_admin_client_document_v1"]);
  });

  it.each([
    ["another document", { document_id: "22222222-2222-4222-8222-222222222222" }],
    ["another bucket", { bucket: "provider-documents" }],
    ["a path climbing out", { object_path: "organisation/../../0123456789abcdef.pdf" }],
    ["a script content type", { mime_type: "text/html" }],
    ["a name holding a path", { file_name: "a/b.pdf" }],
  ])("refuses an authorisation for %s", async (_label, change) => {
    mocks.rpc.mockResolvedValue({ data: { ...grant, ...change }, error: null });
    expect((await call()).status).toBe(403);
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("refuses a stored file whose size differs from the authorised one", async () => {
    mocks.download.mockResolvedValue({ data: new Blob(["abcdef"]), error: null });
    expect((await call()).status).toBe(503);
  });

  it("sends the file as a private attachment", async () => {
    const response = await call();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store, private");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("content-disposition")).toBe("attachment; filename=\"registre _.pdf\"; filename*=UTF-8''registre%20%C3%A9.pdf");
    expect(mocks.from).toHaveBeenCalledWith("client-compliance");
    expect(await response.text()).toBe("abcd");
  });
});
