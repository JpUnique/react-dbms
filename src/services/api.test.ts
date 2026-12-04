import { afterEach, describe, expect, it, vi } from "vitest";

describe("authenticated blob requests", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("sends the access token in the header, not the URL", async () => {
    vi.stubGlobal("window", {
      location: {
        hostname: "localhost",
        pathname: "/documents/doc-1",
        protocol: "http:",
        href: "",
      },
    });
    vi.stubGlobal("localStorage", {
      getItem: () => "access-token",
      removeItem: vi.fn(),
    });
    const fetchMock = vi.fn().mockResolvedValue(new Response("preview bytes"));
    vi.stubGlobal("fetch", fetchMock);

    const { api } = await import("./api");
    await api.getBlob("/documents/doc-1/stream");

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).not.toContain("access-token");
    expect(options.headers).toEqual({
      "Content-Type": "application/json",
      Authorization: "Bearer access-token",
    });
  });
});
