import { describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import LoginPage from "./LoginPage";
import { server } from "../test/server";
import { fakeToken, renderWithProviders } from "../test/render";
import { TOKEN_KEY } from "../api/client";

const LOGIN_URL = "*/api/v1/auth/login";

async function signIn(username: string, password: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Username"), username);
  await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("LoginPage", () => {
  it("shows the server's error for a failed login instead of redirecting away", async () => {
    server.use(
      http.post(LOGIN_URL, () => HttpResponse.json({ detail: "Incorrect username or password" }, { status: 401 }))
    );
    renderWithProviders(<LoginPage />, { route: "/login" });

    await signIn("alice", "wrong-password");

    expect(await screen.findByRole("alert")).toHaveTextContent("Incorrect username or password");
    expect(screen.getByTestId("location")).toHaveTextContent("/login");
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it("shows the lock-out message when the account is throttled", async () => {
    server.use(
      http.post(LOGIN_URL, () => HttpResponse.json({ detail: "Too many failed login attempts. Try again later." }, { status: 429 }))
    );
    renderWithProviders(<LoginPage />, { route: "/login" });

    await signIn("alice", "whatever");

    expect(await screen.findByRole("alert")).toHaveTextContent("Too many failed login attempts");
  });

  it("stores the token and navigates home after a successful login", async () => {
    const token = fakeToken();
    server.use(
      http.post(LOGIN_URL, () => HttpResponse.json({ access_token: token, token_type: "bearer", must_change_password: false }))
    );
    renderWithProviders(<LoginPage />, {
      route: "/login",
      routes: [{ path: "/", element: <div>home</div> }],
    });

    await signIn("alice", "correct-password");

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/"));
    expect(localStorage.getItem(TOKEN_KEY)).toBe(token);
  });

  it("sends users who must change their password to the change-password page", async () => {
    server.use(
      http.post(LOGIN_URL, () =>
        HttpResponse.json({ access_token: fakeToken({ must_change_password: true }), token_type: "bearer", must_change_password: true })
      )
    );
    renderWithProviders(<LoginPage />, {
      route: "/login",
      routes: [{ path: "/change-password", element: <div>change it</div> }],
    });

    await signIn("fresh", "temporary");

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/change-password"));
  });
});
