"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Camera, ExternalLink, PenLine, Trash2, UserRound } from "lucide-react";

import { storyLimits, type PublicProfile } from "@/lib/stories";

import { Avatar } from "./Avatar";
import styles from "./ProfileHero.module.css";
import { usePublicProfile } from "./usePublicProfile";

/**
 * The top of /account (owner request 2026-12-07): the person first, not the
 * university application. Photo, name and a few words about them, edited in
 * place; account details (email, plan, log out) sit underneath.
 */
export function ProfileHero({
  userId,
  initialProfile,
  account,
}: {
  userId: string;
  initialProfile: PublicProfile | null;
  account: ReactNode;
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
    setMessage,
    saveProfile,
    openPicker,
    changeAvatar,
    uploadAvatar,
    removeAvatar,
  } = usePublicProfile(userId, initialProfile);
  // A new account starts in edit mode: there is nothing to show yet.
  const [editing, setEditing] = useState(!initialProfile);

  const shownName = profile?.display_name ?? "";
  const shownBio = profile?.bio ?? "";

  function cancel() {
    setDisplayName(profile?.display_name ?? "");
    setBio(profile?.bio ?? "");
    setMessage(null);
    setEditing(false);
  }

  return (
    <section className={styles.hero} aria-labelledby="profile-name">
      <div className={styles.cover} aria-hidden="true" />

      <div className={styles.body}>
        <div
          className={styles.avatarWrap}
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
              <img src={preview} alt="" width={112} height={112} className={styles.avatarPreview} />
            ) : !profile?.avatar_path && !(displayName || shownName).trim() ? (
              <span className={styles.avatarEmpty} aria-hidden="true">
                <UserRound size={46} />
              </span>
            ) : (
              <Avatar name={displayName || shownName} path={profile?.avatar_path ?? null} size={112} />
            )}
            <span className={styles.avatarBadge} aria-hidden="true">
              <Camera size={16} />
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className={styles.visuallyHidden}
            onChange={changeAvatar}
            aria-label="Choose a profile photo"
            tabIndex={-1}
          />
          {busy === "avatar" && <small className={styles.avatarNote}>Uploading…</small>}
          {profile?.avatar_path && busy === null && (
            <button type="button" className={styles.linkButton} onClick={removeAvatar}>
              <Trash2 size={13} aria-hidden="true" />
              Remove photo
            </button>
          )}
        </div>

        {editing ? (
          <form
            className={styles.form}
            onSubmit={async (event) => {
              if (await saveProfile(event)) setEditing(false);
            }}
          >
            <p className={styles.eyebrow}>{profile ? "EDIT YOUR PROFILE" : "YOUR PROFILE"}</p>
            {!profile && (
              <h1 id="profile-name" className={styles.formTitle}>
                Tell people who you are
              </h1>
            )}
            <label className={styles.field}>
              <span>Your name</span>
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
            <label className={styles.field}>
              <span>About you</span>
              <textarea
                value={bio}
                onChange={(event) => setBio(event.target.value)}
                maxLength={storyLimits.bio.max}
                rows={4}
                placeholder="For example: from Almaty, moving to Vienna for work in 2027. Happy to share what I learn on the way."
              />
              <small>
                {bio.trim().length}/{storyLimits.bio.max}
              </small>
            </label>
            <p className={styles.hint}>
              Shown on your public page and next to your stories. Your email
              and plans stay private.
            </p>
            <div className={styles.actions}>
              <button type="submit" className={styles.primary} disabled={busy !== null}>
                {busy === "save" ? "Saving…" : "Save profile"}
              </button>
              {profile && (
                <button type="button" className={styles.secondary} onClick={cancel} disabled={busy !== null}>
                  Cancel
                </button>
              )}
            </div>
          </form>
        ) : (
          <div className={styles.identity}>
            <p className={styles.eyebrow}>YOUR PROFILE</p>
            <h1 id="profile-name" translate="no">{shownName}</h1>
            {shownBio ? (
              // translate="no": the person's own words are never machine-swapped
              // (a name such as "Georgia" must not become a country; Codex review).
              <p className={styles.bio} translate="no">{shownBio}</p>
            ) : (
              <p className={styles.bioEmpty}>
                No description yet. Add a few words: where you are from, where
                you are heading, what you are planning.
              </p>
            )}
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.primary}
                onClick={() => {
                  setMessage(null);
                  setEditing(true);
                }}
              >
                <PenLine size={16} aria-hidden="true" />
                {shownBio ? "Edit profile" : "Add a description"}
              </button>
              <Link href={`/u/${userId}`} className={styles.secondary}>
                <ExternalLink size={16} aria-hidden="true" />
                View public page
              </Link>
              <Link href="/stories/new" className={styles.secondary}>
                Share your story
              </Link>
            </div>
          </div>
        )}
      </div>

      {message && (
        <p className={styles.message} data-tone={message.tone} role="status">
          {message.text}
        </p>
      )}

      <footer className={styles.account}>{account}</footer>
    </section>
  );
}
