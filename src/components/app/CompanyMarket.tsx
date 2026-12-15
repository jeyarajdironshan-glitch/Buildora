import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, ClipboardCheck, FileUp, Plus, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import { getCurrentAuthUid } from "@/lib/client-auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Empty } from "@/components/app/AppShell";
import { PlanView } from "@/components/app/PlanEditor";
import { reviewPlanForCompany } from "@/lib/ai.functions";
import { approveOwnCompanyPermission } from "@/lib/company-permission.functions";
import { requestOwnCompanyPermission } from "@/lib/company-permission";
import {
  listMarketProjects,
  listMyCompanyQuotations,
  saveMyVerificationDoc,
  uploadDocument,
  upsertCompanyQuotation,
} from "@/lib/db.functions";
import { readFileAsBase64 } from "@/lib/file-upload";
import {
  decodeQuoteDetails,
  encodeQuoteDetails,
  QUICK_PLAN_SUGGESTION_TEMPLATES,
  type PlanSuggestion,
  type PlanSuggestionCategory,
  type PlanVerdict,
} from "@/lib/buildora/company-review";
import { planWarnings } from "@/lib/buildora/planner";
import { lkr, fmt, sqmToSqft } from "@/lib/buildora/units";
import type { Plan, Land } from "@/lib/buildora/types";
import type { Estimate } from "@/lib/buildora/cost";
import { useT, type MsgKey } from "@/lib/i18n";
import { districtName, floorLabel, planWarningText, quoteStatus } from "@/lib/i18n-domain";

const SUGGESTION_CATEGORIES: PlanSuggestionCategory[] = ["layout", "ventilation", "structure", "setback", "cost", "finishes"];

export function CompanyMarket({ verified }: { verified: boolean }) {
  const qc = useQueryClient();
  const { t, lang } = useT();
  const aiReview = useServerFn(reviewPlanForCompany);
  const serverApproveOwn = useServerFn(approveOwnCompanyPermission);
  const fetchMarket = useServerFn(listMarketProjects);
  const fetchMyQuotes = useServerFn(listMyCompanyQuotations);
  const submitQuoteFn = useServerFn(upsertCompanyQuotation);
  const uploadDocFn = useServerFn(uploadDocument);
  const saveVerDocFn = useServerFn(saveMyVerificationDoc);
  const [open, setOpen] = useState<string | null>(null);
  const [planFloor, setPlanFloor] = useState(0);
  const [q, setQ] = useState({ amount: "", duration: "", notes: "" });
  const [verdict, setVerdict] = useState<PlanVerdict>("approved");
  const [feedback, setFeedback] = useState("");
  const [suggestions, setSuggestions] = useState<PlanSuggestion[]>([]);
  const [newSugCategory, setNewSugCategory] = useState<PlanSuggestionCategory>("layout");
  const [newSugRoom, setNewSugRoom] = useState("General plan");
  const [newSugNote, setNewSugNote] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const verifyNow = async () => {
    setVerifying(true);
    try {
      const uid = getCurrentAuthUid();
      if (!uid) return;
      const res = await requestOwnCompanyPermission(uid, () => serverApproveOwn());
      await qc.invalidateQueries({ queryKey: ["account"] });
      if (res.verified) {
        toast.success(t("toast_verified"));
      } else {
        toast.info(t("verify_pending_admin"));
      }
    } finally {
      setVerifying(false);
    }
  };

  const uploadDoc = async (file: File) => {
    if (file.size > 20 * 1024 * 1024) return toast.error(t("file_too_big"));
    setVerifying(true);
    try {
      const uid = getCurrentAuthUid();
      if (!uid) return;
      const path = `${uid}/registration-${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`;
      const dataBase64 = await readFileAsBase64(file);
      await uploadDocFn({
        data: {
          path,
          fileName: file.name,
          contentType: file.type || "application/octet-stream",
          sizeBytes: file.size,
          dataBase64,
        },
      });
      const res = await requestOwnCompanyPermission(
        uid,
        () => serverApproveOwn(),
        (docPath) => saveVerDocFn({ data: { path: docPath } }).then(() => undefined),
        path,
      );
      await qc.invalidateQueries({ queryKey: ["account"] });
      if (res.verified) {
        toast.success(t("toast_verified"));
      } else {
        toast.info(t("verify_pending_admin"));
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("err_generic"));
    } finally {
      setVerifying(false);
    }
  };

  const projects = useQuery({
    queryKey: ["market"],
    queryFn: () => fetchMarket(),
  });

  const quotes = useQuery({
    queryKey: ["my-quotes"],
    queryFn: () => fetchMyQuotes(),
  });

  const proj = projects.data?.find((p) => p.id === open);
  const plan = proj && (proj.plans as unknown as Plan[])[proj.selected_plan ?? 0];
  const projLand = proj ? (proj.land as unknown as Land) : null;
  const planWarns = plan && projLand ? planWarnings(plan, projLand) : [];
  const mine = (id: string) => quotes.data?.find((x) => x.project_id === id);

  const openProjectDialog = (p: NonNullable<typeof projects.data>[number]) => {
    const m = mine(p.id);
    const decoded = decodeQuoteDetails(m?.notes);
    setOpen(p.id);
    setPlanFloor(0);
    setQ({
      amount: m ? String(m.amount) : "",
      duration: m?.duration_months ? String(m.duration_months) : "",
      notes: decoded.inclusions,
    });
    setVerdict(decoded.verdict);
    setFeedback(decoded.feedback);
    setSuggestions(decoded.suggestions);
    setNewSugCategory("layout");
    setNewSugRoom("General plan");
    setNewSugNote("");
  };

  const addSuggestion = (category: PlanSuggestionCategory, room: string, note: string) => {
    const cleanNote = note.trim();
    if (!cleanNote) return;
    setSuggestions((prev) => [
      ...prev.slice(0, 11),
      {
        id: `sug-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        category,
        room: room.trim() || "General plan",
        note: cleanNote,
      },
    ]);
  };

  const runAiPlanReview = async () => {
    if (!proj || !plan || !projLand) return;
    setAiBusy(true);
    try {
      const res = await aiReview({
        data: {
          projectName: proj.name,
          district: projLand.district || "Colombo",
          landWidth: projLand.width,
          landLength: projLand.length,
          floors: plan.floors,
          rooms: plan.rooms.map((r) => ({ name: r.name, type: r.type, floor: r.floor, w: r.w, h: r.h })),
          warnings: planWarns.map((w) =>
            planWarningText(t, w, plan.unitsPerFloor ? "apartment" : "house", plan.parkingFloors ?? 1),
          ),
          lang,
        },
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setVerdict(res.review.verdict);
      setFeedback(res.review.feedback);
      setSuggestions((prev) => {
        const merged = [...prev];
        for (const item of res.review.suggestions) {
          if (!merged.some((x) => x.note.toLowerCase() === item.note.toLowerCase())) {
            merged.push(item);
          }
        }
        return merged.slice(0, 12);
      });
      toast.success(t("plan_feedback_label"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("err_generic"));
    } finally {
      setAiBusy(false);
    }
  };

  const submit = async () => {
    const amount = Number(q.amount);
    if (!(amount > 0)) return toast.error(t("quote_invalid"));
    setBusy(true);
    try {
      const uid = getCurrentAuthUid();
      if (!uid) return;
      if (!verified) {
        const perm = await requestOwnCompanyPermission(uid, () => serverApproveOwn());
        if (perm.verified) {
          await qc.invalidateQueries({ queryKey: ["account"] });
        }
      }
      const existing = mine(open!);
      const encodedNotes = encodeQuoteDetails({
        verdict,
        feedback,
        suggestions,
        inclusions: q.notes,
      });
      const res = await submitQuoteFn({
        data: {
          projectId: open!,
          amount,
          durationMonths: Number(q.duration) || null,
          notes: encodedNotes,
        },
      });
      if (!res.ok) {
        toast.error(t(res.errorKey));
        return;
      }
      toast.success(existing ? t("quote_updated") : t("quote_submitted"));
      qc.invalidateQueries({ queryKey: ["my-quotes"] });
      setOpen(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("err_generic"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h2 className="text-xl font-bold">{t("published_projects")}</h2>
      <div className="mt-4">
        {!projects.data?.length ? (
          <Empty title={t("no_published")} body={t("no_published_body")} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.data.map((p, idx) => {
              const land = p.land as unknown as Land;
              const est = p.estimate as unknown as Estimate | null;
              const m = mine(p.id);
              const details = m ? decodeQuoteDetails(m.notes) : null;
              return (
                <motion.button
                  key={p.id}
                  type="button"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
                  whileHover={{ y: -3 }}
                  onClick={() => openProjectDialog(p)}
                  className="rounded-xl border bg-card p-5 text-left shadow-soft transition-shadow hover:shadow-lift"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold">{p.name}</h3>
                    {m && <Badge variant={m.status === "accepted" ? "default" : "secondary"}>{quoteStatus(t, m.status)}</Badge>}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {districtName(lang, land.district)} · {land.location || t("location_on_request")}
                  </p>
                  <p className="mt-3 font-mono text-sm">
                    {est ? t("est_line", { a: fmt(sqmToSqft(est.area), 0), b: lkr(est.total) }) : "–"}
                  </p>
                  {details && (details.feedback || details.suggestions.length > 0) && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-primary">
                      <ClipboardCheck className="size-3.5" />
                      {t(`verdict_${details.verdict}` as MsgKey)} · {details.suggestions.length} {t("plan_suggestions_label").toLowerCase()}
                    </p>
                  )}
                </motion.button>
              );
            })}
          </div>
        )}
      </div>

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-x-hidden overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center justify-between gap-2 pr-7">
              <span>{proj?.name}</span>
              {proj?.estimate && (
                <span className="font-mono text-xs font-normal text-muted-foreground">
                  {t("buildora_estimate", { a: lkr((proj.estimate as unknown as Estimate).total) })}
                </span>
              )}
            </DialogTitle>
          </DialogHeader>

          {plan && projLand && (
            <div className="grid gap-3 rounded-xl border bg-muted/20 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold">{t("inspect_2d_plan")}</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {Array.from({ length: plan.floors }, (_, f) => (
                    <Button
                      key={f}
                      type="button"
                      size="sm"
                      variant={planFloor === f ? "default" : "outline"}
                      onClick={() => setPlanFloor(f)}
                    >
                      {floorLabel(t, f, plan.unitsPerFloor ? "apartment" : "house", plan.parkingFloors ?? 1)}
                    </Button>
                  ))}
                  <Button type="button" size="sm" variant="outline" disabled={aiBusy} onClick={runAiPlanReview}>
                    <Sparkles className="size-3.5" />
                    {aiBusy ? t("ai_reviewing_plan") : t("ai_review_plan")}
                  </Button>
                </div>
              </div>
              <div className="max-h-72 overflow-auto rounded-lg border bg-card">
                <PlanView plan={plan} land={projLand} floor={Math.min(planFloor, plan.floors - 1)} />
              </div>
              {planWarns.length > 0 && (
                <div className="rounded-lg border border-gold/40 bg-gold/10 p-2.5 text-xs">
                  <p className="flex items-center gap-1.5 font-semibold text-foreground">
                    <AlertTriangle className="size-3.5 text-gold" />
                    {t("validation")} ({planWarns.length})
                  </p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-muted-foreground">
                    {planWarns.slice(0, 4).map((w, i) => (
                      <li key={i}>{planWarningText(t, w, plan.unitsPerFloor ? "apartment" : "house", plan.parkingFloors ?? 1)}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* 2D Plan Feedback & Suggestions Section */}
          <div className="grid gap-4 rounded-xl border bg-card p-4">
            <div className="grid gap-3 md:grid-cols-[220px_1fr]">
              <div className="grid gap-1.5">
                <Label>{t("verdict_label")}</Label>
                <Select value={verdict} onValueChange={(v) => setVerdict(v as PlanVerdict)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="approved">{t("verdict_approved")}</SelectItem>
                    <SelectItem value="minor_changes">{t("verdict_minor_changes")}</SelectItem>
                    <SelectItem value="needs_revision">{t("verdict_needs_revision")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label>{t("plan_feedback_label")}</Label>
                <Textarea
                  rows={2}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder={t("plan_feedback_ph")}
                />
              </div>
            </div>

            <div className="grid gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label>{t("plan_suggestions_label")}</Label>
                <span className="text-xs text-muted-foreground">{t("sug_quick_presets")}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PLAN_SUGGESTION_TEMPLATES.map((preset) => (
                  <Button
                    key={preset.labelKey}
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-auto min-h-7 py-1 text-left text-xs whitespace-normal"
                    onClick={() => addSuggestion(preset.category, preset.room, preset.note)}
                  >
                    <Plus className="size-3 shrink-0" />
                    {t(preset.labelKey as MsgKey)}
                  </Button>
                ))}
              </div>

              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[140px_160px_1fr_auto]">
                <Select value={newSugCategory} onValueChange={(v) => setNewSugCategory(v as PlanSuggestionCategory)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SUGGESTION_CATEGORIES.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {t(`sug_cat_${cat}` as MsgKey)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  value={newSugRoom}
                  onChange={(e) => setNewSugRoom(e.target.value)}
                  placeholder={t("sug_room_label")}
                  list="plan-room-names"
                />
                {plan && (
                  <datalist id="plan-room-names">
                    <option value="General plan" />
                    {Array.from(new Set(plan.rooms.map((r) => r.name))).map((rn) => (
                      <option key={rn} value={rn} />
                    ))}
                  </datalist>
                )}
                <Input
                  value={newSugNote}
                  onChange={(e) => setNewSugNote(e.target.value)}
                  placeholder={t("sug_note_ph")}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addSuggestion(newSugCategory, newSugRoom, newSugNote);
                      setNewSugNote("");
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    addSuggestion(newSugCategory, newSugRoom, newSugNote);
                    setNewSugNote("");
                  }}
                >
                  <Plus className="size-4" />
                  {t("sug_add_btn")}
                </Button>
              </div>

              {suggestions.length > 0 && (
                <ul className="grid gap-2 pt-1">
                  {suggestions.map((s) => (
                    <li key={s.id} className="flex items-start justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-sm">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline" className="text-[11px]">
                            {t(`sug_cat_${s.category}` as MsgKey)}
                          </Badge>
                          <span className="font-medium">{s.room}</span>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">{s.note}</p>
                      </div>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="size-7 shrink-0 text-muted-foreground hover:text-destructive"
                        aria-label={`Remove ${s.room} suggestion`}
                        onClick={() => setSuggestions((prev) => prev.filter((item) => item.id !== s.id))}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Quotation Section */}
          <div className="grid gap-3 rounded-xl border bg-card p-4">
            <h4 className="flex items-center gap-2 text-sm font-bold">
              <CheckCircle2 className="size-4 text-primary" />
              {t("quote_section_title")}
            </h4>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label>{t("quote_amount")}</Label>
                <Input type="number" value={q.amount} onChange={(e) => setQ({ ...q, amount: e.target.value })} />
              </div>
              <div className="grid gap-1.5">
                <Label>{t("duration_months")}</Label>
                <Input type="number" value={q.duration} onChange={(e) => setQ({ ...q, duration: e.target.value })} />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label>{t("notes_inclusions")}</Label>
              <Textarea value={q.notes} onChange={(e) => setQ({ ...q, notes: e.target.value })} />
            </div>
            {!verified && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gold/40 bg-gold/10 p-3 text-xs">
                <p className="text-foreground">{t("must_verify")}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" size="sm" variant="outline" disabled={verifying} onClick={verifyNow}>
                    <ShieldCheck className="size-3.5 text-primary" />
                    {t("verify_now")}
                  </Button>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border bg-card px-2.5 py-1.5 text-xs font-medium hover:bg-accent">
                    <FileUp className="size-3.5" />
                    {t("upload_doc")}
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      className="hidden"
                      disabled={verifying}
                      onChange={(e) => e.target.files?.[0] && uploadDoc(e.target.files[0])}
                    />
                  </label>
                </div>
              </div>
            )}
            <Button disabled={busy || mine(open ?? "")?.status === "accepted"} onClick={submit}>
              {mine(open ?? "") ? t("update_quote") : t("submit_quote")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
