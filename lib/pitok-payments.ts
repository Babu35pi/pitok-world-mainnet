import { HttpError } from "./api";
import { approvePiPayment, completePiPayment, fetchPiPayment, type PiPayment, type PiUser } from "./pi-server";
import {
  completeProPayment,
  getProStatus,
  recordPaymentAttempt,
  recordTip,
  setPaymentStatus,
  videoExists,
} from "./pitok-db";
import { PITOK_PRO_AMOUNT, PITOK_PRO_PRODUCT, type ProStatus } from "./pitok-pro";
import { PITOK_TIP_AMOUNT, PITOK_TIP_PRODUCT } from "./pitok-tip";
import { isVideoId } from "./videos";

export type PaymentResponse = { status: "pending" | "cancelled" | "completed" } & Partial<ProStatus>;

type Settlement =
  | { status: "pending" }
  | { status: "cancelled" }
  | { status: "completed"; txid: string };

export async function reconcilePiPayment(user: PiUser, paymentId: string): Promise<PaymentResponse> {
  const payment = await fetchPiPayment(paymentId);
  if (payment.user_uid !== user.uid) {
    throw new HttpError(403, "This payment belongs to a different Pi account.");
  }

  switch (payment.metadata?.product) {
    case PITOK_PRO_PRODUCT:
      return reconcileProPayment(user.uid, paymentId, payment);
    case PITOK_TIP_PRODUCT:
      return reconcileTipPayment(user.uid, paymentId, payment);
    default:
      throw new HttpError(400, "This payment is not a PiTok purchase.");
  }
}

function assertAmount(payment: PiPayment, expectedAmount: number): void {
  if (payment.amount !== expectedAmount) {
    throw new HttpError(400, "This payment amount is not valid.");
  }
}

async function settleWithPi(paymentId: string, payment: PiPayment): Promise<Settlement> {
  if (payment.status.cancelled || payment.status.user_cancelled) {
    return { status: "cancelled" };
  }

  let current = payment;
  if (!current.status.developer_approved) {
    current = await approvePiPayment(paymentId);
  }
  if (!current.status.developer_completed && current.transaction?.txid) {
    current = await completePiPayment(paymentId, current.transaction.txid);
  }

  const txid = current.transaction?.txid;
  if (!current.status.developer_completed || !txid) {
    return { status: "pending" };
  }
  return { status: "completed", txid };
}

async function reconcileProPayment(piUid: string, paymentId: string, payment: PiPayment): Promise<PaymentResponse> {
  assertAmount(payment, PITOK_PRO_AMOUNT);
  await recordPaymentAttempt(paymentId, piUid, payment.amount);

  const outcome = await settleWithPi(paymentId, payment);
  if (outcome.status === "cancelled") {
    await setPaymentStatus(paymentId, "cancelled");
    return { status: "cancelled", ...(await getProStatus(piUid)) };
  }
  if (outcome.status === "pending") {
    return { status: "pending", ...(await getProStatus(piUid)) };
  }

  const proStatus = await completeProPayment(paymentId, outcome.txid);
  return { status: "completed", ...proStatus };
}

async function reconcileTipPayment(piUid: string, paymentId: string, payment: PiPayment): Promise<PaymentResponse> {
  assertAmount(payment, PITOK_TIP_AMOUNT);
  const videoId = payment.metadata?.videoId;
  if (!videoId || !isVideoId(videoId) || !(await videoExists(videoId))) {
    throw new HttpError(400, "This video is no longer available for tips.");
  }

  const outcome = await settleWithPi(paymentId, payment);
  if (outcome.status !== "completed") {
    return { status: outcome.status };
  }

  await recordTip({ paymentId, videoId, fromPiUid: piUid, amount: payment.amount });
  return { status: "completed" };
}
