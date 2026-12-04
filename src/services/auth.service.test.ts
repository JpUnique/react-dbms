import { beforeEach, describe, expect, it, vi } from "vitest";

const { api, auth, ApiError } = vi.hoisted(() => {
  class MockApiError extends Error {
    constructor(message: string, readonly status: number) {
      super(message);
    }
  }

  return {
    api: {
      get: vi.fn(),
      put: vi.fn(),
    },
    auth: {
      getToken: vi.fn(),
      clearToken: vi.fn(),
    },
    ApiError: MockApiError,
  };
});

vi.mock("./api", () => ({ api, auth, ApiError }));

import { authService } from "./auth.service";

describe("authService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("persists profile updates through the self-service endpoint", async () => {
    const user = { id: "u1", name: "Updated Name", email: "user@example.com" };
    api.put.mockResolvedValue({ user });

    await expect(authService.updateProfile({ name: "Updated Name" })).resolves.toEqual(user);
    expect(api.put).toHaveBeenCalledWith("/users/me", { name: "Updated Name" });
  });

  it("preserves the token when current-user lookup fails temporarily", async () => {
    auth.getToken.mockReturnValue("access-token");
    api.get.mockRejectedValue(new TypeError("Network unavailable"));

    await expect(authService.getCurrentUser()).rejects.toThrow("Network unavailable");
    expect(auth.clearToken).not.toHaveBeenCalled();
  });

  it("clears the token when the current-user lookup is unauthorized", async () => {
    auth.getToken.mockReturnValue("expired-token");
    api.get.mockRejectedValue(new ApiError("Unauthorized", 401));

    await expect(authService.getCurrentUser()).resolves.toBeNull();
    expect(auth.clearToken).toHaveBeenCalledOnce();
  });
});
