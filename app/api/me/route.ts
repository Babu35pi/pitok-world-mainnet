import { NextResponse } from "next/server";
import { jsonError, optionalText, readJsonBody, requireString } from "../../../lib/api";
import { verifyPiAccessToken } from "../../../lib/pi-server";
import { toProStatus, updateProfileDetails, upsertProfile, type ProfileRow } from "../../../lib/pitok-db";

const MAX_DISPLAY_NAME_LENGTH = 30;
const MAX_BIO_LENGTH = 160;

function toProfileResponse(profile: ProfileRow) {
  return {
    username: profile.username,
    displayName: profile.display_name,
    bio: profile.bio,
    ...toProStatus(profile),
  };
}

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    const user = await verifyPiAccessToken(requireString(body, "accessToken", 4096));
    return NextResponse.json(toProfileResponse(await upsertProfile(user)));
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await readJsonBody(request);
    const user = await verifyPiAccessToken(requireString(body, "accessToken", 4096));
    await upsertProfile(user);

    const profile = await updateProfileDetails(user.uid, {
      displayName: optionalText(body, "displayName", MAX_DISPLAY_NAME_LENGTH),
      bio: optionalText(body, "bio", MAX_BIO_LENGTH),
    });
    return NextResponse.json({ displayName: profile.display_name, bio: profile.bio });
  } catch (error) {
    return jsonError(error);
  }
}
