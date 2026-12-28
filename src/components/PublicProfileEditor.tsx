"use client";

import { Camera } from "lucide-react";

import { storyLimits, type PublicProfile } from "@/lib/stories";

import { Avatar } from "./Avatar";
import { usePublicProfile } from "./usePublicProfile";
import styles from "./Stories.module.css";

/** The first story needs a name to stand beside it: this comes before the
 *  form of the story (/stories/new). Later changes are made on /account. */
export function PublicProfileEditor({
  userId,
  initialProfile,
}: {
  userId: string;
  initialProfile: PublicProfile | null;
}) {
  const {
    profile,
    displayName,
    setDisplayName,
    bio,
    setBio,
    busy,
    preview,
    dragging,
    setDragging,
    nameRef,
    fileRef,
    message,
    saveProfile,
    openPicker,
    changeAvatar,
    uploadAvatar,
    removeAvatar,
  } = usePublicProfile(userId, initialProfile, false);

  return (
    <form
      onSubmit={async (event) => {
        // The form of the story comes in this place: show it from its start.
        if (await saveProfile(event)) window.scrollTo({ top: 0 });
      }}
      className={styles.panel}
      aria-labelledby="public-profile-heading"
    >
      <div>
        <h2 id="public-profile-heading">First, the name beside your story</h2>
        <p className={styles.panelLead}>
          Everyone can see it, together with the photo and the words about you. Your email stays private.
        </p>
      </div>

      <label className={styles.field}>
        <span>Name</span>
        <input
          ref={nameRef}
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          maxLength={storyLimits.displayName.max}
          autoComplete="nickname"
          placeholder="A first name or nickname"
          required
        />
      </label>

      <div
        className={styles.avatarRow}
        data-dragging={dragging ? "true" : undefined}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          const file = event.dataTransfer.files?.[0];
          if (file) void uploadAvatar(file);
        }}
      >
        <button
          type="button"
          className={styles.avatarButton}
          onClick={openPicker}
          disabled={busy !== null}
          aria-label={profile?.avatar_path ? "Change profile photo" : "Add a profile photo"}
        >
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen file
            <img src={preview} alt="" width={72} height={72} className={styles.avatarPreview} />
          ) : (
            <Avatar name={displayName || "?"} path={profile?.avatar_path ?? null} size={72} />
          )}
          <span className={styles.avatarBadge} aria-hidden="true">
            <Camera size={14} />
          </span>
        </button>
        <div className={styles.avatarSide}>
          <div className={styles.actions}>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className={styles.visuallyHidden}
              onChange={changeAvatar}
              aria-label="Choose a profile photo"
              tabIndex={-1}
            />
            <button type="button" className="secondary-button" onClick={openPicker} disabled={busy !== null}>
              {busy === "avatar" ? "Uploading…" : profile?.avatar_path ? "Change photo" : "Add photo"}
            </button>
            {profile?.avatar_path && (
              <button type="button" className={styles.danger} onClick={removeAvatar} disabled={busy !== null}>
                Remove photo
              </button>
            )}
          </div>
          <small className={styles.panelLead}>
            If you like. JPG, PNG or WebP up to 10 MB; we cut it to a square and remove the place it was taken.
          </small>
        </div>
      </div>

      <label className={styles.field}>
        <span>About you (optional)</span>
        <textarea
          value={bio}
          onChange={(event) => setBio(event.target.value)}
          maxLength={storyLimits.bio.max}
          style={{ minHeight: 90 }}
        />
        <small>
          {bio.trim().length}/{storyLimits.bio.max}
        </small>
      </label>

      <div className={styles.actions}>
        <button type="submit" className="primary-button" disabled={busy !== null}>
          {busy === "save" ? "Saving…" : "Save and write the story"}
        </button>
      </div>

      {message && (
        <p className={styles.message} data-tone={message.tone} role="status">
          {message.text}
        </p>
      )}
    </form>
  );
}
