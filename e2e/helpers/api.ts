import { API, PASSWORD, USERS, type UserKey } from "./data";

export async function apiToken(club: string, user: UserKey): Promise<string> {
  const login = USERS[user].login;
  if (login === null) throw new Error(`user "${user}" has no account`);
  const response = await fetch(`${API}/${club}/system/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ username: login, password: PASSWORD, device_name: "app-e2e-check", app_version: "e2e" }),
  });
  if (!response.ok) throw new Error(`login ${club}/${login}: HTTP ${response.status}`);
  return (await response.json()).access_token;
}

export async function apiGet<T>(club: string, token: string, path: string): Promise<T> {
  const response = await fetch(`${API}/${club}${path}`, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } });
  if (!response.ok) throw new Error(`GET ${club}${path}: HTTP ${response.status}`);
  return (await response.json()) as T;
}
