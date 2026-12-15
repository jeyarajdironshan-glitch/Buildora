import { Building2, ClipboardCheck, Layers, PackageCheck, Printer, ShieldAlert, SunMedium } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { buildArchitecturalProposal } from "@/lib/buildora/proposal";
import type { Estimate } from "@/lib/buildora/cost";
import type { Finishes, Land, Plan, Requirements } from "@/lib/buildora/types";
import { fmt, lkr } from "@/lib/buildora/units";
import { useT, type MsgKey } from "@/lib/i18n";
import { districtName, roomName } from "@/lib/i18n-domain";

export function ApartmentProposal({
  land,
  req,
  plan,
  finishes,
  est,
}: {
  land: Land;
  req: Requirements;
  plan: Plan;
  finishes: Finishes;
  est: Estimate;
}) {
  const { t, lang } = useT();
  const proposal = buildArchitecturalProposal(land, req, plan, finishes, est);
  const isApartment = req.category === "apartment";

  return (
    <section className="grid gap-5 rounded-xl border bg-card p-4 shadow-soft sm:p-6" data-testid="architectural-proposal">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ClipboardCheck className="size-5 text-primary" />
            <h3 className="text-lg font-bold">{t("proposal_title")}</h3>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {proposal.buildingType} · {districtName(lang, proposal.district)} · {proposal.floors}F ({fmt(proposal.buildingHeightM, 1)}m)
          </p>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={() => window.print()}>
          <Printer className="size-4" />
          {t("proposal_print")}
        </Button>
      </div>

      {/* Key Architectural Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border bg-muted/25 p-3">
          <div className="text-[11px] text-muted-foreground">{t("proposal_total_floors")}</div>
          <div className="mt-0.5 font-mono text-base font-bold">{proposal.floors} ({fmt(proposal.buildingHeightM, 1)} m)</div>
        </div>
        <div className="rounded-lg border bg-muted/25 p-3">
          <div className="text-[11px] text-muted-foreground">{isApartment ? t("proposal_total_units") : t("area")}</div>
          <div className="mt-0.5 font-mono text-base font-bold">
            {isApartment ? `${proposal.totalApartments} (${proposal.unitsPerFloor}/fl)` : `${fmt(proposal.totalFloorAreaSqft, 0)} ${t("u_sqft")}`}
          </div>
        </div>
        <div className="rounded-lg border bg-muted/25 p-3">
          <div className="text-[11px] text-muted-foreground">{t("proposal_built_area")}</div>
          <div className="mt-0.5 font-mono text-base font-bold">{fmt(proposal.totalFloorAreaSqft, 0)} {t("u_sqft")}</div>
        </div>
        <div className="rounded-lg border bg-muted/25 p-3">
          <div className="text-[11px] text-muted-foreground">{isApartment ? t("proposal_cost_per_unit") : t("total_estimate")}</div>
          <div className="mt-0.5 font-mono text-base font-bold text-primary">
            {lkr(isApartment ? proposal.costPerApartmentLkr : proposal.estimatedCostLkr)}
          </div>
        </div>
      </div>

      {/* Interior Design Concept Summary */}
      <div className="grid gap-2 rounded-lg border bg-background p-3.5 text-xs">
        <div className="flex items-center gap-2 font-semibold text-foreground">
          <Building2 className="size-4 text-primary" />
          <span>{t("proposal_interior_spec")}</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
          <div>
            <span className="text-muted-foreground">{t("fin_ceiling")}:</span>{" "}
            <strong className="font-medium">{t(`ceil_${finishes.ceilingDesign ?? "recessed_cove"}` as MsgKey)}</strong>
          </div>
          <div>
            <span className="text-muted-foreground">{t("fin_kitchen")}:</span>{" "}
            <strong className="font-medium">{t(`kit_${finishes.kitchenCabinet ?? "modern_matte"}` as MsgKey)}</strong>
          </div>
          <div>
            <span className="text-muted-foreground">{t("fin_furniture")}:</span>{" "}
            <strong className="font-medium">{t(`furn_${finishes.furnitureStyle ?? "modern_minimalist"}` as MsgKey)}</strong>
          </div>
          <div>
            <span className="text-muted-foreground">{t("fin_lighting")}:</span>{" "}
            <strong className="font-medium">{t(`light_${finishes.lightingDesign ?? "warm_cove"}` as MsgKey)}</strong>
          </div>
          <div>
            <span className="text-muted-foreground">{t("fin_doors_win")}:</span>{" "}
            <strong className="font-medium">{t(`dw_${finishes.doorWindowDesign ?? "anodized_aluminum"}` as MsgKey)}</strong>
          </div>
        </div>
        {proposal.activeFacilities.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1.5 border-t pt-2">
            {proposal.activeFacilities.map((f) => (
              <Badge key={f} variant="secondary" className="text-[11px] font-medium">
                {f}
              </Badge>
            ))}
          </div>
        )}
      </div>

      {/* Floor-by-Floor Distribution + Unit Room Schedule */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="grid content-start gap-2">
          <h4 className="flex items-center gap-2 text-sm font-bold">
            <Layers className="size-4 text-primary" />
            {t("proposal_floor_dist")}
          </h4>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("proposal_level")}</TableHead>
                  <TableHead>{t("proposal_allocation")}</TableHead>
                  <TableHead className="text-right">{t("area")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="text-xs">
                {proposal.floorSchedule.map((row) => (
                  <TableRow key={row.floorLabel}>
                    <TableCell className="whitespace-nowrap font-semibold">{row.floorLabel}</TableCell>
                    <TableCell>
                      <div className="font-medium">{row.use}</div>
                      <div className="text-[11px] text-muted-foreground">{row.notes}</div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right font-mono">{fmt(row.floorAreaSqm, 1)} m²</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>

        <div className="grid content-start gap-2">
          <h4 className="flex items-center gap-2 text-sm font-bold">
            <Building2 className="size-4 text-primary" />
            {isApartment ? t("proposal_unit_dims") : t("proposal_room_dims")}
          </h4>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("name")}</TableHead>
                  <TableHead className="text-right">{t("proposal_dims")}</TableHead>
                  <TableHead className="text-right">{t("u_sqft")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="text-xs">
                {proposal.unitRooms.map((r, idx) => (
                  <TableRow key={`${r.name}-${idx}`}>
                    <TableCell className="font-medium">{roomName(t, r.name)}</TableCell>
                    <TableCell className="whitespace-nowrap text-right font-mono">{fmt(r.widthM, 1)}m × {fmt(r.depthM, 1)}m</TableCell>
                    <TableCell className="whitespace-nowrap text-right font-mono">{r.areaSqft}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>

      {/* Material Requirements */}
      <div className="grid gap-2">
        <h4 className="flex items-center gap-2 text-sm font-bold">
          <PackageCheck className="size-4 text-primary" />
          {t("proposal_materials")}
        </h4>
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("item")}</TableHead>
                <TableHead>{t("proposal_spec")}</TableHead>
                <TableHead className="text-right">{t("qty")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="text-xs">
              {proposal.materials.map((m) => (
                <TableRow key={m.key}>
                  <TableCell className="font-medium">{m.material}</TableCell>
                  <TableCell className="text-muted-foreground">{m.spec}</TableCell>
                  <TableCell className="whitespace-nowrap text-right font-mono font-semibold">{m.quantity}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Sri Lankan Construction & Climate Considerations */}
      <div className="grid gap-2 rounded-lg border bg-muted/20 p-3.5">
        <h4 className="flex items-center gap-2 text-sm font-bold">
          <SunMedium className="size-4 text-primary" />
          {t("proposal_sl_notes")}
        </h4>
        <ul className="list-disc space-y-1 pl-5 text-xs leading-relaxed text-muted-foreground">
          {proposal.sriLankaNotes.map((n, idx) => (
            <li key={idx}>{n}</li>
          ))}
        </ul>
      </div>

      {/* Engineering Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-lg border border-gold/40 bg-gold/10 p-3 text-xs leading-relaxed text-foreground">
        <ShieldAlert className="mt-0.5 size-4 shrink-0 text-gold" />
        <span>{proposal.structuralDisclaimer}</span>
      </div>
    </section>
  );
}
