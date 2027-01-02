import { AlertTriangle, Building2, CheckCircle2, ShieldAlert, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { evaluateUdaCompliance, type UdaCheckStatus } from "@/lib/buildora/uda-regulations";
import type { Land, Plan, Requirements } from "@/lib/buildora/types";
import { useT, type MsgKey } from "@/lib/i18n";

function statusIcon(status: UdaCheckStatus) {
  if (status === "fail") return <ShieldAlert className="mt-0.5 size-4 shrink-0 text-destructive" />;
  if (status === "warning") return <AlertTriangle className="mt-0.5 size-4 shrink-0 text-gold" />;
  return <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />;
}

export function UdaCompliancePanel({
  land,
  req,
  plan,
  compact = false,
}: {
  land: Land;
  req?: Requirements;
  plan?: Plan | null;
  compact?: boolean;
}) {
  const { t } = useT();
  const report = evaluateUdaCompliance(land, req, plan);
  const visibleChecks = compact
    ? [
        ...report.checks.filter((c) => c.status !== "pass"),
        ...report.checks.filter((c) => c.status === "pass"),
      ].slice(0, 7)
    : report.checks;

  return (
    <div className="grid min-w-0 gap-3 overflow-hidden rounded-xl border bg-card p-4 shadow-soft sm:p-5" data-testid="uda-compliance-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {report.isApartmentRuleSet ? (
            <Building2 className="size-4 shrink-0 text-primary" />
          ) : (
            <ShieldCheck className="size-4 shrink-0 text-primary" />
          )}
          <h3 className="text-sm font-bold">{report.isApartmentRuleSet ? t("uda_apt_title") : t("uda_title")}</h3>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
          {report.isApartmentRuleSet && (
            <Badge variant="outline" className="border-primary/40 text-primary">
              {t("uda_cat_badge", { cat: report.buildingCategory })}
            </Badge>
          )}
          <Badge variant="secondary" className="text-primary">
            {report.passCount} {t("uda_pass")}
          </Badge>
          {report.warningCount > 0 && (
            <Badge variant="secondary" className="text-gold">
              {report.warningCount} {t("uda_warn")}
            </Badge>
          )}
          {report.failCount > 0 && (
            <Badge variant="destructive">
              {report.failCount} {t("uda_fail")}
            </Badge>
          )}
        </div>
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">
        {report.isApartmentRuleSet ? t("uda_apt_subtitle") : t("uda_subtitle")}
      </p>

      {/* Key UDA Metrics Strip */}
      <div className="grid grid-cols-2 gap-2 rounded-lg border bg-muted/25 p-2.5 font-mono text-xs sm:grid-cols-4">
        <div className="min-w-0">
          <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{t("uda_setbacks_lbl")}</div>
          <div className="font-semibold">
            {report.setbacks.front}m / {report.setbacks.rear}m / {report.setbacks.side}m
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{t("uda_max_floors_lbl")}</div>
          <div className="font-semibold">
            {report.maxFloorsForRoad} ({t("road_width_short")} {land.roadWidth}m)
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{t("uda_coverage_lbl")}</div>
          <div className="font-semibold">
            {plan ? `${report.plotCoveragePct.toFixed(0)}% / ` : ""}
            {report.maxCoveragePct}%
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{t("uda_far_lbl")}</div>
          <div className="font-semibold">
            {plan ? `${report.far.toFixed(2)} / ` : ""}
            {report.maxFar.toFixed(1)}
          </div>
        </div>
      </div>

      {/* Apartment-only Statutory Summary Strip */}
      {report.isApartmentRuleSet && report.parkingReq && (
        <div
          className="grid grid-cols-3 gap-2 rounded-lg border border-primary/20 bg-emerald-soft/40 p-2.5 font-mono text-xs"
          data-testid="uda-apartment-metrics"
        >
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{t("uda_units_lbl")}</div>
            <div className="font-semibold text-foreground">{report.totalUnits} units</div>
          </div>
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{t("uda_parking_req_lbl")}</div>
            <div className="font-semibold text-foreground">
              {report.parkingReq.residentBays}+{report.parkingReq.visitorBays} car
              {report.parkingReq.motorcycleBays ? ` / ${report.parkingReq.motorcycleBays} 2W` : ""}
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{t("uda_rainwater_lbl")}</div>
            <div className="font-semibold text-foreground">{report.rainwaterRequiredCum} m³ min</div>
          </div>
        </div>
      )}

      {/* Individual Check Rows */}
      <div className="grid gap-1.5">
        {visibleChecks.map((c) => (
          <div key={c.id} className="flex flex-col gap-1.5 rounded-lg border bg-background px-2.5 py-2 text-xs sm:flex-row sm:items-start sm:justify-between sm:gap-2">
            <div className="flex min-w-0 items-start gap-2">
              {statusIcon(c.status)}
              <div className="min-w-0">
                <div className="break-words font-semibold text-foreground">{t(`uda_chk_${c.id}` as MsgKey)}</div>
                <div className="break-words text-[11px] text-muted-foreground">{c.ruleRef}</div>
              </div>
            </div>
            <div className="min-w-0 pl-6 font-mono sm:max-w-[45%] sm:shrink-0 sm:pl-0 sm:text-right">
              <div className="break-words font-semibold text-foreground">{c.actual}</div>
              <div className="break-words text-[10px] text-muted-foreground">{c.required}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
