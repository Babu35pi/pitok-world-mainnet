import { PITOK_PRO_AMOUNT, PITOK_PRO_DAYS, PITOK_PRO_PRODUCT, type ProStatus } from "./pitok-pro";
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
  metadata: { product: string };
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

type ReconciledPayment = ProStatus & {
  status: "pending" | "cancelled" | "completed";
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
    throw new Error("Open this in Pi Browser app!");
  }
  return Pi;
}

export function initPiSdk(): void {
  (window as unknown as { Pi?: PiSdk }).Pi?.init({ version: "2.0", sandbox: false });
}

export async function connectPi(): Promise<{ session: PiSession; status: ProStatus }> {
  const incompletePaymentIds: string[] = [];
  const { accessToken } = await getPiSdk().authenticate(["username", "payments"], (payment) => {
    incompletePaymentIds.push(payment.identifier);
  });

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

export function payForPro(accessToken: string): Promise<ProStatus> {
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

    getPiSdk().createPayment(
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
