import { afterEach, describe, expect, it, vi } from "vitest";

describe("authenticated blob requests", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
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

  it("uses the page's host when a production build has no API URL", async () => {
    vi.stubEnv("DEV", false);
    vi.stubEnv("VITE_API_URL", "");
    vi.stubGlobal("window", {
      location: { hostname: "192.0.2.10", pathname: "/", protocol: "http:" },
    });
    vi.stubGlobal("localStorage", { getItem: () => null, removeItem: vi.fn() });
    const fetchMock = vi.fn().mockResolvedValue(new Response("ok"));
    vi.stubGlobal("fetch", fetchMock);

    const { api } = await import("./api");
    await api.getBlob("/documents/doc-1/stream");

    expect(fetchMock.mock.calls[0][0]).toBe(
      "http://192.0.2.10:4000/dbms/v1/documents/doc-1/stream",
    );
  });
});
