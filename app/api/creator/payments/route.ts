import { NextResponse } from "next/server";
import { HttpError, jsonError, readJsonBody, requireString } from "../../../../lib/api";
import { verifyPiAccessToken, fetchPiPayment, approvePiPayment, completePiPayment, type PiPayment } from "../../../../lib/pi-server";
import { getAdminClient } from "../../../../lib/supabase/admin";
import { upsertProfile } from "../../../../lib/pitok-db";
import { enforceRateLimit } from "../../../../lib/rate-limit";

const PRODUCTS = {
  tip: { amount: 0.5 },
  download: { amount: 0.1 },
  feature: { amount: 1 },
} as const;

const TIP_AMOUNTS = new Set([0.1, 0.5, 1]);
type Product = keyof typeof PRODUCTS;

function validatePayment(payment: PiPayment, uid: string): { product: Product; videoId: string; amount: number } {
  if (payment.user_uid !== uid) throw new HttpError(403, "This payment belongs to a different Pi account.");
  const product = payment.metadata?.product;
  const videoId = payment.metadata?.videoId;
  if (typeof product !== "string" || !(product in PRODUCTS) || typeof videoId !== "string") {
    throw new HttpError(400, "This is not a valid PiTok creator payment.");
  }
  const key = product as Product;
  const amount = key === "tip" ? payment.metadata?.tipAmount : PRODUCTS[key].amount;
  if (typeof amount !== "number" || (key === "tip" && !TIP_AMOUNTS.has(amount)) || payment.amount !== amount) {
    throw new HttpError(400, "The payment amount does not match this product.");
  }
  return { product: key, videoId, amount };
}

async function verifyAndFinish(paymentId: string, payment: PiPayment): Promise<PiPayment> {
  if (payment.status.cancelled || payment.status.user_cancelled) return payment;
  if (!payment.status.developer_approved) {
    payment = await approvePiPayment(paymentId);
  }
  if (!payment.status.developer_completed && payment.transaction?.txid) {
    payment = await completePiPayment(paymentId, payment.transaction.txid);
  }
  return fetchPiPayment(paymentId);
}

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    const user = await verifyPiAccessToken(requireString(body, "accessToken", 4096));
    const paymentId = requireString(body, "paymentId", 128);
    await upsertProfile(user);

    const initialPayment = await fetchPiPayment(paymentId);
    const { product, videoId, amount } = validatePayment(initialPayment, user.uid);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(videoId)) {
      throw new HttpError(400, "Invalid creator video.");
    }

    const { data: video, error: videoError } = await getAdminClient()
      .from("videos")
      .select("id, owner_pi_uid")
      .eq("id", videoId)
      .maybeSingle();
    if (videoError) throw videoError;
    if (!video) throw new HttpError(404, "Video not found.");
    if (video.owner_pi_uid === user.uid) throw new HttpError(400, "You cannot purchase your own creator product.");
    if (product === "tip" && !initialPayment.status.cancelled && !initialPayment.status.user_cancelled && !initialPayment.status.developer_approved) {
      await enforceRateLimit("creator_tip", user.uid, paymentId);
    }

    const payment = await verifyAndFinish(paymentId, initialPayment);
    if (payment.status.cancelled || payment.status.user_cancelled) {
      return NextResponse.json({ status: "cancelled" });
    }
    const txid = payment.transaction?.txid;
    if (!payment.status.developer_completed || !payment.status.transaction_verified || !payment.transaction?.verified || !txid) {
      return NextResponse.json({ status: "pending" });
    }

    const { data, error } = await getAdminClient().rpc("settle_creator_payment", {
      p_payment_id: paymentId,
      p_video_id: video.id,
      p_creator_pi_uid: video.owner_pi_uid,
      p_payer_pi_uid: user.uid,
      p_entry_type: product,
      p_amount: amount,
      p_txid: txid,
    });
    if (error) throw error;
    const [settlement] = data as { payment_id: string; creator_amount: number; platform_fee: number; entry_type: string }[];
    return NextResponse.json({
      status: "completed",
      product,
      creatorAmount: settlement?.creator_amount ?? 0,
      platformFee: settlement?.platform_fee ?? 0,
    });
  } catch (error) {
    return jsonError(error);
  }
}
