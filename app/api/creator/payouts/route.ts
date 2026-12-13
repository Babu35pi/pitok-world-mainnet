import { NextResponse } from "next/server";
import { HttpError, jsonError, readJsonBody, requireString } from "../../../../lib/api";
import { verifyPiAccessToken } from "../../../../lib/pi-server";
import { getAdminClient } from "../../../../lib/supabase/admin";
import { upsertProfile } from "../../../../lib/pitok-db";

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    const user = await verifyPiAccessToken(requireString(body, "accessToken", 4096));
    await upsertProfile(user);
    const admin = getAdminClient();
    if (body.action === "request") {
      const amount = typeof body.amount === "number" ? body.amount : Number(body.amount);
      if (!Number.isFinite(amount) || amount < 1 || !/^\d+(\.\d{1,8})?$/.test(String(body.amount))) {
        throw new HttpError(400, "Enter a payout amount of at least 1 Pi with up to 8 decimal places.");
      }
      const { error } = await admin.rpc("request_creator_payout", { p_pi_uid: user.uid, p_amount: amount });
      if (error) {
        if (error.message.includes("Insufficient available")) throw new HttpError(400, "That amount exceeds your available balance.");
        throw error;
      }
    } else if (body.action !== "summary") {
      throw new HttpError(400, "Invalid payout action.");
    }

    const [{ data: summary, error: summaryError }, { data: requests, error: requestsError }] = await Promise.all([
      admin.rpc("get_creator_account_summary", { p_pi_uid: user.uid }),
      admin.from("creator_payout_requests").select("id, amount, status, requested_at, txid").eq("pi_uid", user.uid).order("requested_at", { ascending: false }).limit(20),
    ]);
    if (summaryError) throw summaryError;
    if (requestsError) throw requestsError;
    return NextResponse.json({ summary: (summary as unknown[])[0] ?? null, requests: requests ?? [] });
  } catch (error) {
    return jsonError(error);
  }
}
