import { HttpError } from "./api";

const PI_API_BASE = "https://api.minepi.com/v2";

export type PiUser = {
  uid: string;
  username: string;
};

export type PiPayment = {
  identifier: string;
  user_uid: string;
  amount: number;
  metadata?: { product?: string; videoId?: string; tipAmount?: number } | null;
  status: {
    developer_approved: boolean;
    transaction_verified: boolean;
    developer_completed: boolean;
    cancelled: boolean;
    user_cancelled: boolean;
  };
  transaction: { txid: string; verified: boolean } | null;
};

export async function verifyPiAccessToken(accessToken: string): Promise<PiUser> {
  let response: Response;
  try {
    response = await fetch(`${PI_API_BASE}/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
  } catch {
    throw new HttpError(504, "Pi sign-in could not be verified right now. Please try again.");
  }
  if (!response.ok) {
    throw new HttpError(401, "Your Pi session expired. Connect Pi again.");
  }

  const me = (await response.json()) as { uid?: unknown; username?: unknown };
  if (typeof me.uid !== "string" || typeof me.username !== "string") {
    throw new HttpError(401, "Your Pi session could not be verified. Connect Pi again.");
  }
  return { uid: me.uid, username: me.username };
}

async function piRequest<T>(path: string, options: { method?: "GET" | "POST"; body?: unknown } = {}): Promise<T> {
  const apiKey = process.env.PI_API_KEY;
  if (!apiKey) {
    throw new Error("PI_API_KEY is not set.");
  }

  let response: Response;
  try {
    response = await fetch(`${PI_API_BASE}${path}`, {
      method: options.method ?? "GET",
      headers: {
        Authorization: `Key ${apiKey}`,
        ...(options.body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
  } catch {
    throw new HttpError(504, "Pi payment service is temporarily unavailable. Please retry.");
  }
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 300);
    throw new Error(`Pi API ${path} failed with ${response.status}: ${detail}`);
  }
  return (await response.json()) as T;
}

export function fetchPiPayment(paymentId: string): Promise<PiPayment> {
  return piRequest<PiPayment>(`/payments/${encodeURIComponent(paymentId)}`);
}

export function approvePiPayment(paymentId: string): Promise<PiPayment> {
  return piRequest<PiPayment>(`/payments/${encodeURIComponent(paymentId)}/approve`, { method: "POST" });
}

export function completePiPayment(paymentId: string, txid: string): Promise<PiPayment> {
  return piRequest<PiPayment>(`/payments/${encodeURIComponent(paymentId)}/complete`, {
    method: "POST",
    body: { txid },
  });
}

export function hasVerifiedPiTransaction(payment: PiPayment): boolean {
  return payment.status?.transaction_verified === true
    && payment.transaction?.verified === true
    && typeof payment.transaction.txid === "string"
    && payment.transaction.txid.trim().length > 0
    && payment.transaction.txid.length <= 256;
}

export async function reconcilePiPayment(
  paymentId: string,
  initialPayment: PiPayment,
  validate: (payment: PiPayment) => void,
): Promise<PiPayment> {
  let payment = initialPayment;
  validate(payment);
  if (payment.status.cancelled || payment.status.user_cancelled) return payment;

  if (!payment.status.developer_approved) {
    try {
      await approvePiPayment(paymentId);
    } catch (approvalError) {
      payment = await fetchPiPayment(paymentId);
      validate(payment);
      if (!payment.status.developer_approved) throw approvalError;
    }
  }

  payment = await fetchPiPayment(paymentId);
  validate(payment);
  if (payment.status.cancelled || payment.status.user_cancelled || !payment.status.developer_approved) return payment;
  if (!hasVerifiedPiTransaction(payment)) return payment;

  if (!payment.status.developer_completed) {
    try {
      await completePiPayment(paymentId, payment.transaction!.txid);
    } catch (completionError) {
      payment = await fetchPiPayment(paymentId);
      validate(payment);
      if (!payment.status.developer_completed) throw completionError;
    }
  }

  payment = await fetchPiPayment(paymentId);
  validate(payment);
  return payment;
}
