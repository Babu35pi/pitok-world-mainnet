"use client";

import { cardStyle, headingStyle, mutedTextStyle, secondaryButtonStyle } from "../lib/pitok-styles";
import { usePitok } from "./pitok-provider";

export function InboxScreen() {
  const { comingSoon } = usePitok();

  return (
    <section aria-labelledby="inbox-heading" style={cardStyle}>
      <h2 id="inbox-heading" style={headingStyle}>
        Inbox
      </h2>
      <p style={{ ...mutedTextStyle, marginTop: 8 }}>Messages and activity from people you follow will show up here.</p>
      <button type="button" onClick={comingSoon} style={{ ...secondaryButtonStyle, marginTop: 16 }}>
        Open messages
      </button>
    </section>
  );
}
