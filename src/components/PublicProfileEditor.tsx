"use client";

import Link from "next/link";
import { Camera, ExternalLink, Trash2 } from "lucide-react";

import { storyLimits, type PublicProfile } from "@/lib/stories";

import { Avatar } from "./Avatar";
import { usePublicProfile } from "./usePublicProfile";
import styles from "./Stories.module.css";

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
  } = usePublicProfile(userId, initialProfile);

  return (
    <section className={styles.panel} aria-labelledby="public-profile-heading">
      <div>
        <h2 id="public-profile-heading">Public profile</h2>
        <p className={styles.panelLead}>
          Shown next to the stories you share. Everyone can see your name,
          photo and the text below; your email and applicant data stay private.
        </p>
      </div>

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
            <button
              type="button"
              className={styles.secondary}
              onClick={openPicker}
              disabled={busy !== null}
            >
              <Camera size={16} aria-hidden="true" />
              {busy === "avatar" ? "Uploading…" : profile?.avatar_path ? "Change photo" : "Add photo"}
            </button>
            {profile?.avatar_path && (
              <button
                type="button"
                className={styles.danger}
                onClick={removeAvatar}
                disabled={busy !== null}
              >
                <Trash2 size={16} aria-hidden="true" />
                Remove photo
              </button>
            )}
          </div>
          <small className={styles.panelLead}>
            JPG, PNG or WebP up to 10 MB, or drag a picture here. It is cropped
            to a square, resized and stripped of location data.
            {!profile && " Type your public name below first; it is saved with the photo."}
          </small>
        </div>
      </div>

      <form onSubmit={saveProfile} className={styles.form}>
        <label className={styles.field}>
          <span>Name shown publicly</span>
          <input
            ref={nameRef}
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            maxLength={storyLimits.displayName.max}
            autoComplete="nickname"
            required
          />
          <small>A first name or nickname is enough. Do not use your email.</small>
        </label>
        <label className={styles.field}>
          <span>About you (optional)</span>
          <textarea
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            maxLength={storyLimits.bio.max}
            style={{ minHeight: 90 }}
          />
          <small>{bio.trim().length}/{storyLimits.bio.max}</small>
        </label>
        <div className={styles.actions}>
          <button type="submit" className={styles.primary} disabled={busy !== null}>
            {busy === "save" ? "Saving…" : "Save public profile"}
          </button>
          {profile && (
            <Link href={`/u/${userId}`} className={styles.secondary}>
              <ExternalLink size={16} aria-hidden="true" />
              View public page
            </Link>
          )}
          <Link href="/stories/new" className={styles.secondary}>
            Share your story
          </Link>
        </div>
      </form>

      {message && (
        <p className={styles.message} data-tone={message.tone} role="status">
          {message.text}
        </p>
      )}
    </section>
  );
}
