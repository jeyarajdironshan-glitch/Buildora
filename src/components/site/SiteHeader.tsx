import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signOutEverywhere } from "@/lib/client-auth";
import { useUser } from "@/lib/session";
import { shouldShowThemeSwitcher } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { ThemeSwitcher } from "./ThemeSwitcher";

const NAV = [
  { to: "/how-it-works", key: "nav_how" },
  { to: "/features", key: "nav_features" },
  { to: "/directory", key: "nav_directory" },
  { to: "/companies", key: "nav_companies" },
  { to: "/contact", key: "nav_contact" },
] as const;

export function Logo({ light }: { light?: boolean }) {
  return (
    <Link to="/" className="group flex min-w-0 items-center gap-1.5 whitespace-nowrap shrink-0 sm:gap-2.5">
      <motion.span
        whileHover={{ scale: 1.06, rotate: -2 }}
        whileTap={{ scale: 0.96 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="grid size-8 shrink-0 place-items-center rounded-xl border border-primary/30 bg-navy shadow-soft sm:size-9"
      >
        <svg viewBox="0 0 36 36" className="size-5 sm:size-6" fill="none" aria-hidden="true">
          <motion.path
            d="M5 15L18 7L31 15"
            stroke="var(--gold)"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0.2, opacity: 0.7 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          />
          <motion.path
            d="M9.5 14.5V28H20C24.2 28 26.8 25.8 26.8 22.4C26.8 19.9 25.2 18.2 22.9 17.5C24.7 16.8 25.7 15.4 25.7 13.5"
            stroke="var(--navy-foreground)"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0.3, opacity: 0.7 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.7, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          />
          <path d="M9.5 19H21" stroke="var(--primary)" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M14 23.3H20.4C22.1 23.3 23.1 22.4 23.1 21" stroke="var(--primary)" strokeWidth="1.9" strokeLinecap="round" />
          <motion.circle
            cx="28"
            cy="9.5"
            r="1.6"
            fill="var(--gold)"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.35, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
          />
        </svg>
      </motion.span>
      <motion.span
        initial={{ opacity: 0.92, x: -4 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="relative inline-flex items-baseline font-brand text-[0.8125rem] font-extrabold tracking-[0.02em] sm:text-[1.22rem] sm:tracking-[0.06em]"
      >
        <span className={cn(light ? "text-navy-foreground" : "text-foreground")}>BUILD</span>
        <span className="brand-wordmark-accent">ORA</span>
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 left-0 h-[2px] w-full origin-left scale-x-0 rounded-full bg-gold/80 transition-transform duration-200 group-hover:scale-x-100"
        />
      </motion.span>
    </Link>
  );
}

export function SiteHeader({ overlay }: { overlay?: boolean }) {
  const { user } = useUser();
  const { pathname } = useLocation();
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const showThemeSwitcher = shouldShowThemeSwitcher({
    isAuthenticated: Boolean(user),
    pathname,
    overlay,
  });
  const signOut = async () => {
    setOpen(false);
    await qc.cancelQueries();
    qc.clear();
    await signOutEverywhere();
    navigate({ to: "/auth", replace: true });
  };
  return (
    <header className={cn("z-40 w-full overflow-x-clip transition-colors", overlay ? "absolute inset-x-0 top-0" : "sticky top-0 border-b bg-background/85 backdrop-blur")}>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-5">
        <Logo light={overlay} />
        <nav className="hidden items-center gap-6 lg:flex">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className={cn(
                "nav-underline whitespace-nowrap shrink-0 text-sm font-medium transition-colors",
                overlay ? "text-navy-foreground/80 hover:text-navy-foreground" : "text-muted-foreground hover:text-foreground",
              )}
              activeProps={{ className: overlay ? "text-navy-foreground" : "text-foreground" }}
            >
              {t(n.key)}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 lg:flex shrink-0">
          {showThemeSwitcher && <ThemeSwitcher overlay={overlay} />}
          <LanguageSwitcher overlay={overlay} />
          {user ? (
            <>
              <Button asChild variant={overlay ? "glass" : "outline"} size="sm"><Link to="/dashboard">{t("dashboard")}</Link></Button>
              <Button variant={overlay ? "glass" : "ghost"} size="sm" onClick={signOut}>{t("sign_out")}</Button>
            </>
          ) : (
            <>
              <Button asChild variant={overlay ? "glass" : "ghost"} size="sm"><Link to="/auth">{t("sign_in")}</Link></Button>
              <Button asChild variant={overlay ? "gold" : "default"} size="sm" className="transition-transform active:scale-[0.98]"><Link to="/auth" search={{ mode: "signup" }}>{t("start_designing")}</Link></Button>
            </>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5 lg:hidden">
          {showThemeSwitcher && <ThemeSwitcher overlay={overlay} className="hidden sm:inline-flex" />}
          <LanguageSwitcher overlay={overlay} compactOnMobile />
          <button
            type="button"
            className={cn(
              "inline-flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors sm:size-10",
              overlay ? "text-navy-foreground hover:bg-navy-foreground/15" : "hover:bg-accent",
            )}
            onClick={() => setOpen(!open)}
            aria-label="Menu"
            aria-expanded={open}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden border-t bg-background text-foreground shadow-lift lg:hidden"
          >
            <div className="flex flex-col gap-1 px-4 py-4 sm:px-5">
              {NAV.map((n) => (
                <Link
                  key={n.to}
                  to={n.to}
                  onClick={() => setOpen(false)}
                  className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-foreground transition-colors hover:bg-accent"
                >
                  {t(n.key)}
                </Link>
              ))}
              {showThemeSwitcher && (
                <div className="mt-2 flex items-center justify-between border-t pt-3 sm:hidden">
                  <span className="text-sm font-medium text-muted-foreground">{t("theme_label")}</span>
                  <ThemeSwitcher />
                </div>
              )}
              <div className="mt-2 flex flex-col gap-2 border-t pt-3">
                {user ? (
                  <>
                    <Button asChild size="default" className="w-full justify-center">
                      <Link to="/dashboard" onClick={() => setOpen(false)}>{t("dashboard")}</Link>
                    </Button>
                    <Button type="button" variant="outline" size="default" className="w-full justify-center" onClick={signOut}>
                      {t("sign_out")}
                    </Button>
                  </>
                ) : (
                  <>
                    <Button asChild variant="outline" size="default" className="w-full justify-center">
                      <Link to="/auth" onClick={() => setOpen(false)}>{t("sign_in")}</Link>
                    </Button>
                    <Button asChild size="default" className="w-full justify-center">
                      <Link to="/auth" search={{ mode: "signup" }} onClick={() => setOpen(false)}>{t("start_designing")}</Link>
                    </Button>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

export function SiteFooter() {
  const { t } = useT();
  return (
    <footer className="bg-navy text-navy-foreground">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:gap-10 sm:px-5 sm:py-14 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo light />
          <p className="mt-3 max-w-sm text-sm text-navy-foreground/70">{t("footer_tagline")}</p>
        </div>
        <div className="flex flex-col gap-2 text-sm text-navy-foreground/70">
          <span className="font-display font-bold text-navy-foreground">{t("footer_platform")}</span>
          <Link to="/how-it-works" className="py-0.5 hover:text-navy-foreground">{t("nav_how")}</Link>
          <Link to="/features" className="py-0.5 hover:text-navy-foreground">{t("nav_features")}</Link>
          <Link to="/directory" className="py-0.5 hover:text-navy-foreground">{t("nav_directory")}</Link>
          <Link to="/companies" className="py-0.5 hover:text-navy-foreground">{t("footer_companies")}</Link>
        </div>
        <div className="flex flex-col gap-2 text-sm text-navy-foreground/70">
          <span className="font-display font-bold text-navy-foreground">{t("footer_company")}</span>
          <Link to="/about" className="py-0.5 hover:text-navy-foreground">{t("footer_about")}</Link>
          <Link to="/contact" className="py-0.5 hover:text-navy-foreground">{t("nav_contact")}</Link>
          <Link to="/privacy" className="py-0.5 hover:text-navy-foreground">{t("footer_privacy")}</Link>
          <Link to="/terms" className="py-0.5 hover:text-navy-foreground">{t("footer_terms")}</Link>
        </div>
      </div>
      <div className="border-t border-navy-foreground/10 px-4 py-5 text-center text-xs text-navy-foreground/50">© {new Date().getFullYear()} Buildora. {t("footer_rights")}</div>
    </footer>
  );
}

export function PublicPage({ title, kicker, children }: { title: string; kicker?: string; children: ReactNode }) {
  return (
    <div className="min-h-screen overflow-x-clip">
      <SiteHeader />
      <section className="blueprint-grid border-b">
        <div className="mx-auto max-w-4xl px-4 py-12 animate-rise sm:px-5 sm:py-16">
          {kicker && <p className="font-mono text-xs uppercase tracking-widest text-primary">{kicker}</p>}
          <h1 className="mt-2 break-words text-3xl font-extrabold sm:text-4xl md:text-5xl">{title}</h1>
        </div>
      </section>
      <main className="mx-auto max-w-4xl min-w-0 px-4 py-10 sm:px-5 sm:py-14">{children}</main>
      <SiteFooter />
    </div>
  );
}
