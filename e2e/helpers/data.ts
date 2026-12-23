export const PASSWORD = "app-e2e-pass";

export const USERS = {
  member: { id: 9601, login: "app_member" },
  manager: { id: 9602, login: "app_manager" },
  fin: { id: 9603, login: "app_fin" },
  other: { id: 9604, login: null },
} as const;

export type UserKey = keyof typeof USERS;

export const API = process.env.E2E_API_URL ?? "http://api/api/debug/3";

export const RACES = { open: 9701, expired: 9702, cancelled: 9703, training: 9704, camp: 9705 } as const;

export type RaceKey = keyof typeof RACES;

export const raceName = (key: RaceKey) => `App E2E ${key}`;

export const PAYMENTS = { a: 9801, b: 9802, withNote: 9803, other: 9804 } as const;
