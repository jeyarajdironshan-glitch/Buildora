import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { getAuthBearerToken } from "@/lib/client-auth";
import { pendingCompanyIds } from "@/lib/account";
import { approveAllRegisteredCompanies } from "@/lib/company-permission.functions";
import { getAdminDashboardData, setCompanyVerification } from "@/lib/db.functions";
import { AppShell } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { lkr } from "@/lib/buildora/units";
import { useT, type MsgKey } from "@/lib/i18n";

export function AdminPanel() {
  const qc = useQueryClient();
  const { t } = useT();
  const fetchAdminData = useServerFn(getAdminDashboardData);
  const decideFn = useServerFn(setCompanyVerification);
  const serverApproveAll = useServerFn(approveAllRegisteredCompanies);
  const [approvingAll, setApprovingAll] = useState(false);

  const { data } = useQuery({
    queryKey: ["admin"],
    queryFn: () => fetchAdminData(),
  });

  const companyIds = new Set(data?.roles.filter((r) => r.role === "company").map((r) => r.user_id));
  const companies = data?.profiles.filter((p) => companyIds.has(p.id)) ?? [];
  const pendingIds = pendingCompanyIds(companies);

  const decide = async (id: string, ok: boolean) => {
    try {
      await decideFn({ data: { companyId: id, approved: ok } });
      toast.success(ok ? t("toast_verified") : t("toast_rejected"));
      qc.invalidateQueries({ queryKey: ["admin"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("err_generic"));
    }
  };

  const approveAll = async () => {
    if (!pendingIds.length) return;
    setApprovingAll(true);
    try {
      const serverRes = await serverApproveAll();
      if (serverRes?.ok) {
        toast.success(t("toast_all_verified", { n: serverRes.count || pendingIds.length }));
        qc.invalidateQueries({ queryKey: ["admin"] });
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("err_generic"));
    } finally {
      setApprovingAll(false);
    }
  };

  const viewDoc = async (path: string) => {
    const token = await getAuthBearerToken();
    if (!token) return toast.error(t("err_generic"));
    const res = await fetch(`/api/documents?path=${encodeURIComponent(path)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return toast.error(t("err_generic"));
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank");
  };

  const stats = [
    [t("stat_customers"), data?.roles.filter((r) => r.role === "customer").length],
    [t("stat_companies"), companies.length],
    [t("stat_projects"), data?.projects.length],
    [t("stat_published"), data?.projects.filter((p) => p.status === "published").length],
    [t("stat_quotations"), data?.quotes.length],
  ];

  const verStatus = (verified: boolean | null, status: string | null) => {
    if (verified) return t("vs_verified");
    if (status === "pending" || status === "rejected") return t(`vs_${status}` as MsgKey);
    return t("vs_none");
  };

  return (
    <AppShell title={t("admin_title")} subtitle={t("admin_sub")}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
        {stats.map(([k, v]) => (
          <div key={String(k)} className="rounded-xl border bg-card p-4 shadow-soft sm:p-5">
            <p className="text-xs text-muted-foreground">{k}</p>
            <p className="font-mono text-2xl tabular-nums">{v ?? "–"}</p>
          </div>
        ))}
      </div>
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 sm:mt-10">
        <h2 className="text-xl font-bold">{t("footer_companies")}</h2>
        {pendingIds.length > 0 && (
          <Button size="sm" onClick={approveAll} disabled={approvingAll} className="whitespace-nowrap">
            <ShieldCheck className="size-4" />
            {approvingAll ? t("approving_all") : t("approve_all_companies", { n: pendingIds.length })}
          </Button>
        )}
      </div>
      <div className="mt-3 overflow-hidden rounded-xl border bg-card">
        <Table>
          <TableHeader><TableRow><TableHead>{t("th_company")}</TableHead><TableHead>{t("registration_no")}</TableHead><TableHead>{t("th_status")}</TableHead><TableHead>{t("th_document")}</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>
            {companies.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="min-w-[160px] font-medium">{c.company_name}<div className="text-xs text-muted-foreground">{c.full_name} · {c.phone}</div></TableCell>
                <TableCell className="whitespace-nowrap font-mono">{c.registration_number}</TableCell>
                <TableCell><Badge variant={c.verified ? "default" : "secondary"}>{verStatus(c.verified, c.verification_status)}</Badge></TableCell>
                <TableCell>{c.verification_doc ? <Button size="sm" variant="link" onClick={() => viewDoc(c.verification_doc!)}>{t("view")}</Button> : "–"}</TableCell>
                <TableCell className="space-x-2 whitespace-nowrap text-right">
                  <Button size="sm" onClick={() => decide(c.id, true)} disabled={c.verified}>{t("approve")}</Button>
                  <Button size="sm" variant="outline" onClick={() => decide(c.id, false)}>{t("reject")}</Button>
                </TableCell>
              </TableRow>
            ))}
            {!companies.length && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">{t("no_companies")}</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
      <h2 className="mt-10 text-xl font-bold">{t("stat_quotations")}</h2>
      <p className="mt-1 font-mono text-sm text-muted-foreground">{t("total_quoted", { a: lkr(data?.quotes.reduce((s, q) => s + Number(q.amount), 0) ?? 0) })}</p>
      <h2 className="mt-10 text-xl font-bold">{t("contact_messages")}</h2>
      <div className="mt-3 space-y-2">
        {data?.msgs.map((m) => <div key={m.id} className="rounded-lg border bg-card p-4 text-sm"><b>{m.name}</b> <span className="text-muted-foreground">{m.email}</span><p className="mt-1">{m.message}</p></div>)}
      </div>
    </AppShell>
  );
}
