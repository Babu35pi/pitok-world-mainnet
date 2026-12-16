import { NextResponse } from "next/server";
import { HttpError, jsonError, readJsonBody, requireString } from "../../../../lib/api";
import {
  fetchPiPayment,
  hasVerifiedPiTransaction,
  reconcilePiPayment,
  verifyPiAccessToken,
  type PiPayment,
} from "../../../../lib/pi-server";
import {
  completeProPayment,
  getProStatus,
  recordPaymentAttempt,
  setPaymentStatus,
  upsertProfile,
} from "../../../../lib/pitok-db";
import { PITOK_PRO_AMOUNT, PITOK_PRO_PRODUCT } from "../../../../lib/pitok-pro";

function assertProPayment(payment: PiPayment, piUid: string, paymentId: string): void {
  if (payment.identifier !== paymentId) throw new HttpError(502, "Pi returned a different payment than requested.");
  if (payment.user_uid !== piUid) {
    throw new HttpError(403, "This payment belongs to a different Pi account.");
  }
  if (payment.metadata?.product !== PITOK_PRO_PRODUCT || payment.amount !== PITOK_PRO_AMOUNT) {
    throw new HttpError(400, "This payment is not a Pitok Pro purchase.");
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    const user = await verifyPiAccessToken(requireString(body, "accessToken", 4096));
    const paymentId = requireString(body, "paymentId", 128);

    await upsertProfile(user);
    const initialPayment = await fetchPiPayment(paymentId);
    assertProPayment(initialPayment, user.uid, paymentId);
    await recordPaymentAttempt(paymentId, user.uid, initialPayment.amount);

    if (initialPayment.status.cancelled || initialPayment.status.user_cancelled) {
      await setPaymentStatus(paymentId, "cancelled");
      return NextResponse.json({ status: "cancelled", ...(await getProStatus(user.uid)) });
    }

    const payment = await reconcilePiPayment(paymentId, initialPayment, (current) => {
      assertProPayment(current, user.uid, paymentId);
    });
    assertProPayment(payment, user.uid, paymentId);

    if (payment.status.cancelled || payment.status.user_cancelled) {
      await setPaymentStatus(paymentId, "cancelled");
      return NextResponse.json({ status: "cancelled", ...(await getProStatus(user.uid)) });
    }
    if (payment.status.developer_approved) await setPaymentStatus(paymentId, "approved");

    const txid = hasVerifiedPiTransaction(payment) ? payment.transaction!.txid : null;
    if (!payment.status.developer_approved || !payment.status.developer_completed || !txid) {
      return NextResponse.json({ status: "pending", ...(await getProStatus(user.uid)) });
    }

    const proStatus = await completeProPayment(paymentId, txid);
    return NextResponse.json({ status: "completed", ...proStatus });
  } catch (error) {
    return jsonError(error);
  }
}
