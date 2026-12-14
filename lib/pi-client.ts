import { CREATOR_PRODUCT_PRICES, PITOK_PRO_AMOUNT, PITOK_PRO_DAYS, PITOK_PRO_PRODUCT, type CreatorProduct, type ProStatus } from "./pitok-pro";
import { postJson } from "./videos-client";

export type PiSession = {
  accessToken: string;
  username: string;
};

type PiAuthResult = {
  accessToken: string;
  user: { uid: string; username: string };
};

type PiPaymentDraft = {
  amount: number;
  memo: string;
  metadata: { product: string; videoId?: string; tipAmount?: number };
};

type PiPaymentCallbacks = {
  onReadyForServerApproval: (paymentId: string) => void;
  onReadyForServerCompletion: (paymentId: string, txid: string) => void;
  onCancel: (paymentId: string) => void;
  onError: (error: Error) => void;
};

type PiSdk = {
  init: (config: { version: string; sandbox: boolean }) => void | Promise<void>;
  authenticate: (
    scopes: string[],
    onIncompletePaymentFound: (payment: { identifier: string }) => void,
  ) => Promise<PiAuthResult>;
  createPayment: (payment: PiPaymentDraft, callbacks: PiPaymentCallbacks) => void;
};

type ReconciledPayment = ProStatus & {
  status: "pending" | "cancelled" | "completed";
};

export class PaymentCancelledError extends Error {
  constructor() {
    super("Payment cancelled");
    this.name = "PaymentCancelledError";
  }
}

const initializedPiSdks = new WeakMap<object, Promise<void>>();

function getPiSdk(): PiSdk {
  const Pi = (window as unknown as { Pi?: PiSdk }).Pi;
  if (!Pi) {
    throw new Error("Open in Pi Browser to connect");
  }
  return Pi;
}

export function isPiBrowser(): boolean {
  return typeof navigator !== "undefined" && /PiBrowser/i.test(navigator.userAgent);
}

async function waitForPiSdk(timeoutMs = 5_000): Promise<PiSdk | null> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const Pi = (window as unknown as { Pi?: PiSdk }).Pi;
    if (Pi) return Pi;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return (window as unknown as { Pi?: PiSdk }).Pi ?? null;
}

export async function initPiSdk(): Promise<boolean> {
  if (!isPiBrowser()) return false;
  const Pi = await waitForPiSdk();
  if (!Pi) return false;

  let initialization = initializedPiSdks.get(Pi);
  if (!initialization) {
    initialization = Promise.resolve().then(() => Pi.init({ version: "2.0", sandbox: process.env.NODE_ENV !== "production" }));
    initializedPiSdks.set(Pi, initialization);
    void initialization.catch(() => {
      if (initializedPiSdks.get(Pi) === initialization) initializedPiSdks.delete(Pi);
    });
  }
  await initialization;
  return true;
}

async function getInitializedPiSdk(): Promise<PiSdk> {
  if (!await initPiSdk()) throw new Error("Pi SDK is unavailable. Open in Pi Browser and try again.");
  return getPiSdk();
}

export async function connectPi(): Promise<{ session: PiSession; status: ProStatus }> {
  if (!isPiBrowser()) throw new Error("Open in Pi Browser to connect");

  const incompletePaymentIds: string[] = [];
  const Pi = await getInitializedPiSdk();

  let authTimeout: ReturnType<typeof setTimeout> | undefined;
  const { accessToken } = await Promise.race([
    Pi.authenticate(["username", "payments"], (payment) => {
      incompletePaymentIds.push(payment.identifier);
    }),
    new Promise<never>((_, reject) => {
      authTimeout = setTimeout(() => reject(new Error("Pi sign-in timed out. Tap to try again.")), 30_000);
    }),
  ]).finally(() => {
    if (authTimeout) clearTimeout(authTimeout);
  });
  if (!accessToken) throw new Error("Pi sign-in did not return an access token. Please try again.");

  const profile = await postJson<ProStatus & { username: string }>("/api/me", { accessToken });
  let status: ProStatus = { isPro: profile.isPro, proUntil: profile.proUntil };
  for (const paymentId of incompletePaymentIds) {
    const resumed = await reconcilePayment(accessToken, paymentId);
    if (resumed.isPro) status = { isPro: resumed.isPro, proUntil: resumed.proUntil };
  }

  return { session: { accessToken, username: profile.username }, status };
}

function reconcilePayment(accessToken: string, paymentId: string): Promise<ReconciledPayment> {
  return postJson<ReconciledPayment>("/api/pro/payments", { accessToken, paymentId });
}

export type CreatorPaymentResult = {
  status: "pending" | "cancelled" | "completed";
  creatorAmount?: number;
  platformFee?: number;
};

export async function payForCreator(accessToken: string, videoId: string, product: CreatorProduct, amount: number = CREATOR_PRODUCT_PRICES[product]): Promise<CreatorPaymentResult> {
  const Pi = await getInitializedPiSdk();
  return new Promise((resolve, reject) => {
    const settle = (paymentId: string) =>
      postJson<CreatorPaymentResult>("/api/creator/payments", { accessToken, paymentId })
        .then((result) => {
          if (result.status === "completed") resolve(result);
          else if (result.status === "cancelled") reject(new PaymentCancelledError());
        })
        .catch(reject);

    Pi.createPayment(
      {
        amount,
        memo: product === "tip" ? "PiTok creator tip" : product === "download" ? "PiTok video download" : "PiTok featured placement for 24 hours",
        metadata: { product, videoId, ...(product === "tip" ? { tipAmount: amount } : {}) },
      },
      {
        onReadyForServerApproval: (paymentId) => void settle(paymentId),
        onReadyForServerCompletion: (paymentId) => void settle(paymentId),
        onCancel: () => reject(new PaymentCancelledError()),
        onError: (error) => reject(error),
      },
    );
  });
}

export async function payForPro(accessToken: string): Promise<ProStatus> {
  const Pi = await getInitializedPiSdk();
  return new Promise((resolve, reject) => {
    const settle = (paymentId: string) =>
      reconcilePayment(accessToken, paymentId)
        .then((result) => {
          if (result.status === "completed") {
            resolve({ isPro: result.isPro, proUntil: result.proUntil });
          } else if (result.status === "cancelled") {
            reject(new PaymentCancelledError());
          }
        })
        .catch(reject);

    Pi.createPayment(
      {
        amount: PITOK_PRO_AMOUNT,
        memo: `Pitok Pro: ${PITOK_PRO_DAYS} days`,
        metadata: { product: PITOK_PRO_PRODUCT },
      },
      {
        onReadyForServerApproval: (paymentId) => void settle(paymentId),
        onReadyForServerCompletion: (paymentId) => void settle(paymentId),
        onCancel: () => reject(new PaymentCancelledError()),
        onError: (error) => reject(error),
      },
    );
  });
}
