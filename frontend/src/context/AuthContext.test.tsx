import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Navigate, Outlet } from "react-router-dom";
import { parseJwtPayload, useAuth } from "./AuthContext";
import { fakeToken, renderWithProviders } from "../test/render";
import { TOKEN_KEY } from "../api/client";

function WhoAmI() {
  const { user, logout } = useAuth();
  return (
    <div>
      <span data-testid="who">{user ? `${user.username}:${user.is_admin}` : "anonymous"}</span>
      <button onClick={logout}>Log out</button>
    </div>
  );
}

function RequireUser() {
  const { user } = useAuth();
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}

describe("AuthProvider", () => {
  it("restores the user from a stored, unexpired token", () => {
    localStorage.setItem(TOKEN_KEY, fakeToken({ username: "carol", is_admin: true, sub: "7" }));
    renderWithProviders(<WhoAmI />);
    expect(screen.getByTestId("who")).toHaveTextContent("carol:true");
  });

  it("ignores and removes an expired token", () => {
    localStorage.setItem(TOKEN_KEY, fakeToken({ exp: Math.floor(Date.now() / 1000) - 60 }));
    renderWithProviders(<WhoAmI />);
    expect(screen.getByTestId("who")).toHaveTextContent("anonymous");
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it("logout clears the token and routes to /login without a page reload", async () => {
    localStorage.setItem(TOKEN_KEY, fakeToken());
    renderWithProviders(<WhoAmI />, { routes: [{ path: "/login", element: <div>login page</div> }] });

    await userEvent.setup().click(screen.getByRole("button", { name: "Log out" }));

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(screen.getByTestId("location")).toHaveTextContent("/login");
    expect(screen.getByText("login page")).toBeInTheDocument();
  });

  it("route guards send anonymous visitors to /login", () => {
    renderWithProviders(<div>secret</div>, {
      route: "/secret",
      routes: [
        { path: "/login", element: <div>login page</div> },
        { path: "/secret", element: <RequireUser /> },
      ],
    });
    expect(screen.getByText("login page")).toBeInTheDocument();
  });
});

describe("parseJwtPayload", () => {
  it("decodes url-safe base64 payloads", () => {
    expect(parseJwtPayload(fakeToken({ username: "zoë" }))?.username).toBe("zoë");
  });

  it("returns null for garbage", () => {
    expect(parseJwtPayload("not-a-token")).toBeNull();
  });
});
