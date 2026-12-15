import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { Plus, FileUp, ShieldCheck, Clock, Trash2 } from "lucide-react";
import { useAccount } from "@/lib/session";
import { shouldAutoGrantCompanyPermission } from "@/lib/account";
import { approveOwnCompanyPermission } from "@/lib/company-permission.functions";
import { requestOwnCompanyPermission } from "@/lib/company-permission";
import {
  createProject,
  deleteProject,
  listMyProjects,
  saveMyVerificationDoc,
  updateMyProfileLanguageDistrict,
  uploadDocument,
} from "@/lib/db.functions";
import type { JsonObject } from "@/db/schema";
import { readFileAsBase64 } from "@/lib/file-upload";
import { clearPendingGoogleAuth, readPendingGoogleAuth } from "@/lib/google-auth";
import { AppShell, Empty } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DEFAULT_FINISHES, DEFAULT_LAND, DEFAULT_REQ } from "@/lib/buildora/types";
import { lkr } from "@/lib/buildora/units";
import { CompanyMarket } from "@/components/app/CompanyMarket";
import { AdminPanel } from "@/components/app/AdminPanel";
import { useT, type MsgKey } from "@/lib/i18n";
import { districtName } from "@/lib/i18n-domain";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard – Buildora" },
      { name: "description", content: "Your Buildora workspace." },
      { property: "og:title", content: "Dashboard – Buildora" },
      { property: "og:description", content: "Manage your house projects and construction quotations." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { user, account, ready } = useAccount();
  const { t } = useT();
  const qc = useQueryClient();
  const patchProfile = useServerFn(updateMyProfileLanguageDistrict);

  useEffect(() => {
    if (!ready || !user || !account) return;
    const pending = readPendingGoogleAuth();
    if (!pending) return;
    clearPendingGoogleAuth();
    const patch: { language?: string; district?: string } = {};
    if (pending.language && !account.profile?.language) patch.language = pending.language;
    if (pending.district && !account.profile?.district) patch.district = pending.district;
    if (Object.keys(patch).length > 0) {
      patchProfile({ data: patch }).then(() => qc.invalidateQueries({ queryKey: ["account"] }));
    }
  }, [ready, user, account, qc, patchProfile]);

  if (!ready || !account) return <AppShell title={t("loading")}><Skeleton className="h-40 w-full" /></AppShell>;
  if (account.role === "admin") return <AdminPanel />;
  if (account.role === "company") return <CompanyDashboard />;
  return <CustomerDashboard name={account.profile?.full_name ?? ""} />;
}

function CustomerDashboard({ name }: { name: string }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { t, lang } = useT();
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const fetchProjects = useServerFn(listMyProjects);
  const createProj = useServerFn(createProject);
  const removeProj = useServerFn(deleteProject);

  const { data, isLoading } = useQuery({
    queryKey: ["projects"],
    queryFn: () => fetchProjects(),
  });

  const create = async () => {
    setBusy(true);
    try {
      const p = await createProj({
        data: {
          name: t("new_home_name"),
          land: DEFAULT_LAND as unknown as JsonObject,
          requirements: DEFAULT_REQ as unknown as JsonObject,
          finishes: DEFAULT_FINISHES as unknown as JsonObject,
        },
      });
      await qc.invalidateQueries({ queryKey: ["projects"] });
      navigate({ to: "/projects/$id", params: { id: p.id } });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("err_generic"));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await removeProj({ data: { id: confirmDelete.id } });
      toast.success(t("project_deleted"));
      setConfirmDelete(null);
      qc.invalidateQueries({ queryKey: ["projects"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("err_generic"));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell
      title={`${t("welcome")}${name ? ", " + name.split(" ")[0] : ""}`}
      subtitle={t("your_projects")}
      actions={<Button onClick={create} disabled={busy}><Plus /> {t("new_project")}</Button>}
    >
      {isLoading ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-36" />)}</div> : !data?.length ? (
        <Empty title={t("no_projects")} body={t("no_projects_body")} action={<Button onClick={create} disabled={busy}><Plus /> {t("start_designing")}</Button>} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((p, idx) => {
            const est = p.estimate as { total?: number } | null;
            const district = districtName(lang, (p.land as { district?: string })?.district);
            return (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
                className="group flex flex-col justify-between rounded-xl border bg-card p-5 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift"
              >
                <div className="flex items-start justify-between gap-2">
                  <Link to="/projects/$id" params={{ id: p.id }} className="flex-1">
                    <h3 className="font-bold group-hover:text-primary">{p.name}</h3>
                    <p className="mt-2 font-mono text-xs text-muted-foreground">{district}</p>
                    <p className="mt-4 font-mono text-sm">{est?.total ? lkr(est.total) : t("no_estimate")}</p>
                  </Link>
                  <div className="flex items-center gap-1.5">
                    <Badge variant={p.status === "published" ? "default" : "secondary"}>{p.status === "draft" || p.status === "published" ? t(`status_${p.status}` as MsgKey) : p.status}</Badge>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8 text-muted-foreground hover:text-destructive"
                      aria-label={`${t("delete_project")}: ${p.name}`}
                      title={t("delete_project")}
                      onClick={() => setConfirmDelete({ id: p.id, name: p.name })}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
      <AlertDialog open={!!confirmDelete} onOpenChange={(o) => !o && !deleting && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("delete_project_confirm", { name: confirmDelete?.name ?? "" })}</AlertDialogTitle>
            <AlertDialogDescription>{t("delete_project_desc")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={remove} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleting ? t("deleting") : t("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}

function CompanyDashboard() {
  const { account } = useAccount();
  const { t } = useT();
  const qc = useQueryClient();
  const serverApproveOwn = useServerFn(approveOwnCompanyPermission);
  const uploadDocFn = useServerFn(uploadDocument);
  const saveVerDocFn = useServerFn(saveMyVerificationDoc);
  const autoAttemptedForId = useRef<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [autoChecking, setAutoChecking] = useState(false);
  const [rlsBlocked, setRlsBlocked] = useState(false);
  const p = account?.profile;

  useEffect(() => {
    if (!shouldAutoGrantCompanyPermission(p, autoAttemptedForId.current === p?.id)) return;
    autoAttemptedForId.current = p!.id;
    let active = true;
    setAutoChecking(true);
    requestOwnCompanyPermission(p!.id, () => serverApproveOwn())
      .then((res) => {
        if (!active) return;
        qc.invalidateQueries({ queryKey: ["account"] });
        if (res.verified) {
          setRlsBlocked(false);
          toast.success(t("toast_verified"));
        } else if (res.blockedReason === "rls_or_admin_required") {
          setRlsBlocked(true);
        }
      })
      .finally(() => {
        if (active) setAutoChecking(false);
      });
    return () => {
      active = false;
    };
  }, [p, qc, serverApproveOwn, t]);

  const upload = async (file: File) => {
    if (file.size > 20 * 1024 * 1024) return toast.error(t("file_too_big"));
    setUploading(true);
    try {
      const path = `${p!.id}/registration-${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`;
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
        p!.id,
        () => serverApproveOwn(),
        (docPath) => saveVerDocFn({ data: { path: docPath } }).then(() => undefined),
        path,
      );
      qc.invalidateQueries({ queryKey: ["account"] });
      if (res.verified) {
        setRlsBlocked(false);
        toast.success(t("toast_verified"));
      } else {
        setRlsBlocked(true);
        toast.success(t("doc_uploaded"));
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("err_generic"));
    } finally {
      setUploading(false);
    }
  };

  const verifyProfile = async () => {
    setUploading(true);
    try {
      const res = await requestOwnCompanyPermission(p!.id, () => serverApproveOwn());
      qc.invalidateQueries({ queryKey: ["account"] });
      if (res.verified) {
        setRlsBlocked(false);
        toast.success(t("toast_verified"));
      } else {
        setRlsBlocked(true);
        toast.info(t("verify_pending_admin"));
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <AppShell
      title={p?.company_name ?? t("footer_company")}
      subtitle={<span className="font-mono">{t("reg")} {p?.registration_number || "–"}</span>}
    >
      <div className="mb-6 flex flex-col gap-4 rounded-xl border bg-card p-4 shadow-soft sm:mb-8 sm:flex-row sm:flex-wrap sm:items-center sm:p-5">
        <div className="flex items-start gap-3 sm:flex-1 sm:items-center sm:gap-4">
          {p?.verified ? <ShieldCheck className="size-7 shrink-0 text-primary sm:size-8" /> : <Clock className="size-7 shrink-0 text-gold sm:size-8" />}
          <div className="min-w-0 flex-1">
            <p className="font-bold">
              {p?.verified
                ? t("verified_company")
                : autoChecking
                  ? t("auto_verifying_company")
                  : p?.verification_status === "pending"
                    ? t("verification_pending")
                    : p?.verification_status === "rejected"
                      ? t("verification_rejected")
                      : t("not_verified")}
            </p>
            <p className="text-sm text-muted-foreground">{p?.verified ? t("can_quote") : t("upload_note")}</p>
            {!p?.verified && rlsBlocked && (
              <p className="mt-1 text-xs text-muted-foreground">{t("verify_rls_blocked")}</p>
            )}
          </div>
        </div>
        {!p?.verified && (
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" onClick={verifyProfile} disabled={uploading || autoChecking}>
              <ShieldCheck className="size-4" />
              {t("verify_now")}
            </Button>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3.5 py-2 text-sm font-medium hover:bg-accent">
              <FileUp className="size-4" /> {uploading ? t("uploading") : t("upload_doc")}
              <input type="file" accept=".pdf,image/*" className="hidden" disabled={uploading} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
            </label>
          </div>
        )}
      </div>
      <CompanyMarket verified={!!p?.verified} />
    </AppShell>
  );
}
