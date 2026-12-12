import { NextResponse } from "next/server";
import { HttpError, jsonError, readJsonBody, requireString } from "../../../../../lib/api";
import { verifyPiAccessToken } from "../../../../../lib/pi-server";
import { addVideoComment, listVideoComments, videoExists } from "../../../../../lib/pitok-db";
import { MAX_COMMENT_LENGTH, isVideoId } from "../../../../../lib/videos";

type VideoRouteContext = { params: { id: string } };

export async function GET(_request: Request, { params }: VideoRouteContext) {
  try {
    if (!isVideoId(params.id)) throw new HttpError(404, "This video is no longer available.");
    return NextResponse.json({ comments: await listVideoComments(params.id) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request, { params }: VideoRouteContext) {
  try {
    if (!isVideoId(params.id)) throw new HttpError(404, "This video is no longer available.");

    const body = await readJsonBody(request);
    const user = await verifyPiAccessToken(requireString(body, "accessToken", 4096));
    const text = requireString(body, "body", MAX_COMMENT_LENGTH);

    if (!(await videoExists(params.id))) throw new HttpError(404, "This video is no longer available.");
    const comment = await addVideoComment(user, params.id, text);
    return NextResponse.json(comment, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
