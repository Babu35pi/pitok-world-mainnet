import { NextResponse } from "next/server";
import { jsonError, readJsonBody, requireString } from "../../../lib/api";
import { verifyPiAccessToken } from "../../../lib/pi-server";
import { toProStatus, upsertProfile } from "../../../lib/pitok-db";

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    const user = await verifyPiAccessToken(requireString(body, "accessToken", 4096));
    const profile = await upsertProfile(user);
    return NextResponse.json({ username: profile.username, ...toProStatus(profile) });
  } catch (error) {
    return jsonError(error);
  }
}
