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
  expiresAt: string;
  status: "quote_only";
};

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  createdAt: string;
};

export type DeliveryAddress = {
  id: string;
  label: "Home" | "Work" | "Other";
  recipient: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
  landmark: string;
  isDefault: boolean;
};

export type AccountProfile = {
  user: AuthUser;
  addresses: DeliveryAddress[];
};

export type AuthProviders = { google: boolean };

export type AccountCartLine = {
  productId: string;
  size: string;
  quantity: number;
  custom?: { fit: "straight" | "relaxed" | "wide"; price: number };
};

export type AccountStore = {
  cart: AccountCartLine[];
  favorites: string[];
};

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
    credentials: "include",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const payload = await response.json() as { error?: { message?: string } };
    throw new Error(payload.error?.message ?? "We couldn’t prepare a quote. Please try again.");
  }

  const payload = (await response.json()) as { data: CustomOrderQuote };
  return payload.data;
}

async function requestAuth<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(init.body !== undefined && init.body !== null ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new Error("We couldn’t reach KORA just now. Please try again in a moment.");
  }

  const payload = await response.json().catch(() => null) as {
    data?: T;
    error?: { message?: string } | string;
    message?: string;
  } | null;

  if (!response.ok) {
    const message = typeof payload?.error === "object" ? payload.error?.message : payload?.message;
    throw new Error(message ?? "Something went wrong. Please try again.");
  }

  return payload?.data as T;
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

export async function getAccountProfile() {
  return requestAuth<AccountProfile>("/api/v1/auth/profile");
}

export async function updateAccountProfile(input: {
  name: string;
  phone: string;
  addresses: DeliveryAddress[];
}) {
  return requestAuth<AccountProfile>("/api/v1/auth/profile", {
    method: "PUT",
    body: JSON.stringify(input),
  });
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

export async function signUp(input: { name: string; email: string; phone: string; password: string }) {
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

export async function getAccountStore() {
  return requestAuth<AccountStore>("/api/v1/store", { method: "GET" });
}

export async function addAccountCartLine(input: Omit<AccountCartLine, "quantity">) {
  return requestAuth<{ line: AccountCartLine }>("/api/v1/store/cart", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function adjustAccountCartLine(input: Pick<AccountCartLine, "productId" | "size"> & { delta: -1 | 1; custom?: AccountCartLine["custom"] }) {
  return requestAuth<{ line: AccountCartLine | null }>("/api/v1/store/cart/adjust", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function setAccountSavedItem(productId: string, saved: boolean) {
  return requestAuth<{ productId: string; saved: boolean }>(`/api/v1/store/saved/${encodeURIComponent(productId)}`, {
    method: saved ? "PUT" : "DELETE",
  });
}

export async function requestNewsletterSignup(email: string) {
  return requestAuth<{ received: boolean }>("/api/v1/newsletter/signups", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export type CheckoutEstimate = {
  items: { productId: string; name: string; size: string; quantity: number; unitPricePaise: number }[];
  subtotalPaise: number;
  shippingPaise: number;
  taxPaise: number;
  taxIncluded: boolean;
  totalPaise: number;
  currency: "INR";
  previewOnly?: boolean;
  couponCode?: string;
  couponPercentOff?: number;
  discountPaise: number;
  paymentMode: "razorpay_test" | "unavailable";
};

export type CheckoutAddress = Omit<DeliveryAddress, "id" | "isDefault">;
export type CheckoutOrder = {
  id: string;
  orderNumber: string;
  status: "pending_payment" | "test_paid" | "demo_order" | "paid" | "payment_failed" | "stock_review" | "cancelled";
  paymentStatus: "pending" | "test_captured" | "demo_completed" | "captured" | "failed" | "not_applicable";
  paymentMode: "test" | "demo";
  items: CheckoutEstimate["items"];
  address: DeliveryAddress;
  subtotalPaise: number;
  shippingPaise: number;
  taxPaise: number;
  taxIncluded: boolean;
  totalPaise: number;
  couponCode?: string;
  discountPaise: number;
  couponPercentOff?: number;
  currency: "INR";
  createdAt: string;
};

export type RazorpayCheckoutOrder = {
  mode: "razorpay_test";
  orderId: string;
  orderNumber: string;
  razorpayOrderId: string;
  amountPaise: number;
  currency: "INR";
  keyId: string;
  customer: { name: string; email: string; contact: string };
};

export type CheckoutStartResult = RazorpayCheckoutOrder;

export function getCheckoutEstimate(pincode: string, couponCode?: string) {
  return requestAuth<CheckoutEstimate>("/api/v1/checkout/estimate", { method: "POST", body: JSON.stringify({ pincode, ...(couponCode ? { couponCode } : {}) }) });
}

export function saveCheckoutAddress(address: CheckoutAddress) {
  return requestAuth<{ saved: boolean; address: DeliveryAddress }>("/api/v1/checkout/address", { method: "POST", body: JSON.stringify(address) });
}

export function createCheckoutOrder(address: CheckoutAddress, couponCode?: string) {
  return requestAuth<CheckoutStartResult>("/api/v1/checkout/orders", { method: "POST", body: JSON.stringify({ address, ...(couponCode ? { couponCode } : {}) }) });
}

export function verifyCheckoutPayment(input: { orderId: string; razorpayPaymentId: string; razorpaySignature: string }) {
  return requestAuth<{ order: CheckoutOrder; message?: string }>("/api/v1/checkout/verify", { method: "POST", body: JSON.stringify(input) });
}

export function markCheckoutPaymentFailed(orderId: string) {
  return requestAuth<{ updated: boolean }>("/api/v1/checkout/payment-failed", { method: "POST", body: JSON.stringify({ orderId }) });
}

export function getAccountOrders() {
  return requestAuth<{ orders: CheckoutOrder[] }>("/api/v1/checkout/orders", { method: "GET" });
}

export function cancelAccountOrder(orderId: string) {
  return requestAuth<{ order: CheckoutOrder }>(`/api/v1/checkout/orders/${encodeURIComponent(orderId)}/cancel`, { method: "POST" });
}

export type OperationsProduct = {
  productId: string;
  name: string;
  category: "Jeans" | "Trousers" | "Chinos" | "Shorts";
  description: string;
  pricePaise: number;
  variants: { size: string; stock: number }[];
  supplier: string;
  qualityStatus: "pending" | "approved" | "rejected";
  qualityNotes: string;
};

export type OperationsDiscount = {
  code: string;
  percentOff: number;
  firstOrderOnly: boolean;
  oncePerCustomer: boolean;
  maxRedemptions: number | null;
  startsAt: string | null;
  endsAt: string | null;
  enabled: boolean;
};

export type AdminOverview = {
  products: OperationsProduct[];
  discounts: OperationsDiscount[];
  quotes: { quoteId: string; fit: CustomOrderQuote["fit"]; measurements: CustomOrderQuote["measurements"]; customer: { name: string; email: string } | null; createdAt: string; expiresAt: string; pricePaise: number }[];
};

export function getAdminOverview() {
  return requestAuth<AdminOverview>("/api/v1/admin/overview");
}

export function saveOperationsProduct(product: OperationsProduct) {
  return requestAuth<{ saved: boolean }>(`/api/v1/admin/products/${encodeURIComponent(product.productId)}`, {
    method: "PUT", body: JSON.stringify(product),
  });
}

export function saveOperationsDiscount(discount: OperationsDiscount) {
  return requestAuth<{ saved: boolean }>(`/api/v1/admin/discounts/${encodeURIComponent(discount.code)}`, {
    method: "PUT", body: JSON.stringify(discount),
  });
}
