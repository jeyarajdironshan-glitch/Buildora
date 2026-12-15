import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User as FirebaseUser,
} from "firebase/auth";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { ArrowLeft, Loader2, MailCheck } from "lucide-react";
import { appleAuthProvider, auth, googleAuthProvider } from "@/lib/firebase";
import {
  isValidEmail,
  isValidSriLankanOrIntlPhone,
  normalizeEmail,
  validatePassword,
} from "@/lib/auth-credentials";
import {
  SOCIAL_LOGIN_OPTIONS,
  allowsSocialLogin,
  isLiveOAuthProvider,
  mapOAuthPopupError,
  type OAuthProviderKind,
  type SocialLoginOption,
} from "@/lib/auth-providers";
import { notifyAuthSuccess } from "@/lib/auth-toast";
import {
  extractFirebaseErrorCode,
  mapFirebaseAuthErrorKey,
  sendFirebasePasswordReset,
} from "@/lib/firebase-reset";
import {
  clearPendingGoogleAuth,
  isEmbeddedFrame,
  readPendingGoogleAuth,
  savePendingGoogleAuth,
} from "@/lib/google-auth";
import {
  getCurrentAuthUser,
  postLocalAuth,
  signOutEverywhere,
  subscribeAuthState,
  type AuthUserSummary,
} from "@/lib/client-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Logo } from "@/components/site/SiteHeader";
import { LanguageSwitcher } from "@/components/site/LanguageSwitcher";
import { DISTRICTS } from "@/lib/buildora/types";
import { LANGS, langFromProfile, useT, type MsgKey } from "@/lib/i18n";
import { districtName } from "@/lib/i18n-domain";
import hero from "@/assets/hero-house.jpg";

type Mode = "signin" | "signup" | "forgot";
type Kind = "customer" | "company";
const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { mode?: Mode; kind?: Kind } => ({
    mode: s.mode === "signup" ? "signup" : s.mode === "forgot" ? "forgot" : undefined,
    kind: s.kind === "company" ? "company" : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Sign in or register – Buildora" },
      { name: "description", content: "Sign in or create a Buildora customer or construction company account." },
      { property: "og:title", content: "Sign in – Buildora" },
      { property: "og:description", content: "Customer and construction company accounts for Buildora." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { mode: initial, kind: initialKind } = Route.useSearch();
  const { t, lang, setLang } = useT();
  const [mode, setMode] = useState<Mode>(initial ?? "signin");
  const [kind, setKind] = useState<Kind>(initialKind ?? "customer");
  const [busy, setBusy] = useState(false);
  const [oauthBusy, setOauthBusy] = useState<OAuthProviderKind | null>(null);
  const [f, setF] = useState<Record<string, string>>({ district: "" });
  const [districts, setDistricts] = useState<string[]>([]);
  const [currentUser, setCurrentUser] = useState<AuthUserSummary | null>(null);
  const [resetSentTo, setResetSentTo] = useState<string | null>(null);
  const navigate = useNavigate();
  const qc = useQueryClient();

  const set = (k: string) => (e: { target: { value: string } }) => setF((prev) => ({ ...prev, [k]: e.target.value }));
  const language = LANGS.find((l) => l.code === lang)?.profile ?? "English";

  useEffect(() => {
    setMode(initial ?? "signin");
  }, [initial]);

  useEffect(() => {
    if (initialKind) setKind(initialKind);
  }, [initialKind]);

  useEffect(() => {
    const sync = () => setCurrentUser(getCurrentAuthUser());
    sync();
    const unsub = subscribeAuthState(sync);
    return () => unsub();
  }, []);

  const switchAccount = async () => {
    await qc.cancelQueries();
    qc.clear();
    await signOutEverywhere();
    setCurrentUser(null);
  };

  const openForgotMode = () => {
    const typedIdentifier = (f.identifier ?? "").trim();
    if (isValidEmail(typedIdentifier)) {
      setF((prev) => ({ ...prev, reset_email: normalizeEmail(typedIdentifier) }));
    }
    setResetSentTo(null);
    setMode("forgot");
  };

  const handleForgotSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || oauthBusy) return;
    const rawEmail = (f.reset_email ?? "").trim();
    if (!isValidEmail(rawEmail)) {
      toast.error(t("err_invalid_email"));
      return;
    }

    setBusy(true);
    try {
      const sentEmail = await sendFirebasePasswordReset(rawEmail);
      setResetSentTo(sentEmail);
      notifyAuthSuccess({ kind: "reset_request", email: sentEmail }, t);
    } catch (err) {
      const code = extractFirebaseErrorCode(err);
      const errKey = code ? mapFirebaseAuthErrorKey(code) : err instanceof Error && err.message === "err_invalid_email" ? "err_invalid_email" : "err_generic";
      toast.error(t(errKey));
    } finally {
      setBusy(false);
    }
  };

  const handleCredentialsSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || oauthBusy) return;

    if (mode === "forgot") {
      await handleForgotSubmit(e);
      return;
    }

    if (mode === "signin") {
      const emailInput = normalizeEmail(f.identifier ?? "");
      const password = f.password ?? "";
      if (!isValidEmail(emailInput) || !password) {
        toast.error(t("err_bad_login"));
        return;
      }

      setBusy(true);
      try {
        const res = await postLocalAuth({
          action: "signin",
          kind,
          identifier: emailInput,
          password,
        });
        if (res.ok) {
          notifyAuthSuccess({ kind: "signin", identifier: res.user?.email || emailInput }, t);
          await qc.invalidateQueries();
          navigate({ to: "/dashboard" });
          return;
        }

        // If user signed up via Firebase Auth or recovered password via Firebase email link, verify via Firebase Auth and sync session
        if (res.errorKey === "err_bad_login" || res.errorKey === "err_no_password_account") {
          try {
            const cred = await signInWithEmailAndPassword(auth, emailInput, password);
            const idToken = await cred.user.getIdToken(true);
            const synced = await postLocalAuth({
              action: "sync-firebase-password",
              idToken,
              password,
              kind,
            });
            if (synced.ok) {
              notifyAuthSuccess({ kind: "signin", identifier: synced.user?.email || emailInput }, t);
              await qc.invalidateQueries();
              navigate({ to: "/dashboard" });
              return;
            }
            if (synced.errorKey) {
              toast.error(t(synced.errorKey as MsgKey));
              return;
            }
          } catch {
            // Fall through to standard error toast below
          }
        }

        toast.error(t((res.errorKey as MsgKey) || "err_bad_login"));
      } catch (err) {
        toast.error(err instanceof Error ? err.message : t("err_generic"));
      } finally {
        setBusy(false);
      }
      return;
    }

    // mode === "signup"
    const email = (f.email ?? "").trim();
    const password = f.password ?? "";
    const confirmPassword = f.confirm_password ?? "";

    if (kind === "company") {
      if (!f.company_name?.trim()) return toast.error(t("v_company_name"));
      if (!f.registration_number?.trim()) return toast.error(t("v_reg_no"));
      if (!f.phone?.trim() || !isValidSriLankanOrIntlPhone(f.phone)) return toast.error(t("v_phone"));
      if (!f.full_name?.trim()) return toast.error(t("v_contact"));
      if (!f.address?.trim()) return toast.error(t("v_address"));
      if (!districts.length) return toast.error(t("v_service_districts"));
    } else {
      if (!f.full_name?.trim()) return toast.error(t("v_full_name"));
      if (f.phone?.trim() && !isValidSriLankanOrIntlPhone(f.phone)) return toast.error(t("v_phone"));
      if (!f.district?.trim()) return toast.error(t("v_district"));
    }

    if (!isValidEmail(email)) return toast.error(t("v_email"));
    const pwErr = validatePassword(password);
    if (pwErr) return toast.error(t(pwErr));
    if (password !== confirmPassword) return toast.error(t("v_password_match"));

    setBusy(true);
    try {
      let firebaseIdToken: string | undefined;
      try {
        const fbCred = await createUserWithEmailAndPassword(auth, normalizeEmail(email), password);
        firebaseIdToken = await fbCred.user.getIdToken(true);
      } catch {
        // Continue with Cloud SQL registration even if Email/Password isn't enabled in Firebase Console yet
      }

      const res = await postLocalAuth({
        action: "signup",
        kind,
        email,
        password,
        language,
        district: kind === "company" ? f.address?.trim() : f.district?.trim(),
        full_name: f.full_name?.trim(),
        phone: f.phone?.trim() || undefined,
        company_name: kind === "company" ? f.company_name?.trim() : undefined,
        registration_number: kind === "company" ? f.registration_number?.trim() : undefined,
        service_districts: kind === "company" ? districts : undefined,
        firebaseIdToken,
      });

      if (!res.ok) {
        toast.error(t((res.errorKey as MsgKey) || "err_generic"));
        return;
      }

      notifyAuthSuccess({ kind: "register", identifier: email }, t);
      await qc.invalidateQueries();
      navigate({ to: "/dashboard" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("err_generic"));
    } finally {
      setBusy(false);
    }
  };

  const completeFirebaseOAuth = async (
    fbUser: FirebaseUser,
    opts: { kind: Kind; language?: string; district?: string; full_name?: string; phone?: string },
  ) => {
    try {
      const idToken = await fbUser.getIdToken(true);
      const res = await postLocalAuth({
        action: "sync-firebase-oauth",
        idToken,
        kind: opts.kind,
        language: opts.language,
        district: opts.district,
        full_name: opts.full_name || fbUser.displayName || undefined,
        phone: opts.phone || undefined,
      });

      if (!res.ok) {
        await signOut(auth).catch(() => {});
        toast.error(t((res.errorKey as MsgKey) || "err_oauth_server_sync"));
        return;
      }

      if (res.isNew) {
        notifyAuthSuccess({ kind: "register", identifier: fbUser.email }, t);
      } else {
        notifyAuthSuccess({ kind: "signin", identifier: fbUser.email || fbUser.displayName }, t);
      }
      await qc.invalidateQueries();
      navigate({ to: "/dashboard" });
    } catch (syncErr) {
      console.error("OAuth profile sync failed:", syncErr);
      await signOut(auth).catch(() => {});
      toast.error(t("err_oauth_server_sync"));
    }
  };

  useEffect(() => {
    let active = true;
    void getRedirectResult(auth)
      .then(async (result) => {
        if (!active || !result?.user) return;
        const pending = readPendingGoogleAuth();
        clearPendingGoogleAuth();
        setOauthBusy("google");
        try {
          await completeFirebaseOAuth(result.user, {
            kind: pending?.kind ?? "customer",
            language: pending?.language ?? language,
            district: pending?.district,
          });
        } finally {
          if (active) setOauthBusy(null);
        }
      })
      .catch((err) => {
        if (!active) return;
        const code = extractFirebaseErrorCode(err);
        if (!code || code === "auth/no-auth-event") return;
        const errKey = mapOAuthPopupError("google", err);
        if (!errKey) return;
        if (errKey === "err_oauth_unauthorized_domain") {
          const domain = typeof window !== "undefined" ? window.location.hostname : "";
          toast.error(t("err_oauth_unauthorized_domain", { domain }));
        } else {
          toast.error(t(errKey));
        }
      });
    return () => {
      active = false;
    };
    // Run once on mount to complete any pending OAuth redirect flow
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signInWithProvider = async (providerKind: OAuthProviderKind) => {
    if (!allowsSocialLogin(kind) || oauthBusy || busy) return;
    setOauthBusy(providerKind);
    try {
      const provider = providerKind === "apple" ? appleAuthProvider : googleAuthProvider;
      let fbUser: FirebaseUser;
      try {
        const cred = await signInWithPopup(auth, provider);
        fbUser = cred.user;
      } catch (popupErr) {
        const code = extractFirebaseErrorCode(popupErr);
        if ((code === "auth/popup-blocked" || code === "auth/web-storage-unsupported") && !isEmbeddedFrame()) {
          savePendingGoogleAuth({
            kind,
            language,
            district: f.district || undefined,
          });
          await signInWithRedirect(auth, provider);
          return;
        }
        const errKey = mapOAuthPopupError(providerKind, popupErr);
        if (!errKey) return;
        if (errKey === "err_oauth_unauthorized_domain") {
          const domain = typeof window !== "undefined" ? window.location.hostname : "";
          toast.error(t("err_oauth_unauthorized_domain", { domain }));
        } else {
          toast.error(t(errKey));
        }
        return;
      }

      await completeFirebaseOAuth(fbUser, {
        kind,
        language,
        district: f.district || undefined,
        full_name: f.full_name?.trim() || fbUser.displayName || undefined,
        phone: f.phone?.trim() || undefined,
      });
    } finally {
      setOauthBusy(null);
    }
  };

  const handleSocialOptionClick = (option: SocialLoginOption) => {
    if (isLiveOAuthProvider(option.id)) {
      void signInWithProvider(option.id);
      return;
    }
    const providerName = option.id === "facebook" ? "Facebook" : "Microsoft";
    toast.info(t(option.placeholderToastKey ?? "social_placeholder_notice", { provider: providerName }));
  };

  const viewKey = currentUser ? "current" : `${mode}-${kind}`;

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden lg:sticky lg:top-0 lg:block lg:h-screen">
        <img src={hero} alt="" className="animate-hero-drift absolute inset-0 size-full object-cover" />
        <div className="absolute inset-0 bg-hero-overlay" />
        <div className="absolute bottom-10 left-12 right-12 text-navy-foreground">
          <p className="animate-rise font-mono text-xs uppercase tracking-[0.3em] text-gold">{t("tagline")}</p>
          <h2 className="animate-rise-1 mt-3 text-4xl font-extrabold text-balance">{t("auth_hero_title")}</h2>
          <p className="animate-rise-2 mt-3 max-w-md text-sm text-navy-foreground/85">{t("hero_body")}</p>
        </div>
      </div>
      <div className="flex min-w-0 flex-col px-4 py-4 sm:px-12 sm:py-5">
        <div className="flex items-center justify-between gap-2 sm:gap-3">
          <Logo />
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <LanguageSwitcher compactOnMobile />
          </div>
        </div>
        <div className="mx-auto flex w-full min-w-0 max-w-md flex-1 flex-col justify-center py-5 sm:py-6">
          <AnimatePresence mode="wait" initial={false}>
            {currentUser ? (
              <motion.div
                key="current"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25, ease: EASE_OUT }}
                className="text-center"
              >
                <p className="text-muted-foreground">{t("signed_in_as")}</p>
                <p className="mt-1 break-all font-semibold">{currentUser.email || currentUser.displayName}</p>
                <div className="mt-6 flex flex-col gap-3">
                  <Button size="lg" onClick={() => navigate({ to: "/dashboard" })}>{t("go_to_dashboard")}</Button>
                  <Button size="lg" variant="outline" onClick={switchAccount}>{t("use_other_account")}</Button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="auth-form"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.24, ease: EASE_OUT }}
              >
                <motion.div
                  key={`head-${mode}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, ease: EASE_OUT }}
                >
                  <h1 className="text-3xl font-extrabold">
                    {mode === "forgot" ? t("reset_title") : mode === "signin" ? t("welcome_back") : t("create_account_title")}
                  </h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {mode === "forgot" ? t("forgot_sub") : mode === "signup" ? t("signup_sub") : t("signin_sub")}
                  </p>
                </motion.div>

                {mode !== "forgot" && (
                  <>
                    <Tabs value={kind} onValueChange={(v) => setKind(v as Kind)} className="mt-4">
                      <TabsList className="grid h-auto w-full grid-cols-2 p-1">
                        <TabsTrigger value="customer" className="h-auto min-h-9 whitespace-normal py-1.5 text-center text-xs leading-tight sm:text-sm">{t("homeowner")}</TabsTrigger>
                        <TabsTrigger value="company" className="h-auto min-h-9 whitespace-normal py-1.5 text-center text-xs leading-tight sm:text-sm">{t("construction_company")}</TabsTrigger>
                      </TabsList>
                    </Tabs>

                    {allowsSocialLogin(kind) ? (
                      <>
                        <div className="mt-4 grid gap-2.5" role="group" aria-label="Social sign in methods">
                          {SOCIAL_LOGIN_OPTIONS.filter((o) => o.mode === "oauth").map((option) => (
                            <Button
                              key={option.id}
                              type="button"
                              variant="outline"
                              size="lg"
                              disabled={Boolean(oauthBusy) || busy}
                              onClick={() => handleSocialOptionClick(option)}
                              className="h-10 w-full justify-center gap-3 font-semibold shadow-soft transition-shadow hover:shadow-lift"
                            >
                              {oauthBusy === option.id ? <Loader2 className="size-4 animate-spin" /> : <SocialBrandMark id={option.id} />}
                              <span className="truncate">
                                {oauthBusy === option.id && option.busyKey ? t(option.busyKey) : t(option.labelKey)}
                              </span>
                            </Button>
                          ))}

                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            {SOCIAL_LOGIN_OPTIONS.filter((o) => o.mode === "placeholder").map((option) => (
                              <Button
                                key={option.id}
                                type="button"
                                variant="outline"
                                size="lg"
                                disabled={Boolean(oauthBusy) || busy}
                                onClick={() => handleSocialOptionClick(option)}
                                aria-description={t("social_preview_label")}
                                title={`${t(option.labelKey)} (${t("social_preview_label")})`}
                                className="h-10 w-full justify-center gap-2.5 border-dashed border-border/80 bg-muted/20 px-3 font-medium text-muted-foreground shadow-none transition-colors hover:border-border hover:bg-muted/45 hover:text-foreground"
                              >
                                <SocialBrandMark id={option.id} />
                                <span className="truncate text-[13px]">{t(option.labelKey)}</span>
                              </Button>
                            ))}
                          </div>
                        </div>

                        <div className="relative my-3.5 flex items-center justify-center text-xs text-muted-foreground">
                          <span className="absolute inset-x-0 h-px bg-border" aria-hidden="true" />
                          <span className="relative bg-background px-3">
                            {t("or_with_email")}
                          </span>
                        </div>
                      </>
                    ) : (
                      <p className="my-4 rounded-lg border border-border bg-muted/35 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
                        {t("company_credentials_note")}
                      </p>
                    )}
                  </>
                )}

                {mode === "forgot" ? (
                  <div className="mt-5">
                    {resetSentTo ? (
                      <div className="grid gap-4 rounded-xl border bg-card p-5 shadow-soft">
                        <div className="flex items-start gap-3">
                          <MailCheck className="mt-0.5 size-5 shrink-0 text-primary" />
                          <div>
                            <p className="font-semibold">{t("reset_sent")}</p>
                            <p className="mt-1 break-all font-mono text-xs text-muted-foreground">{resetSentTo}</p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button type="button" variant="outline" size="sm" onClick={() => setResetSentTo(null)}>
                            {t("reset_resend")}
                          </Button>
                          <Button type="button" size="sm" onClick={() => { setResetSentTo(null); setMode("signin"); }}>
                            {t("back_to_signin")}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <form onSubmit={handleForgotSubmit} className="grid gap-3" noValidate>
                        <Field id="forgot-email" label={t("forgot_email_label")}>
                          <Input
                            id="forgot-email"
                            type="email"
                            autoComplete="email"
                            placeholder="you@example.com"
                            value={f.reset_email ?? ""}
                            onChange={set("reset_email")}
                          />
                        </Field>
                        <p className="text-xs text-muted-foreground">{t("forgot_hint")}</p>
                        <Button type="submit" size="lg" disabled={busy} className="mt-1 h-11 w-full font-semibold">
                          {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                          <span>{busy ? t("please_wait") : t("send_reset")}</span>
                        </Button>
                      </form>
                    )}
                  </div>
                ) : (
                <form
                  key={viewKey}
                  onSubmit={handleCredentialsSubmit}
                  className="grid gap-3"
                  noValidate
                >
                    {mode === "signin" ? (
                      <>
                        <Field id="auth-identifier" label={t("email")}>
                          <Input
                            id="auth-identifier"
                            type="email"
                            autoComplete="email"
                            placeholder="you@example.com"
                            value={f.identifier ?? ""}
                            onChange={set("identifier")}
                          />
                        </Field>
                        <div className="grid gap-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <Label htmlFor="auth-password">{t("password")}</Label>
                            <button
                              type="button"
                              onClick={openForgotMode}
                              className="text-xs font-medium text-primary transition-opacity hover:opacity-80"
                            >
                              {t("forgot_password")}
                            </button>
                          </div>
                          <PasswordInput
                            id="auth-password"
                            autoComplete="current-password"
                            showLabel={t("show_password")}
                            hideLabel={t("hide_password")}
                            value={f.password ?? ""}
                            onChange={set("password")}
                          />
                        </div>
                        <Button type="submit" size="lg" disabled={busy || Boolean(oauthBusy)} className="mt-1 h-11 w-full font-semibold">
                          {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                          <span>{busy ? t("please_wait") : t("sign_in")}</span>
                        </Button>
                      </>
                    ) : (
                      <>
                        {kind === "company" ? (
                          <>
                            <Field id="auth-company-name" label={t("company_name")}>
                              <Input id="auth-company-name" value={f.company_name ?? ""} onChange={set("company_name")} />
                            </Field>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              <Field id="auth-reg-no" label={t("registration_no")}>
                                <Input id="auth-reg-no" value={f.registration_number ?? ""} onChange={set("registration_number")} />
                              </Field>
                              <Field id="auth-phone" label={t("phone")}>
                                <Input id="auth-phone" inputMode="tel" placeholder="0771234567" value={f.phone ?? ""} onChange={set("phone")} />
                              </Field>
                            </div>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              <Field id="auth-contact-person" label={t("contact_person")}>
                                <Input id="auth-contact-person" value={f.full_name ?? ""} onChange={set("full_name")} />
                              </Field>
                              <Field id="auth-address" label={t("business_address")}>
                                <Input id="auth-address" value={f.address ?? ""} onChange={set("address")} />
                              </Field>
                            </div>
                            <Field label={t("service_districts")}>
                              <div className="flex max-h-24 flex-wrap gap-1.5 overflow-auto rounded-md border p-2">
                                {DISTRICTS.map((d) => (
                                  <button
                                    type="button"
                                    key={d}
                                    aria-pressed={districts.includes(d)}
                                    onClick={() => setDistricts(districts.includes(d) ? districts.filter((x) => x !== d) : [...districts, d])}
                                    className={`rounded-md border px-2 py-0.5 text-xs transition-all active:scale-95 ${districts.includes(d) ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent/60"}`}
                                  >
                                    {districtName(lang, d)}
                                  </button>
                                ))}
                              </div>
                            </Field>
                          </>
                        ) : (
                          <>
                            <Field id="auth-full-name" label={t("full_name")}>
                              <Input id="auth-full-name" autoComplete="name" value={f.full_name ?? ""} onChange={set("full_name")} />
                            </Field>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              <Field id="auth-phone" label={t("mobile")}>
                                <Input id="auth-phone" inputMode="tel" placeholder="0771234567" value={f.phone ?? ""} onChange={set("phone")} />
                              </Field>
                              <Field label={t("district")}>
                                <Select value={f.district} onValueChange={(v) => setF((prev) => ({ ...prev, district: v }))}>
                                  <SelectTrigger aria-label={t("district")}><SelectValue placeholder={t("select")} /></SelectTrigger>
                                  <SelectContent>{DISTRICTS.map((d) => <SelectItem key={d} value={d}>{districtName(lang, d)}</SelectItem>)}</SelectContent>
                                </Select>
                              </Field>
                            </div>
                            <Field label={t("language")}>
                              <Select value={language} onValueChange={(v) => setLang(langFromProfile(v) ?? "en")}>
                                <SelectTrigger aria-label={t("language")}><SelectValue /></SelectTrigger>
                                <SelectContent>{LANGS.map((l) => <SelectItem key={l.code} value={l.profile}>{l.label}</SelectItem>)}</SelectContent>
                              </Select>
                            </Field>
                          </>
                        )}

                        <Field id="auth-email" label={t("email")}>
                          <Input
                            id="auth-email"
                            type="email"
                            autoComplete="email"
                            placeholder="you@example.com"
                            value={f.email ?? ""}
                            onChange={set("email")}
                          />
                        </Field>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Field id="auth-password" label={t("password")}>
                            <PasswordInput
                              id="auth-password"
                              autoComplete="new-password"
                              showLabel={t("show_password")}
                              hideLabel={t("hide_password")}
                              value={f.password ?? ""}
                              onChange={set("password")}
                            />
                          </Field>
                          <Field id="auth-confirm-password" label={t("confirm_password")}>
                            <PasswordInput
                              id="auth-confirm-password"
                              autoComplete="new-password"
                              showLabel={t("show_password")}
                              hideLabel={t("hide_password")}
                              value={f.confirm_password ?? ""}
                              onChange={set("confirm_password")}
                            />
                          </Field>
                        </div>

                        <Button type="submit" size="lg" disabled={busy || Boolean(oauthBusy)} className="mt-1 h-11 w-full font-semibold">
                          {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                          <span>{busy ? t("please_wait") : t("create_account_btn")}</span>
                        </Button>
                      </>
                    )}
                  </form>
                )}

                <div className="mt-5 flex flex-wrap justify-between gap-2 text-sm">
                  {mode === "forgot" ? (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1.5 font-medium text-primary transition-opacity hover:opacity-80"
                      onClick={() => { setResetSentTo(null); setMode("signin"); }}
                    >
                      <ArrowLeft className="size-3.5" />
                      {t("back_to_signin")}
                    </button>
                  ) : mode === "signin" ? (
                    <>
                      <button type="button" className="font-medium text-primary transition-opacity hover:opacity-80" onClick={() => setMode("signup")}>
                        {t("create_an_account")}
                      </button>
                      <Link to="/reset-password" className="text-muted-foreground transition-colors hover:text-foreground">
                        {t("forgot_password")}
                      </Link>
                    </>
                  ) : (
                    <button type="button" className="font-medium text-primary transition-opacity hover:opacity-80" onClick={() => setMode("signin")}>
                      {t("have_account")}
                    </button>
                  )}
                </div>
                <p className="mt-5 text-xs text-muted-foreground">
                  {t("agree_pre")} <Link to="/terms" className="underline">{t("terms")}</Link> {t("agree_and")} <Link to="/privacy" className="underline">{t("footer_privacy")}</Link>{lang === "en" ? "" : " "}{t("agree_post")}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function AppleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0 fill-current" aria-hidden="true">
      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
    </svg>
  );
}

function SocialBrandMark({ id }: { id: SocialLoginOption["id"] }) {
  if (id === "google") return <GoogleMark />;
  if (id === "apple") return <AppleMark />;
  if (id === "facebook") return <FacebookMark />;
  return <MicrosoftMark />;
}

function FacebookMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#1877F2" />
      <path
        fill="#FFFFFF"
        d="M13.6 19v-6.2h2.1l.3-2.4h-2.4V8.8c0-.7.2-1.2 1.2-1.2h1.3V5.5c-.2 0-1-.1-1.9-.1-1.9 0-3.2 1.1-3.2 3.3v1.7H9v2.4h2V19h2.6z"
      />
    </svg>
  );
}

function MicrosoftMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0" aria-hidden="true">
      <rect x="2" y="2" width="9.2" height="9.2" fill="#F25022" />
      <rect x="12.8" y="2" width="9.2" height="9.2" fill="#7FBA00" />
      <rect x="2" y="12.8" width="9.2" height="9.2" fill="#00A4EF" />
      <rect x="12.8" y="12.8" width="9.2" height="9.2" fill="#FFB900" />
    </svg>
  );
}

function Field({ id, label, children }: { id?: string; label: string; children: ReactNode }) {
  return <div className="grid gap-1.5"><Label htmlFor={id}>{label}</Label>{children}</div>;
}
