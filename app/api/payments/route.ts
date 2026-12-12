import { NextResponse } from "next/server";
import { jsonError, readJsonBody, requireString } from "../../../lib/api";
import { verifyPiAccessToken } from "../../../lib/pi-server";
import { upsertProfile } from "../../../lib/pitok-db";
import { reconcilePiPayment } from "../../../lib/pitok-payments";

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    const user = await verifyPiAccessToken(requireString(body, "accessToken", 4096));
    const paymentId = requireString(body, "paymentId", 128);

    await upsertProfile(user);
    return NextResponse.json(await reconcilePiPayment(user, paymentId));
  } catch (error) {
    return jsonError(error);
  }
}
