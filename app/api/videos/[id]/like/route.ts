import { NextResponse } from "next/server";
import { HttpError, jsonError, readJsonBody, requireString } from "../../../../../lib/api";
import { verifyPiAccessToken } from "../../../../../lib/pi-server";
import { setVideoLike, videoExists } from "../../../../../lib/pitok-db";
import { isVideoId } from "../../../../../lib/videos";

type VideoRouteContext = { params: { id: string } };

export async function POST(request: Request, { params }: VideoRouteContext) {
  try {
    if (!isVideoId(params.id)) throw new HttpError(404, "This video is no longer available.");

    const body = await readJsonBody(request);
    const user = await verifyPiAccessToken(requireString(body, "accessToken", 4096));
    const liked = body.liked;
    if (typeof liked !== "boolean") throw new HttpError(400, "Invalid like.");

    if (!(await videoExists(params.id))) throw new HttpError(404, "This video is no longer available.");
    return NextResponse.json(await setVideoLike(user.uid, params.id, liked));
  } catch (error) {
    return jsonError(error);
  }
}
