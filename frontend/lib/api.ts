import type { Fit, FitGuide, Product } from "@/lib/catalog";

export type CatalogData = {
  fits: Fit[];
  fitGuides: FitGuide[];
  products: Product[];
};

type CatalogResponse = {
  data: CatalogData;
};

export type CustomOrderQuote = {
  quoteId: string;
  fit: "straight" | "relaxed" | "wide";
  measurements: {
    waist: number;
    seat: number;
    thigh: number;
    inseam: number;
  };
  adjustments?: {
    seat: number;
    thigh: number;
    rise: number;
    length: number;
  };
  price: number;
  currency: "INR";
  leadTimeBusinessDays: { min: number; max: number };
  status: "quote_only";
};

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  createdAt: string;
};

export type AuthProviders = { google: boolean };

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export async function fetchCatalog(signal?: AbortSignal): Promise<CatalogData> {
  const response = await fetch(`${API_BASE_URL}/api/v1/catalog`, {
    signal,
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new Error(`Catalog request failed with ${response.status}`);
  }

  const payload = (await response.json()) as CatalogResponse;
  return payload.data;
}

export async function requestCustomOrderQuote(input: {
  fit: CustomOrderQuote["fit"];
  measurements: CustomOrderQuote["measurements"];
  adjustments?: NonNullable<CustomOrderQuote["adjustments"]>;
}): Promise<CustomOrderQuote> {
  const response = await fetch(`${API_BASE_URL}/api/v1/custom-orders/quote`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw new Error(`Quote request failed with ${response.status}`);
  }

  const payload = (await response.json()) as { data: CustomOrderQuote };
  return payload.data;
}

async function requestAuth<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...init.headers,
    },
  });

  const payload = (await response.json()) as { data?: T; error?: { message?: string } };

  if (!response.ok) {
    throw new Error(payload.error?.message ?? "Something went wrong. Please try again.");
  }

  return payload.data as T;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const response = await fetch(`${API_BASE_URL}/api/v1/auth/me`, {
    credentials: "include",
    headers: { Accept: "application/json" },
  });

  if (!response.ok) return null;
  const payload = (await response.json()) as { data: { user: AuthUser | null } };
  return payload.data.user;
}

export async function getAuthProviders(): Promise<AuthProviders> {
  const response = await fetch(`${API_BASE_URL}/api/v1/auth/providers`, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) return { google: false };
  const payload = (await response.json()) as { data: AuthProviders };
  return payload.data;
}

export function getGoogleAuthUrl(returnTo = "/") {
  const url = new URL(`${API_BASE_URL}/api/v1/auth/google`);
  url.searchParams.set("returnTo", returnTo);
  return url.toString();
}

export async function signUp(input: { name: string; email: string; password: string }) {
  const payload = await requestAuth<{ user: AuthUser }>("/api/v1/auth/signup", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return payload.user;
}

export async function logIn(input: { email: string; password: string }) {
  const payload = await requestAuth<{ user: AuthUser }>("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return payload.user;
}

export async function logOut() {
  await requestAuth<{ loggedOut: boolean }>("/api/v1/auth/logout", {
    method: "POST",
    body: JSON.stringify({}),
  });
}
