"use client";

import { type FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  FileCheck2,
  GraduationCap,
  LockKeyhole,
  Mail,
  MapPin,
  ShieldCheck,
} from "lucide-react";

import styles from "./AuthScreen.module.css";
import { ThemeToggle } from "./ThemeToggle";
import { safeNextPath } from "@/lib/safe-next-path";
import { LogoMark, LogoWord } from "./Logo";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { authErrorMessage } from "@/lib/auth-errors";
import { type AuthMode, rememberAccountInBrowser } from "@/lib/auth-mode";

type AuthScreenProps = {
  initialMode: AuthMode;
  nextPath?: string;
  initialMessage?: string;
};

const routeStages = [
  {
    number: "01",
    title: "Destination selected",
    detail: "Slovakia · Medicine",
    icon: MapPin,
    completed: true,
  },
  {
    number: "02",
    title: "University application",
    detail: "Documents and deadlines",
    icon: GraduationCap,
    completed: true,
  },
  {
    number: "03",
    title: "Student residence",
    detail: "Starts after admission",
    icon: FileCheck2,
    completed: false,
  },
];

export function AuthScreen({
  initialMode,
  nextPath,
  initialMessage = "",
}: AuthScreenProps) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState(initialMessage);
  const buildingRoute = /^\/(route(\/|$|\?)|explore\/profile)/.test(nextPath ?? "");
  // A message from the address is always a sign-in link error.
  const [messageIsError, setMessageIsError] = useState(Boolean(initialMessage));
  const [busy, setBusy] = useState(false);

  const isLogin = mode === "login";

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode);
    setMessage("");
    setMessageIsError(false);

    const params = new URLSearchParams({ mode: nextMode });
    const destination = safeNextPath(nextPath);

    if (destination !== "/explore") {
      params.set("next", destination);
    }

    window.history.replaceState(null, "", `/auth?${params.toString()}`);
  }

  function ensureConfigured() {
    if (isSupabaseConfigured()) {
      return true;
    }

    setMessageIsError(true);
    setMessage(
      "Supabase is not configured yet. Add the project URL and publishable key to .env.local.",
    );
    return false;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!ensureConfigured()) {
      return;
    }

    setBusy(true);
    setMessage("");
    setMessageIsError(false);

    try {
      const supabase = createSupabaseBrowserClient();
      const destination = safeNextPath(nextPath);

      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) {
          throw error;
        }

        rememberAccountInBrowser();

        router.replace(destination);
        router.refresh();
        return;
      }

      const callbackUrl = new URL(
        "/auth/callback",
        window.location.origin,
      );
      callbackUrl.searchParams.set("next", destination);

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: callbackUrl.toString(),
        },
      });

      if (error) {
        throw error;
      }

      // Even before the email is confirmed: next time this browser opens
      // the account page on "Log in".
      rememberAccountInBrowser();

      if (data.session) {
        // New account signed in at once: the server sends the welcome email.
        void fetch("/api/welcome", { method: "POST", keepalive: true }).catch(() => {});
        router.replace(destination);
        router.refresh();
      } else {
        setMessage(
          "Check your email and confirm the account. Your applicant profile will be saved after you sign in.",
        );
      }
    } catch (error) {
      setMessageIsError(true);
      setMessage(authErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogleSignIn() {
    if (!ensureConfigured()) {
      return;
    }

    setBusy(true);
    setMessage("");
    setMessageIsError(false);

    const callbackUrl = new URL(
      "/auth/callback",
      window.location.origin,
    );
    callbackUrl.searchParams.set("next", safeNextPath(nextPath));

    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: callbackUrl.toString(),
      },
    });

    if (error) {
      setBusy(false);
      setMessageIsError(true);
      setMessage(
        /provider is not enabled|unsupported provider/i.test(error.message)
          ? "Google sign-in is not switched on yet. Please use your email for now."
          : authErrorMessage(error),
      );
    }
  }

  async function handlePasswordReset() {
    if (!email) {
      setMessageIsError(true);
      setMessage("Enter your email address first.");
      return;
    }

    if (!ensureConfigured()) {
      return;
    }

    setBusy(true);
    setMessage("");
    setMessageIsError(false);

    const callbackUrl = new URL(
      "/auth/callback",
      window.location.origin,
    );
    callbackUrl.searchParams.set("next", "/auth/update-password");

    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: callbackUrl.toString(),
    });

    setBusy(false);

    if (error) {
      setMessageIsError(true);
      setMessage(authErrorMessage(error));
      return;
    }

    setMessage(
      "If an account exists for this email, a password reset link has been sent.",
    );
  }

  return (
    <main className={styles.page}>
      <section className={styles.storyPanel}>
        <div className={styles.storyGrid} aria-hidden="true" />
        <div className={styles.storyGlow} aria-hidden="true" />

        <header className={styles.storyHeader}>
          <Link href="/" className={styles.brand}>
            <LogoMark size={48} className={styles.brandMark} />

            <span>
              <strong>
                <LogoWord />
              </strong>
              <small>EUROPE</small>
            </span>
          </Link>

          <div className={styles.storyActions}>
            <Link href="/home" className={styles.homeLink}>
              <ArrowLeft size={16} aria-hidden="true" />
              Back to homepage
            </Link>

            <ThemeToggle />
          </div>
        </header>

        <div className={styles.storyContent}>
          <div className={styles.storyCopy}>
            <p className={styles.eyebrow}>YOUR STUDY DOSSIER</p>

            <h1>
              One route.
              <br />
              Every <span>document.</span>
            </h1>

            <p className={styles.storyDescription}>
              Keep university applications, document requirements and
              residence steps connected in one clear workspace.
            </p>
          </div>

          <div className={styles.routeBoard}>
            <div className={styles.boardHeader}>
              <div>
                <small>ACTIVE ROUTE</small>
                <strong>Application to arrival</strong>
              </div>

              <span>EU / 001</span>
            </div>

            <div className={styles.routeStages}>
              {routeStages.map((stage) => {
                const Icon = stage.icon;

                return (
                  <article key={stage.number} className={styles.routeStage}>
                    <div
                      className={`${styles.stageIcon} ${
                        stage.completed ? styles.stageComplete : ""
                      }`}
                    >
                      <Icon size={18} aria-hidden="true" />

                      {stage.completed && (
                        <span className={styles.checkMark}>
                          <Check size={10} aria-hidden="true" />
                        </span>
                      )}
                    </div>

                    <div className={styles.stageText}>
                      <small>{stage.number}</small>
                      <strong>{stage.title}</strong>
                      <span>{stage.detail}</span>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className={styles.boardFooter}>
              <ShieldCheck size={17} aria-hidden="true" />
              <span>Requirements linked to official sources</span>
            </div>
          </div>
        </div>

        <footer className={styles.storyFooter}>
          <span>
            <Check size={14} aria-hidden="true" />
            Save your progress
          </span>

          <span>
            <Check size={14} aria-hidden="true" />
            Track every requirement
          </span>

          <span>
            <Check size={14} aria-hidden="true" />
            Start free
          </span>
        </footer>
      </section>

      <section className={styles.authPanel}>
        <div className={styles.paperPattern} aria-hidden="true" />

        <div className={styles.authContainer}>
          {/* Phones and tablets: the story panel (with its header) moves below
              the form, so the logo, the way back and the theme switch sit here. */}
          <div className={styles.mobileBar}>
            <Link href="/" className={styles.mobileBrand}>
              <LogoMark size={38} className={styles.mobileBrandMark} />
              <strong>
                <LogoWord />
              </strong>
            </Link>

            <div className={styles.storyActions}>
              <Link href="/home" className={styles.homeLink}>
                <ArrowLeft size={16} aria-hidden="true" />
                Back to homepage
              </Link>

              <ThemeToggle />
            </div>
          </div>

          <div className={styles.securityLabel}>
            <LockKeyhole size={15} aria-hidden="true" />
            Personal workspace
          </div>

          <div className={styles.modeSwitch} aria-label="Account action">
            <button
              type="button"
              aria-pressed={mode === "signup"}
              onClick={() => changeMode("signup")}
            >
              Create account
            </button>

            <button
              type="button"
              aria-pressed={mode === "login"}
              onClick={() => changeMode("login")}
            >
              Log in
            </button>
          </div>

          <header className={styles.authHeader}>
            <p>{isLogin ? "WELCOME BACK" : "START YOUR ROUTE"}</p>

            <h2>
              {isLogin
                ? "Continue your journey."
                : "Create your study workspace."}
            </h2>

            <span>
              {isLogin
                ? "Return to your saved universities, documents and application routes."
                : "Save universities, track requirements and continue from any device."}
            </span>
          </header>

          {buildingRoute && (
            <p className={styles.routeHint} role="status">
              Building a route needs a free account. Sign up with Google or your email and you will go straight
              back to your route.
            </p>
          )}

          <p className={styles.consentNote}>
            By continuing, including with Google, you agree to the{" "}
            <Link href="/terms">Terms of Use</Link> and confirm you are 16 or
            older. See how we handle your data in the{" "}
            <Link href="/privacy">Privacy Policy</Link>.
          </p>

          <button
            type="button"
            className={styles.googleButton}
            disabled={busy}
            onClick={handleGoogleSignIn}
          >
            <svg className={styles.googleMark} viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
            </svg>
            Continue with Google
          </button>

          <div className={styles.divider}>
            <span>or continue with email</span>
          </div>

          <form className={styles.form} onSubmit={handleSubmit}>
            <label className={styles.field}>
              <span>Email address</span>

              <div className={styles.inputWrap}>
                <Mail
                  className={styles.fieldIcon}
                  size={18}
                  aria-hidden="true"
                />

                <input
                  type="email"
                  name="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </div>
            </label>

            <label className={styles.field}>
              <span className={styles.passwordLabel}>
                Password

                {isLogin && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handlePasswordReset}
                  >
                    Forgot password?
                  </button>
                )}
              </span>

              <div className={styles.inputWrap}>
                <LockKeyhole
                  className={styles.fieldIcon}
                  size={18}
                  aria-hidden="true"
                />

                {/* The label also holds the "Forgot password?" button, which
                    would otherwise become the label's control: name the
                    field itself. */}
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  aria-label="Password"
                  placeholder={isLogin ? "Your password" : "At least 8 characters"}
                  autoComplete={
                    isLogin ? "current-password" : "new-password"
                  }
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  minLength={isLogin ? undefined : 8}
                  required
                />

                <button
                  type="button"
                  className={styles.passwordToggle}
                  aria-label={
                    showPassword ? "Hide password" : "Show password"
                  }
                  onClick={() => setShowPassword((current) => !current)}
                >
                  {showPassword ? (
                    <EyeOff size={18} aria-hidden="true" />
                  ) : (
                    <Eye size={18} aria-hidden="true" />
                  )}
                </button>
              </div>
            </label>

            {!isLogin && (
              <label className={styles.consent}>
                <input type="checkbox" required />
                <span>
                  I agree to the{" "}
                  <Link href="/terms" target="_blank">
                    Terms of Use
                  </Link>
                  , have read the{" "}
                  <Link href="/privacy" target="_blank">
                    Privacy Policy
                  </Link>{" "}
                  and am 16 or older.
                </span>
              </label>
            )}

            <button
              type="submit"
              className={styles.submitButton}
              disabled={busy}
            >
              {busy
                ? "Please wait..."
                : isLogin
                  ? "Log in to DocRoute"
                  : "Create free account"}
              <ArrowRight size={18} aria-hidden="true" />
            </button>

            {message && (
              <p
                className={styles.prototypeMessage}
                data-error={messageIsError || undefined}
                role={messageIsError ? "alert" : "status"}
              >
                {message}
              </p>
            )}
          </form>

          <p className={styles.modePrompt}>
            {isLogin ? "New to DocRoute?" : "Already have an account?"}

            <button
              type="button"
              onClick={() => changeMode(isLogin ? "signup" : "login")}
            >
              {isLogin ? "Create an account" : "Log in"}
            </button>
          </p>

          <Link href="/explore" className={styles.guestLink}>
            Explore without an account
            <ArrowRight size={16} aria-hidden="true" />
          </Link>

          <p className={styles.privacyNote}>
            Your profile stays private: it is never shared with universities,
            employers or authorities. DocRoute is a free beta and not legal
            advice.
          </p>
        </div>
      </section>
    </main>
  );
}