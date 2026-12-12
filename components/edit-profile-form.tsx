"use client";

import { useId, useState, type FormEvent } from "react";
import { errorText } from "../lib/errors";
import type { Messages } from "../lib/i18n";
import { updateProfile, type PiSession, type ProfileDetails } from "../lib/pi-client";

type EditProfileFormProps = {
  t: Messages;
  session: PiSession;
  onSaved: (details: ProfileDetails) => void;
  onCancel: () => void;
};

export function EditProfileForm({ t, session, onSaved, onCancel }: EditProfileFormProps) {
  const nameId = useId();
  const bioId = useId();
  const [displayName, setDisplayName] = useState(session.displayName ?? "");
  const [bio, setBio] = useState(session.bio ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      onSaved(await updateProfile(session.accessToken, { displayName, bio }));
    } catch (saveError) {
      setError(errorText(saveError));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={(event) => void save(event)} className="mt-3 flex flex-col gap-4 rounded-2xl bg-surface p-4">
      <div className="flex flex-col gap-2">
        <label htmlFor={nameId} className="text-lg font-bold">
          {t.profile.nameLabel}
        </label>
        <input
          id={nameId}
          type="text"
          value={displayName}
          maxLength={30}
          onChange={(event) => setDisplayName(event.target.value)}
          className="min-h-14 rounded-2xl bg-background px-4 text-xl text-foreground"
        />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={bioId} className="text-lg font-bold">
          {t.profile.bioLabel}
        </label>
        <textarea
          id={bioId}
          rows={3}
          value={bio}
          maxLength={160}
          onChange={(event) => setBio(event.target.value)}
          className="rounded-2xl bg-background p-4 text-xl text-foreground"
        />
      </div>
      {error && (
        <p role="alert" className="text-lg font-bold">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="h-14 flex-1 rounded-2xl border-2 border-foreground/30 text-xl font-bold"
        >
          {t.profile.cancel}
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="h-14 flex-1 rounded-2xl bg-primary text-xl font-black text-foreground disabled:opacity-60"
        >
          {t.profile.save}
        </button>
      </div>
    </form>
  );
}
