import { request, type APIRequestContext } from "@playwright/test";
import { API_URL } from "./env";

export interface Session {
  token: string;
  mustChangePassword: boolean;
}

export interface TestUser {
  id: number;
  username: string;
  password: string;
  token: string;
}

async function expectOk(response: Awaited<ReturnType<APIRequestContext["post"]>>, what: string): Promise<void> {
  if (!response.ok()) {
    throw new Error(`${what} failed: ${response.status()} ${await response.text()}`);
  }
}

export async function newApiContext(token?: string): Promise<APIRequestContext> {
  return request.newContext({
    baseURL: `${API_URL}/`,
    extraHTTPHeaders: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

/** Returns null for rejected credentials so callers can probe (e.g. "already changed?"). */
export async function tryLogin(api: APIRequestContext, username: string, password: string): Promise<Session | null> {
  const response = await api.post("auth/login", { data: { username, password } });
  if (response.status() === 401) return null;
  await expectOk(response, `login as ${username}`);
  const body = await response.json();
  return { token: body.access_token, mustChangePassword: body.must_change_password };
}

export async function changePassword(token: string, current: string, next: string): Promise<string> {
  const api = await newApiContext(token);
  try {
    const response = await api.post("auth/change-password", {
      data: { current_password: current, new_password: next },
    });
    await expectOk(response, "change-password");
    return (await response.json()).access_token;
  } finally {
    await api.dispose();
  }
}

/** Admin API: creates an account and returns it with its one-time temporary password. */
export async function createUserAsAdmin(
  adminToken: string,
  username: string,
): Promise<{ id: number; username: string; temporaryPassword: string }> {
  const api = await newApiContext(adminToken);
  try {
    const response = await api.post("admin/users", { data: { username, is_admin: false } });
    await expectOk(response, `create user ${username}`);
    const body = await response.json();
    return { id: body.id, username: body.username, temporaryPassword: body.temporary_password };
  } finally {
    await api.dispose();
  }
}

/** Creates a user, logs in with the temporary password and completes the forced password change. */
export async function provisionUser(adminToken: string, username: string, password: string): Promise<TestUser> {
  const created = await createUserAsAdmin(adminToken, username);
  const api = await newApiContext();
  try {
    const session = await tryLogin(api, username, created.temporaryPassword);
    if (!session) throw new Error(`temporary password for ${username} was rejected`);
    const token = session.mustChangePassword
      ? await changePassword(session.token, created.temporaryPassword, password)
      : session.token;
    return { id: created.id, username, password, token };
  } finally {
    await api.dispose();
  }
}

/** Thin typed wrappers over the REST API, used to arrange test data. IDs always come from responses. */
export class UserApi {
  private constructor(private readonly api: APIRequestContext) {}

  static async forToken(token: string): Promise<UserApi> {
    return new UserApi(await newApiContext(token));
  }

  dispose(): Promise<void> {
    return this.api.dispose();
  }

  private async create<T>(path: string, data: object): Promise<T> {
    const response = await this.api.post(path, { data });
    await expectOk(response, `POST ${path}`);
    return (await response.json()) as T;
  }

  createProject(data: { name: string; objective: string }): Promise<{ id: string }> {
    return this.create("projects", data);
  }

  createAction(data: { description: string; project_ids?: string[]; tags?: string[] }): Promise<{ id: string }> {
    return this.create("actions", data);
  }

  createNote(data: { details: string; tags?: string[]; reference_ids?: string[] }): Promise<{ id: string }> {
    return this.create("notes", data);
  }

  createInbox(content: string): Promise<{ id: string }> {
    return this.create("inbox", { content });
  }

  async get(path: string) {
    return this.api.get(path);
  }
}
