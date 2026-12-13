import { NextResponse } from "next/server";
import { HttpError, jsonError, readJsonBody, requireString } from "../../../../lib/api";
import {
  approvePiPayment,
  completePiPayment,
  fetchPiPayment,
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

function assertProPayment(payment: PiPayment, piUid: string): void {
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
    let payment = await fetchPiPayment(paymentId);
    assertProPayment(payment, user.uid);
    await recordPaymentAttempt(paymentId, user.uid, payment.amount);

    if (payment.status.cancelled || payment.status.user_cancelled) {
      await setPaymentStatus(paymentId, "cancelled");
      return NextResponse.json({ status: "cancelled", ...(await getProStatus(user.uid)) });
    }

    if (!payment.status.developer_approved) {
      payment = await approvePiPayment(paymentId);
      await setPaymentStatus(paymentId, "approved");
    }

    if (!payment.status.developer_completed && payment.transaction?.txid) {
      await completePiPayment(paymentId, payment.transaction.txid);
    }

    payment = await fetchPiPayment(paymentId);
    assertProPayment(payment, user.uid);
    const txid = payment.transaction?.txid;
    if (!payment.status.developer_completed || !payment.status.transaction_verified || !payment.transaction?.verified || !txid) {
      return NextResponse.json({ status: "pending", ...(await getProStatus(user.uid)) });
    }

    const proStatus = await completeProPayment(paymentId, txid);
    return NextResponse.json({ status: "completed", ...proStatus });
  } catch (error) {
    return jsonError(error);
  }
}
