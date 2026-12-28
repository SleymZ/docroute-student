"use client";

import { type FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { HouseWindow } from "@/components/house/HouseWindow";
import { paint } from "@/lib/house";

import styles from "./AuthScreen.module.css";
import { Header } from "./Header";
import { authErrorMessage } from "@/lib/auth-errors";

export function UpdatePasswordScreen() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    if (password !== confirmation) {
      setMessage("Passwords do not match.");
      return;
    }

    if (!isSupabaseConfigured()) {
      setMessage("Supabase is not configured.");
      return;
    }

    setBusy(true);
    const { error } = await createSupabaseBrowserClient().auth.updateUser({
      password,
    });
    setBusy(false);

    if (error) {
      setMessage(authErrorMessage(error));
      return;
    }

    router.replace("/account");
    router.refresh();
  }

  return (
    <main className="wall" style={paint("CZ")}>
      <Header />
      <div className={`page-container ${styles.page}`}>
        <section className={`desk ${styles.panel}`} aria-labelledby="password-title">
          <h1 id="password-title">Choose a new password</h1>
          <p className={styles.consentNote}>
            Use at least eight characters and do not reuse a password from
            another service.
          </p>
          <form className={styles.form} onSubmit={handleSubmit}>
            <label className={styles.field}>
              <span>New password</span>
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>
            <label className={styles.field}>
              <span>Confirm password</span>
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                required
              />
            </label>
            <button type="submit" className={`primary-button ${styles.submit}`} disabled={busy}>
              {busy ? "Updating..." : "Update password"}
            </button>
            {message && (
              <p className={styles.message} data-error="" role="alert">
                {message}
              </p>
            )}
          </form>
          <Link href="/auth?mode=login" className="secondary-button">
            Back to login
          </Link>
        </section>
        <HouseWindow set="step" name="report" sizes="250px" className={styles.alone} />
      </div>
    </main>
  );
}
