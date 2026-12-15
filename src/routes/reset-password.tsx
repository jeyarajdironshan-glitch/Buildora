import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { signInWithEmailAndPassword } from "firebase/auth";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, MailCheck } from "lucide-react";
import { auth } from "@/lib/firebase";
import { isValidEmail, validatePassword } from "@/lib/auth-credentials";
import { notifyAuthSuccess } from "@/lib/auth-toast";
import { postLocalAuth } from "@/lib/client-auth";
import {
  completeFirebasePasswordReset,
  extractFirebaseErrorCode,
  extractFirebaseResetParams,
  mapFirebaseAuthErrorKey,
  sendFirebasePasswordReset,
  verifyFirebaseResetCode,
  type ResetLinkParams,
} from "@/lib/firebase-reset";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { Logo } from "@/components/site/SiteHeader";
import { LanguageSwitcher } from "@/components/site/LanguageSwitcher";
import { useT } from "@/lib/i18n";

export const Route = createFileRoute("/reset-password")({
  validateSearch: (s: Record<string, unknown>): Partial<ResetLinkParams> => extractFirebaseResetParams(s),
  head: () => ({
    meta: [
      { title: "Reset password – Buildora" },
      { name: "description", content: "Recover your Buildora account password securely with Firebase Auth email verification." },
      { property: "og:title", content: "Reset password – Buildora" },
      { property: "og:description", content: "Recover your Buildora account password via email." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { oobCode = "", email: initialEmail = "" } = Route.useSearch();
  const { t } = useT();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [email, setEmail] = useState(initialEmail);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [verifying, setVerifying] = useState(Boolean(oobCode));
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const [linkError, setLinkError] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetDone, setResetDone] = useState(false);

  useEffect(() => {
    if (!oobCode) {
      setVerifying(false);
      setVerifiedEmail("");
      setLinkError(false);
      return;
    }

    let cancelled = false;
    setVerifying(true);
    setLinkError(false);
    verifyFirebaseResetCode(oobCode)
      .then((accountEmail) => {
        if (!cancelled) {
          setVerifiedEmail(accountEmail);
          setEmail(accountEmail);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLinkError(true);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setVerifying(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [oobCode]);

  const handleRequestSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!isValidEmail(email)) {
      toast.error(t("err_invalid_email"));
      return;
    }

    setBusy(true);
    try {
      const target = await sendFirebasePasswordReset(email);
      setSentTo(target);
      notifyAuthSuccess({ kind: "reset_request", email: target }, t);
    } catch (err) {
      const code = extractFirebaseErrorCode(err);
      const errKey = code ? mapFirebaseAuthErrorKey(code) : "err_generic";
      toast.error(t(errKey));
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteReset = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !oobCode) return;

    const pwErr = validatePassword(newPassword);
    if (pwErr) {
      toast.error(t(pwErr));
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error(t("v_password_match"));
      return;
    }

    setBusy(true);
    try {
      await completeFirebasePasswordReset(oobCode, newPassword);

      if (verifiedEmail) {
        try {
          const cred = await signInWithEmailAndPassword(auth, verifiedEmail, newPassword);
          const idToken = await cred.user.getIdToken(true);
          await postLocalAuth({
            action: "sync-firebase-password",
            idToken,
            password: newPassword,
          });
          await qc.invalidateQueries();
        } catch {
          // Firebase password is still reset even if auto-login sync is skipped
        }
      }

      setResetDone(true);
      notifyAuthSuccess({ kind: "reset_complete", email: verifiedEmail || email }, t);
    } catch (err) {
      const code = extractFirebaseErrorCode(err);
      toast.error(t(mapFirebaseAuthErrorKey(code)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col px-4 py-4 sm:px-8 sm:py-5">
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-2 sm:gap-3">
        <Logo />
        <div className="flex shrink-0 items-center gap-2">
          <LanguageSwitcher compactOnMobile />
        </div>
      </div>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8 sm:py-10">
        {oobCode && !linkError ? (
          verifying ? (
            <div className="flex items-center gap-3 rounded-xl border bg-card p-6 shadow-soft">
              <Loader2 className="size-5 animate-spin text-primary" />
              <p className="text-sm font-medium">{t("reset_verifying")}</p>
            </div>
          ) : resetDone ? (
            <div className="grid gap-4 rounded-xl border bg-card p-6 shadow-soft">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-primary" />
                <div>
                  <h1 className="text-2xl font-extrabold">{t("reset_title")}</h1>
                  <p className="mt-2 text-sm text-muted-foreground">{t("reset_success")}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <Button onClick={() => navigate({ to: "/dashboard" })}>{t("go_to_dashboard")}</Button>
                <Button variant="outline" asChild>
                  <Link to="/auth">{t("back_to_signin")}</Link>
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid gap-5 rounded-xl border bg-card p-6 shadow-soft">
              <div>
                <h1 className="text-2xl font-extrabold">{t("reset_title")}</h1>
                {verifiedEmail && (
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t("reset_for_account", { email: verifiedEmail })}
                  </p>
                )}
              </div>
              <form onSubmit={handleCompleteReset} className="grid gap-3.5" noValidate>
                <div className="grid gap-1.5">
                  <Label htmlFor="reset-new-password">{t("reset_new_password")}</Label>
                  <PasswordInput
                    id="reset-new-password"
                    autoComplete="new-password"
                    showLabel={t("show_password")}
                    hideLabel={t("hide_password")}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="reset-confirm-password">{t("reset_confirm_password")}</Label>
                  <PasswordInput
                    id="reset-confirm-password"
                    autoComplete="new-password"
                    showLabel={t("show_password")}
                    hideLabel={t("hide_password")}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>
                <Button type="submit" size="lg" disabled={busy} className="mt-1 h-11 font-semibold">
                  {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                  <span>{busy ? t("please_wait") : t("reset_save_password")}</span>
                </Button>
              </form>
            </div>
          )
        ) : (
          <div className="grid gap-5 rounded-xl border bg-card p-6 shadow-soft">
            <div>
              <h1 className="text-2xl font-extrabold">{t("reset_title")}</h1>
              <p className="mt-1 text-sm text-muted-foreground">{t("forgot_sub")}</p>
            </div>

            {linkError && (
              <div className="flex items-start gap-2.5 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{t("reset_invalid_link")}</span>
              </div>
            )}

            {sentTo ? (
              <div className="grid gap-4 rounded-lg border bg-background p-4">
                <div className="flex items-start gap-3">
                  <MailCheck className="mt-0.5 size-5 shrink-0 text-primary" />
                  <div>
                    <p className="text-sm font-semibold">{t("reset_sent")}</p>
                    <p className="mt-1 break-all font-mono text-xs text-muted-foreground">{sentTo}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => setSentTo(null)}>
                    {t("reset_resend")}
                  </Button>
                  <Button type="button" size="sm" asChild>
                    <Link to="/auth">{t("back_to_signin")}</Link>
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleRequestSubmit} className="grid gap-3.5" noValidate>
                <div className="grid gap-1.5">
                  <Label htmlFor="recovery-email">{t("forgot_email_label")}</Label>
                  <Input
                    id="recovery-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <p className="text-xs text-muted-foreground">{t("forgot_hint")}</p>
                <Button type="submit" size="lg" disabled={busy} className="mt-1 h-11 font-semibold">
                  {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                  <span>{busy ? t("please_wait") : t("send_reset")}</span>
                </Button>
              </form>
            )}

            <Link
              to="/auth"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary transition-opacity hover:opacity-80"
            >
              <ArrowLeft className="size-3.5" />
              {t("back_to_signin")}
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
