import { postJson, requestJson } from "./http-client";
import { PITOK_PRO_AMOUNT, PITOK_PRO_DAYS, PITOK_PRO_PRODUCT, type ProStatus } from "./pitok-pro";
import { PITOK_TIP_AMOUNT, PITOK_TIP_PRODUCT } from "./pitok-tip";

export type PiProfile = ProStatus & {
  username: string;
  displayName: string | null;
  bio: string | null;
};

export type PiSession = PiProfile & { accessToken: string };

export type ProfileDetails = { displayName: string | null; bio: string | null };

export type PaymentResult = {
  status: "pending" | "cancelled" | "completed";
  isPro?: boolean;
  proUntil?: string | null;
};

type PiAuthResult = {
  accessToken: string;
  user: { uid: string; username: string };
};

type PiPaymentDraft = {
  amount: number;
  memo: string;
  metadata: { product: string; videoId?: string };
};

type PiPaymentCallbacks = {
  onReadyForServerApproval: (paymentId: string) => void;
  onReadyForServerCompletion: (paymentId: string, txid: string) => void;
  onCancel: (paymentId: string) => void;
  onError: (error: Error) => void;
};

type PiSdk = {
  init: (config: { version: string; sandbox: boolean }) => void;
  authenticate: (
    scopes: string[],
    onIncompletePaymentFound: (payment: { identifier: string }) => void,
  ) => Promise<PiAuthResult>;
  createPayment: (payment: PiPaymentDraft, callbacks: PiPaymentCallbacks) => void;
};

export class PaymentCancelledError extends Error {
  constructor() {
    super("Payment cancelled");
    this.name = "PaymentCancelledError";
  }
}

function getPiSdk(): PiSdk {
  const Pi = (window as unknown as { Pi?: PiSdk }).Pi;
  if (!Pi) {
    throw new Error("Open this in the Pi Browser app.");
  }
  return Pi;
}

export function initPiSdk(): void {
  (window as unknown as { Pi?: PiSdk }).Pi?.init({ version: "2.0", sandbox: false });
}

function reconcilePayment(accessToken: string, paymentId: string): Promise<PaymentResult> {
  return postJson<PaymentResult>("/api/payments", { accessToken, paymentId });
}

export async function connectPi(): Promise<PiSession> {
  const incompletePaymentIds: string[] = [];
  const { accessToken } = await getPiSdk().authenticate(["username", "payments"], (payment) => {
    incompletePaymentIds.push(payment.identifier);
  });

  let profile = await postJson<PiProfile>("/api/me", { accessToken });
  for (const paymentId of incompletePaymentIds) {
    // A stale payment from an earlier session must not block login.
    const resumed = await reconcilePayment(accessToken, paymentId).catch(() => null);
    if (resumed?.status === "completed" && typeof resumed.isPro === "boolean") {
      profile = { ...profile, isPro: resumed.isPro, proUntil: resumed.proUntil ?? null };
    }
  }

  return { ...profile, accessToken };
}

function payWithPi(accessToken: string, draft: PiPaymentDraft): Promise<PaymentResult> {
  return new Promise((resolve, reject) => {
    const settle = (paymentId: string) =>
      reconcilePayment(accessToken, paymentId)
        .then((result) => {
          if (result.status === "completed") {
            resolve(result);
          } else if (result.status === "cancelled") {
            reject(new PaymentCancelledError());
          }
        })
        .catch(reject);

    getPiSdk().createPayment(draft, {
      onReadyForServerApproval: (paymentId) => void settle(paymentId),
      onReadyForServerCompletion: (paymentId) => void settle(paymentId),
      onCancel: () => reject(new PaymentCancelledError()),
      onError: (error) => reject(error),
    });
  });
}

export function payForPro(accessToken: string): Promise<PaymentResult> {
  return payWithPi(accessToken, {
    amount: PITOK_PRO_AMOUNT,
    memo: `Pitok Pro: ${PITOK_PRO_DAYS} days`,
    metadata: { product: PITOK_PRO_PRODUCT },
  });
}

export function tipVideo(accessToken: string, videoId: string): Promise<PaymentResult> {
  return payWithPi(accessToken, {
    amount: PITOK_TIP_AMOUNT,
    memo: "PiTok video tip",
    metadata: { product: PITOK_TIP_PRODUCT, videoId },
  });
}

export function updateProfile(accessToken: string, details: ProfileDetails): Promise<ProfileDetails> {
  return requestJson<ProfileDetails>("PATCH", "/api/me", { accessToken, ...details });
}
