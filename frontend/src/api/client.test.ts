import { describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { apiClient, setUnauthorizedHandler, TOKEN_KEY } from "./client";
import { extractApiError } from "./errors";
import { server } from "../test/server";

describe("apiClient 401 handling", () => {
  it("clears the token and notifies the app when an authenticated call returns 401", async () => {
    server.use(http.get("*/api/v1/projects", () => HttpResponse.json({ detail: "Invalid or expired token" }, { status: 401 })));
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    localStorage.setItem(TOKEN_KEY, "stale");

    await expect(apiClient.get("/projects")).rejects.toBeDefined();

    expect(handler).toHaveBeenCalledOnce();
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    setUnauthorizedHandler(null);
  });

  it("leaves the session and the handler alone when the login call itself returns 401", async () => {
    server.use(http.post("*/api/v1/auth/login", () => HttpResponse.json({ detail: "nope" }, { status: 401 })));
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    localStorage.setItem(TOKEN_KEY, "still-here");

    await expect(apiClient.post("/auth/login", {})).rejects.toBeDefined();

    expect(handler).not.toHaveBeenCalled();
    expect(localStorage.getItem(TOKEN_KEY)).toBe("still-here");
    setUnauthorizedHandler(null);
  });

  it("attaches the bearer token to requests", async () => {
    let seen: string | null = null;
    server.use(http.get("*/api/v1/ping", ({ request }) => {
      seen = request.headers.get("authorization");
      return HttpResponse.json({});
    }));
    localStorage.setItem(TOKEN_KEY, "abc");

    await apiClient.get("/ping");

    expect(seen).toBe("Bearer abc");
  });
});

describe("extractApiError", () => {
  async function failWith(status: number, body: unknown) {
    server.use(http.get("*/api/v1/boom", () => HttpResponse.json(body as Record<string, unknown>, { status })));
    return apiClient.get("/boom").catch((e) => e);
  }

  it("uses a string detail as is", async () => {
    expect(extractApiError(await failWith(409, { detail: "Username already exists" }), "x")).toBe("Username already exists");
  });

  it("joins FastAPI validation messages", async () => {
    const err = await failWith(422, { detail: [{ msg: "too short" }, { msg: "bad" }] });
    expect(extractApiError(err, "x")).toBe("too short; bad");
  });

  it("falls back for non-API errors", () => {
    expect(extractApiError(new Error("boom"), "Something failed")).toBe("Something failed");
  });
});
