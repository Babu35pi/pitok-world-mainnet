export const PITOK_PRO_SERVICE_ID = "595";
export const PITOK_PRO_PRICE = "2 Test-Pi / month";
export const PITOK_PRO_TRIAL = "7-day free trial";

const PRO_STORAGE_KEY = "pitok_pro_subscription";
const PI_AUTH_SCOPES = ["username", "payments", "wallet_address"];

type PiSubscriptionApi = {
  subscribe: (
    subscriberAddress: string,
    serviceId: string,
    autoRenew: boolean,
    periods: number,
  ) => Promise<unknown>;
};

type PiSdk = {
  authenticate: (
    scopes: string[],
    onIncompletePaymentFound: (payment: unknown) => void,
  ) => Promise<{ user: { uid: string; username: string } }>;
  getUserWalletAddresses: () => Promise<{ wallets: { publicKey: string }[] }>;
  SmartContract?: { Subscription?: PiSubscriptionApi };
};

export type PiSession = {
  username: string;
  walletAddress: string;
};

function getPiSdk(): PiSdk | undefined {
  return (window as unknown as { Pi?: PiSdk }).Pi;
}

export async function authenticatePi(): Promise<PiSession> {
  const Pi = getPiSdk();
  if (!Pi) {
    throw new Error("Open this in Pi Browser app!");
  }

  const { user } = await Pi.authenticate(PI_AUTH_SCOPES, (payment) => {
    console.log("Incomplete payment:", payment);
  });
  const { wallets } = await Pi.getUserWalletAddresses();
  const walletAddress = wallets[0]?.publicKey;
  if (!walletAddress) {
    throw new Error("No Pi wallet found for this account.");
  }

  return { username: user.username, walletAddress };
}

export async function subscribeToPitokPro(walletAddress: string): Promise<void> {
  const subscription = getPiSdk()?.SmartContract?.Subscription;
  if (!subscription) {
    throw new Error("Subscriptions are not available in this Pi Browser version. Please update Pi Browser.");
  }

  await subscription.subscribe(walletAddress, PITOK_PRO_SERVICE_ID, true, 1);
}

export function isUserCancellation(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /cancel|reject/i.test(message);
}

export function readProStatus(): boolean {
  try {
    const raw = window.localStorage.getItem(PRO_STORAGE_KEY);
    if (!raw) return false;
    const stored = JSON.parse(raw) as { serviceId?: unknown };
    return stored.serviceId === PITOK_PRO_SERVICE_ID;
  } catch (error) {
    console.warn("Could not read Pitok Pro status:", error);
    return false;
  }
}

export function saveProStatus(): void {
  try {
    window.localStorage.setItem(
      PRO_STORAGE_KEY,
      JSON.stringify({ serviceId: PITOK_PRO_SERVICE_ID, activatedAt: new Date().toISOString() }),
    );
  } catch (error) {
    console.warn("Could not save Pitok Pro status:", error);
  }
}
