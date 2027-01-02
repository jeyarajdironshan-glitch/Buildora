import { useEffect, useRef, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Mail, Phone, ShieldCheck, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  buildDirectoryInquiryPayload,
  validateDirectoryInquiry,
  type DirectoryProfessional,
} from "@/lib/buildora/directory";
import { fmt } from "@/lib/buildora/units";
import { submitContactMessage } from "@/lib/db.functions";
import { useUser } from "@/lib/session";
import { useT } from "@/lib/i18n";
import { districtName } from "@/lib/i18n-domain";

export interface ContactProfessionalDialogProps {
  professional: DirectoryProfessional | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  focusInquiry?: boolean;
}

export function ContactProfessionalDialog({
  professional,
  open,
  onOpenChange,
  focusInquiry = true,
}: ContactProfessionalDialogProps) {
  const { t, lang } = useT();
  const { user } = useUser();
  const sendInquiry = useServerFn(submitContactMessage);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setMessage("");
    if (user) {
      setName((prev) => prev || user.displayName || "");
      setEmail((prev) => prev || user.email || "");
    }
    const raf = window.requestAnimationFrame(() => {
      if (contentRef.current) {
        contentRef.current.scrollTop = 0;
      }
      if (typeof window !== "undefined" && window.innerWidth >= 640 && focusInquiry) {
        nameInputRef.current?.focus({ preventScroll: true });
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [open, professional?.id, user, focusInquiry]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!professional || sending) return;

    const validationError = validateDirectoryInquiry({ name, email, message });
    if (validationError) {
      toast.error(t(validationError));
      return;
    }

    setSending(true);
    try {
      const payload = buildDirectoryInquiryPayload(professional, { name, email, message });
      await sendInquiry({ data: payload });
      toast.success(t("dir_inquiry_sent", { firm: professional.firmName }));
      setMessage("");
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("err_generic"));
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open && Boolean(professional)} onOpenChange={onOpenChange}>
      {professional && (
        <DialogContent
          ref={contentRef}
          data-testid="contact-professional-dialog"
          className="max-h-[90vh] max-w-2xl overflow-y-auto bg-card text-card-foreground shadow-2xl"
        >
          <DialogHeader className="text-left">
            <p className="font-mono text-[11px] uppercase tracking-wider text-primary">
              {t("dir_contact_pro")}
            </p>
            <div className="flex flex-wrap items-start justify-between gap-2 pr-7 sm:flex-nowrap sm:gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <DialogTitle className="font-display text-lg font-bold sm:text-xl">
                    {professional.firmName}
                  </DialogTitle>
                  {professional.verified && (
                    <ShieldCheck className="size-4 shrink-0 text-primary" aria-label={t("dir_verified_badge")} />
                  )}
                </div>
                <DialogDescription className="mt-1 text-sm text-muted-foreground">
                  {professional.name} ·{" "}
                  <span className="font-mono text-xs">{professional.registrationCode}</span> ·{" "}
                  {professional.locationCity}
                </DialogDescription>
              </div>
              <div className="flex shrink-0 items-center gap-1 font-mono text-sm tabular-nums">
                <Star className="size-4 fill-gold text-gold" aria-hidden="true" />
                <span className="font-bold">{professional.rating.toFixed(1)}</span>
                <span className="text-xs text-muted-foreground">
                  {t("dir_reviews_n", { n: professional.reviewCount })}
                </span>
              </div>
            </div>
          </DialogHeader>

          <div className="mt-2 grid gap-5">
            <p className="text-sm leading-relaxed text-muted-foreground">{professional.bio}</p>

            {/* Key facts row */}
            <div className="grid grid-cols-2 gap-3 border-y py-3 text-sm sm:grid-cols-3">
              <div>
                <div className="text-xs text-muted-foreground">{t("dir_indicative_rate")}</div>
                <div className="mt-0.5 font-mono text-xs font-semibold tabular-nums">
                  {professional.indicativeRate}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">{t("dir_service_coverage")}</div>
                <div className="mt-0.5 text-xs font-medium">
                  {professional.serviceDistricts.map((d) => districtName(lang, d)).join(", ")}
                </div>
              </div>
                <div className="col-span-2 min-w-0 sm:col-span-1">
                <div className="text-xs text-muted-foreground">{t("contact_label")}</div>
                <div className="mt-0.5 flex flex-col gap-0.5 font-mono text-xs">
                  <span className="inline-flex items-center gap-1">
                    <Phone className="size-3 shrink-0 text-primary" aria-hidden="true" /> {professional.phone}
                  </span>
                  <span className="inline-flex min-w-0 items-center gap-1 break-all">
                    <Mail className="size-3 shrink-0 text-primary" aria-hidden="true" /> {professional.email}
                  </span>
                </div>
              </div>
            </div>

            {/* Capabilities */}
            {professional.highlights.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t("dir_highlights")}
                </h4>
                <ul className="mt-2 grid gap-1.5 text-sm sm:grid-cols-2">
                  {professional.highlights.map((h) => (
                    <li key={h} className="flex items-center gap-2">
                      <ShieldCheck className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Recent Sri Lankan projects */}
            {professional.recentProjects.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t("dir_recent_projects")}
                </h4>
                <div className="mt-2 divide-y rounded-lg border">
                  {professional.recentProjects.map((rp) => (
                    <div key={rp.title} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                      <div>
                        <div className="font-medium">{rp.title}</div>
                        <div className="text-xs text-muted-foreground">{rp.location}</div>
                      </div>
                      <div className="font-mono text-xs tabular-nums text-muted-foreground">
                        {fmt(rp.areaSqft, 0)} {t("u_sqft")} · {rp.year}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Reviews */}
            {professional.reviews.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t("dir_client_reviews")}
                </h4>
                <div className="mt-2 grid gap-2">
                  {professional.reviews.map((rev) => (
                    <div key={rev.id} className="rounded-lg border bg-muted/30 p-3 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">
                          {rev.reviewerName} ·{" "}
                          <span className="text-xs font-normal text-muted-foreground">
                            {districtName(lang, rev.district)}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums">
                          <Star className="size-3 fill-gold text-gold" aria-hidden="true" /> {rev.rating.toFixed(1)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">{rev.projectSummary}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Initial Inquiry Form */}
            <form onSubmit={handleSubmit} className="grid gap-3 border-t pt-4" noValidate>
              <h4 className="text-sm font-bold">{t("dir_inquiry_title")}</h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="dir-inq-name">{t("dir_inquiry_name")}</Label>
                  <Input
                    ref={nameInputRef}
                    id="dir-inq-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="dir-inq-email">{t("dir_inquiry_email")}</Label>
                  <Input
                    id="dir-inq-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="dir-inq-msg">{t("dir_inquiry_msg")}</Label>
                <Textarea
                  id="dir-inq-msg"
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={t("dir_inquiry_msg_ph")}
                />
              </div>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => onOpenChange(false)}>
                  {t("cancel")}
                </Button>
                <Button type="submit" className="w-full sm:w-auto" disabled={sending}>
                  {sending ? t("dir_inquiry_sending") : t("dir_inquiry_send")}
                </Button>
              </div>
            </form>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
