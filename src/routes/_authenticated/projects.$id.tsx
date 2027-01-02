import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  AudioLines,
  BookmarkPlus,
  Building2,
  Check,
  CheckCircle2,
  ExternalLink,
  FileAudio,
  Globe,
  Home,
  MapPin,
  Mic,
  PencilRuler,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Wand2,
  Wrench,
} from "lucide-react";
import { getAuthBearerToken, getCurrentAuthUid } from "@/lib/client-auth";
import {
  acceptProjectQuotation,
  deleteProject as deleteProjectFn,
  getProjectById,
  listProjectQuotations,
  updateProject,
  uploadDocument,
} from "@/lib/db.functions";
import type { Json, JsonObject } from "@/db/schema";
import { readFileAsBase64 } from "@/lib/file-upload";
import { AppShell } from "@/components/app/AppShell";
import { PlanView } from "@/components/app/PlanEditor";
import { FloorPlanDiagramStudio } from "@/components/app/FloorPlanDiagramStudio";
import { House3D } from "@/components/app/House3D";
import { HouseFinishes } from "@/components/app/HouseFinishes";
import { BuildingElevations } from "@/components/app/BuildingElevations";
import { ApartmentProposal } from "@/components/app/ApartmentProposal";
import { DesignStyleSelector } from "@/components/app/DesignStyleSelector";
import { UdaCompliancePanel } from "@/components/app/UdaCompliancePanel";
import { LiveArchitectDialog } from "@/components/app/LiveArchitectDialog";
import { SitePlotMap, type NearbyPlacesSearchFn, type PlotCoords } from "@/components/app/SitePlotMap";
import {
  applyDesignStyleToFinishes,
  DEFAULT_APARTMENT_DESIGN_STYLE,
  DEFAULT_DESIGN_STYLE,
  isApartmentDesignStyle,
} from "@/lib/buildora/design-styles";
import { computeApartmentParkingRequirement, udaSetbacksForHeight } from "@/lib/buildora/uda-regulations";
import { resizePlanFloors } from "@/lib/buildora/viewer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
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
import {
  DEFAULT_APARTMENT_FACILITIES,
  DEFAULT_APARTMENT_REQ,
  DEFAULT_FINISHES,
  DEFAULT_LAND,
  DEFAULT_REQ,
  DISTRICTS,
  effectiveMaxFloors,
  effectiveMinFloors,
  effectiveParkingFloors,
  MAX_APARTMENT_FLOORS,
  MAX_FLOORS,
  MAX_PARKING_FLOORS,
  MIN_APARTMENT_FLOORS,
  MIN_PARKING_FLOORS,
  normalizeFinishLevel,
  switchRequirementsCategory,
  type ApartmentFacilities,
  type Finishes,
  type Land,
  type Plan,
  type ProjectCategory,
  type Requirements,
  type Room,
} from "@/lib/buildora/types";
import { generatePlans, landWarnings, planWarnings, ROOM_CATALOG } from "@/lib/buildora/planner";
import { appendSuggestionToNotes, decodeQuoteDetails, type PlanSuggestion } from "@/lib/buildora/company-review";
import { estimate, FINISH_TIERS } from "@/lib/buildora/cost";
import { fmt, ftToM, lkr, mToFt, sqmToPerch, sqmToSqft } from "@/lib/buildora/units";
import { parseBrief, researchSiteLocation, researchSriLankaRates, type MapsGroundingPlace, type SearchSource } from "@/lib/ai.functions";
import { recordWav } from "@/lib/voice/record-wav";
import { isWebSpeechSupported, startWebSpeech } from "@/lib/voice/web-speech";
import { useT, type MsgKey } from "@/lib/i18n";
import { districtName, floorLabel, landWarningText, planText, planWarningText, quoteStatus, roomTypeLabel } from "@/lib/i18n-domain";

export const Route = createFileRoute("/_authenticated/projects/$id")({
  head: () => ({ meta: [{ title: "House design studio – Buildora" }, { name: "description", content: "Design floor plans, explore furnished interiors and choose your home finishes with Buildora." }, { property: "og:title", content: "House design studio – Buildora" }, { property: "og:description", content: "Explore your house plans, furnished 3D interiors and finishes." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: Workspace,
});

interface Project {
  id: string; name: string; status: string; land: Land; requirements: Requirements; plans: Plan[];
  selected_plan: number | null; finishes: Finishes; files: string[];
}

function Workspace() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { t } = useT();
  const fetchProjectFn = useServerFn(getProjectById);
  const updateProjectFn = useServerFn(updateProject);
  const removeProjectFn = useServerFn(deleteProjectFn);
  const { data, isLoading, error } = useQuery({
    queryKey: ["project", id],
    queryFn: () => fetchProjectFn({ data: { id } }) as unknown as Promise<Project>,
  });
  const [p, setP] = useState<Project | null>(null);
  const [dirty, setDirty] = useState(false);
  const [tab, setTab] = useState("land");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  useEffect(() => {
    if (data && (!p || p.id !== data.id)) {
      const savedCategory: ProjectCategory = data.requirements?.category === "apartment" ? "apartment" : "house";
      const baseReq = savedCategory === "apartment" ? DEFAULT_APARTMENT_REQ : DEFAULT_REQ;
      const rawFloors = data.requirements?.floors ?? baseReq.floors;
      const clampedFloors =
        savedCategory === "apartment"
          ? Math.max(MIN_APARTMENT_FLOORS, Math.min(MAX_APARTMENT_FLOORS, rawFloors))
          : rawFloors;
      const clampedParkingFloors =
        savedCategory === "apartment"
          ? effectiveParkingFloors(clampedFloors, data.requirements?.parkingFloors)
          : data.requirements?.parkingFloors;
      const baseFinishes: Finishes = {
        ...DEFAULT_FINISHES,
        ...(data.finishes ?? {}),
        level: normalizeFinishLevel(data.finishes?.level),
      };
      const normalizedFinishes =
        savedCategory === "apartment" && !isApartmentDesignStyle(baseFinishes.designStyle)
          ? applyDesignStyleToFinishes(baseFinishes, DEFAULT_APARTMENT_DESIGN_STYLE)
          : baseFinishes;
      setP({
        ...data,
        files: Array.isArray(data.files) ? data.files : [],
        plans: Array.isArray(data.plans) ? data.plans : [],
        land: { ...DEFAULT_LAND, ...(data.land ?? {}) },
        requirements: {
          ...baseReq,
          ...(data.requirements ?? {}),
          category: savedCategory,
          floors: clampedFloors,
          parkingFloors: clampedParkingFloors,
          apartmentsPerFloor:
            savedCategory === "apartment"
              ? Math.max(1, Math.min(6, data.requirements?.apartmentsPerFloor ?? baseReq.apartmentsPerFloor ?? 2))
              : data.requirements?.apartmentsPerFloor,
          apartmentFacilities:
            savedCategory === "apartment"
              ? { ...DEFAULT_APARTMENT_FACILITIES, ...(data.requirements?.apartmentFacilities ?? {}) }
              : data.requirements?.apartmentFacilities,
          ground: { ...baseReq.ground, ...(data.requirements?.ground ?? {}) },
          upper: { ...baseReq.upper, ...(data.requirements?.upper ?? {}) },
        },
        finishes: normalizedFinishes,
      });
    }
  }, [data, p]);

  const update = (patch: Partial<Project>) => { setP((x) => (x ? { ...x, ...patch } : x)); setDirty(true); };
  const plan = p && p.selected_plan != null ? p.plans[p.selected_plan] : null;
  const est = useMemo(() => (plan && p ? estimate(plan, p.finishes, p.land.district) : null), [plan, p]);

  const save = async (extra: Record<string, unknown> = {}) => {
    if (!p) return false;
    try {
      await updateProjectFn({
        data: {
          id: p.id,
          name: p.name,
          land: p.land as unknown as JsonObject,
          requirements: p.requirements as unknown as JsonObject,
          plans: p.plans as unknown as Json[],
          selected_plan: p.selected_plan,
          finishes: p.finishes as unknown as JsonObject,
          estimate: (est ?? null) as unknown as JsonObject | null,
          ...(extra.status === "draft" || extra.status === "published" ? { status: extra.status } : {}),
        },
      });
      setDirty(false);
      qc.invalidateQueries({ queryKey: ["projects"] });
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("err_generic"));
      return false;
    }
  };

  const deleteProject = async () => {
    if (!p) return;
    setDeleting(true);
    try {
      await removeProjectFn({ data: { id: p.id } });
      toast.success(t("project_deleted"));
      qc.invalidateQueries({ queryKey: ["projects"] });
      navigate({ to: "/dashboard" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("err_generic"));
    } finally {
      setDeleting(false);
    }
  };

  if (error) return <AppShell title={t("project_not_found")}><Link to="/dashboard" className="text-primary">{t("back_dashboard")}</Link></AppShell>;
  if (isLoading || !p) return <AppShell title={t("loading_project")}><Skeleton className="h-96" /></AppShell>;

  return (
    <AppShell
      title={p.name}
      subtitle={<span className="flex items-center gap-2"><Link to="/dashboard" className="inline-flex items-center gap-1 hover:text-foreground"><ArrowLeft className="size-3" /> {t("projects")}</Link><Badge variant="secondary">{p.status === "draft" || p.status === "published" ? t(`status_${p.status}` as MsgKey) : p.status}</Badge></span>}
      actions={
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <Button className="h-auto min-h-9 max-w-full flex-1 whitespace-normal py-2 text-center leading-snug sm:flex-none sm:whitespace-nowrap" onClick={async () => (await save()) && toast.success(t("saved"))} variant={dirty ? "default" : "outline"}><Save /> {dirty ? t("save_changes") : t("saved")}</Button>
          <Button variant="outline" className="h-auto min-h-9 max-w-full flex-1 whitespace-normal py-2 text-center leading-snug text-destructive hover:bg-destructive/10 hover:text-destructive sm:flex-none sm:whitespace-nowrap" onClick={() => setConfirmDelete(true)}><Trash2 /> {t("delete_project")}</Button>
        </div>
      }
    >
      <Tabs value={tab} onValueChange={setTab} className="min-w-0">
        <TabsList className="flex h-auto w-full max-w-full flex-wrap justify-start gap-1 p-1 sm:inline-flex sm:w-auto">
          {(["land", "req", "plans", "edit", "3d", "cost", "publish"] as const).map((v) => [v, t(`tab_${v}` as MsgKey)]).map(([v, l]) => (
            <TabsTrigger key={v} value={v} className="max-w-full whitespace-normal px-2.5 py-1.5 text-center text-xs leading-tight sm:whitespace-nowrap sm:px-3 sm:text-sm" disabled={["edit", "3d", "cost", "publish"].includes(v) && !plan}>{l}</TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="land" className="mt-6"><LandStep p={p} update={update} next={() => setTab("req")} /></TabsContent>
        <TabsContent value="req" className="mt-6"><ReqStep p={p} update={update} next={() => { update({ plans: generatePlans(p.land, p.requirements), selected_plan: null }); setTab("plans"); }} /></TabsContent>
        <TabsContent value="plans" className="mt-6"><PlansStep p={p} update={update} next={() => setTab("3d")} /></TabsContent>
        <TabsContent value="edit" className="mt-6">{plan && <EditStep p={p} plan={plan} update={update} next={() => setTab("3d")} />}</TabsContent>
        <TabsContent value="3d" className="mt-6">{plan && <ThreeStep p={p} plan={plan} update={update} onEdit2D={() => setTab("edit")} />}</TabsContent>
        <TabsContent value="cost" className="mt-6">{est && plan && <CostStep est={est} p={p} plan={plan} update={update} />}</TabsContent>
        <TabsContent value="publish" className="mt-6">
          <PublishStep
            p={p}
            save={save}
            setStatus={(s) => setP({ ...p, status: s })}
            onEdit2D={() => setTab("edit")}
            onSaveSuggestion={async (companyName, suggestion) => {
              const nextNotes = appendSuggestionToNotes(p.requirements.notes ?? "", companyName, suggestion);
              const nextReq = { ...p.requirements, notes: nextNotes };
              update({ requirements: nextReq });
              try {
                await updateProjectFn({
                  data: {
                    id: p.id,
                    requirements: nextReq as unknown as JsonObject,
                  },
                });
                setDirty(false);
                toast.success(t("sug_saved_toast"));
              } catch (err) {
                toast.error(err instanceof Error ? err.message : t("err_generic"));
              }
            }}
          />
        </TabsContent>
      </Tabs>
      <AlertDialog open={confirmDelete} onOpenChange={(o) => !o && !deleting && setConfirmDelete(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("delete_project_confirm", { name: p.name })}</AlertDialogTitle>
            <AlertDialogDescription>{t("delete_project_desc")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={deleteProject} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleting ? t("deleting") : t("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}

type StepProps = { p: Project; update: (x: Partial<Project>) => void; next?: () => void };

function F({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <div className="grid min-w-0 content-start gap-1.5"><Label>{label}</Label>{children}{hint && <span className="font-mono text-xs text-muted-foreground">{hint}</span>}</div>;
}
function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`min-w-0 rounded-xl border bg-card p-4 shadow-soft sm:p-6 ${className}`}>{children}</div>;
}
function Sel({ value, onChange, options, ariaLabel }: { value: string; onChange: (v: string) => void; options: [string, string][]; ariaLabel?: string }) {
  return <Select value={value} onValueChange={onChange}><SelectTrigger aria-label={ariaLabel}><SelectValue /></SelectTrigger><SelectContent>{options.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select>;
}

function LandStep({ p, update, next }: StepProps) {
  const { t, lang } = useT();
  const [unit, setUnit] = useState<"m" | "ft">("ft");
  const [uploading, setUploading] = useState(false);
  const [mapsBusy, setMapsBusy] = useState(false);
  const [mapsResult, setMapsResult] = useState<{ summary: string; places: MapsGroundingPlace[] } | null>(null);
  const [pinnedCoords, setPinnedCoords] = useState<PlotCoords | null>(null);
  const nearbyPlacesSearchRef = useRef<NearbyPlacesSearchFn | null>(null);
  const fetchMaps = useServerFn(researchSiteLocation);
  const uploadDocFn = useServerFn(uploadDocument);
  const updateProjFilesFn = useServerFn(updateProject);
  const land = p.land;
  const set = (patch: Partial<Land>) => update({ land: { ...land, ...patch } });
  const toU = (m: number) => (unit === "ft" ? +mToFt(m).toFixed(2) : +m.toFixed(2));
  const fromU = (v: string) => (unit === "ft" ? ftToM(Number(v)) : Number(v));
  const area = land.width * land.length - (land.shape === "l-shaped" ? (land.cutWidth ?? 0) * (land.cutLength ?? 0) : 0);
  const warns = landWarnings(land);
  const unitShort = unit === "ft" ? t("unit_ft") : t("unit_m");
  const upload = async (files: FileList) => {
    setUploading(true);
    try {
      const uid = getCurrentAuthUid();
      if (!uid) return;
      const paths: string[] = [];
      for (const f of Array.from(files)) {
        if (f.size > 20 * 1024 * 1024) { toast.error(t("file_over", { name: f.name })); continue; }
        const path = `${uid}/${p.id}/${Date.now()}-${f.name.replace(/[^\w.-]/g, "_")}`;
        try {
          const dataBase64 = await readFileAsBase64(f);
          await uploadDocFn({
            data: {
              path,
              fileName: f.name,
              contentType: f.type || "application/octet-stream",
              sizeBytes: f.size,
              dataBase64,
            },
          });
          paths.push(path);
        } catch (err) {
          toast.error(err instanceof Error ? err.message : t("err_generic"));
        }
      }
      if (paths.length) {
        const files2 = [...(p.files ?? []), ...paths];
        await updateProjFilesFn({ data: { id: p.id, files: files2 } });
        update({ files: files2 });
        toast.success(t("files_uploaded", { n: paths.length }));
      }
    } finally {
      setUploading(false);
    }
  };

  const handleRegisterPlacesSearch = useCallback((fn: NearbyPlacesSearchFn | null) => {
    nearbyPlacesSearchRef.current = fn;
  }, []);

  const loadSiteMaps = async () => {
    setMapsBusy(true);
    let coords: { latitude?: number; longitude?: number } = pinnedCoords
      ? { latitude: pinnedCoords.lat, longitude: pinnedCoords.lng }
      : {};
    if (coords.latitude == null && typeof navigator !== "undefined" && navigator.geolocation) {
      coords = await new Promise<{ latitude?: number; longitude?: number }>((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
          () => resolve({}),
          { timeout: 2500 },
        );
      });
    }
    try {
      const res = await fetchMaps({
        data: {
          district: land.district,
          town: land.location,
          latitude: coords.latitude,
          longitude: coords.longitude,
          lang,
        },
      });
      if (res.ok) {
        setMapsResult({ summary: res.summary, places: res.places });
        return;
      }
      if (res.useClientPlacesFallback && nearbyPlacesSearchRef.current) {
        const fallback = await nearbyPlacesSearchRef.current({
          areaLabel: res.areaLabel,
          coords: { lat: res.coordinates.latitude, lng: res.coordinates.longitude },
          lang,
        });
        if (fallback.ok) {
          setMapsResult({ summary: fallback.summary, places: fallback.places });
          return;
        }
      }
      toast.error(res.error || t("ai_failed"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("ai_failed"));
    } finally {
      setMapsBusy(false);
    }
  };

  return (
    <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <Card className="grid gap-4 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">{t("land_info")}</h2>
          <div className="flex rounded-md border p-0.5 text-xs">
            {(["ft", "m"] as const).map((u) => (
              <button key={u} type="button" onClick={() => setUnit(u)} className={`rounded px-2 py-1 ${unit === u ? "bg-primary text-primary-foreground" : ""}`}>
                {u === "ft" ? t("unit_feet") : t("unit_metres")}
              </button>
            ))}
          </div>
        </div>
        <F label={t("project_name")}><Input value={p.name} onChange={(e) => update({ name: e.target.value })} /></F>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <F label={t("shape")}><Sel value={land.shape} onChange={(v) => set({ shape: v as Land["shape"], ...(v === "square" ? { length: land.width } : {}), ...(v === "l-shaped" && !land.cutWidth ? { cutWidth: land.width / 3, cutLength: land.length / 3 } : {}) })} options={[["rectangle", t("shape_rectangle")], ["square", t("shape_square")], ["l-shaped", t("shape_l")], ["custom", t("shape_custom")]]} /></F>
          <F label={t("district")}><Sel value={land.district} onChange={(v) => { setPinnedCoords(null); set({ district: v }); }} options={DISTRICTS.map((d) => [d, districtName(lang, d)])} /></F>
          <F label={t("width_u", { u: unitShort })}><Input type="number" value={toU(land.width)} onChange={(e) => set({ width: fromU(e.target.value), ...(land.shape === "square" ? { length: fromU(e.target.value) } : {}) })} /></F>
          <F label={t("length_u", { u: unitShort })}><Input type="number" disabled={land.shape === "square"} value={toU(land.length)} onChange={(e) => set({ length: fromU(e.target.value) })} /></F>
          {land.shape === "l-shaped" && <>
            <F label={t("cut_width_u", { u: unitShort })}><Input type="number" value={toU(land.cutWidth ?? 0)} onChange={(e) => set({ cutWidth: fromU(e.target.value) })} /></F>
            <F label={t("cut_length_u", { u: unitShort })}><Input type="number" value={toU(land.cutLength ?? 0)} onChange={(e) => set({ cutLength: fromU(e.target.value) })} /></F>
          </>}
          <F label={t("orientation")}><Sel value={land.orientation} onChange={(v) => set({ orientation: v as Land["orientation"] })} options={[["N", t("dir_N")], ["E", t("dir_E")], ["S", t("dir_S")], ["W", t("dir_W")]]} /></F>
          <F label={t("road_side")}><Sel value={land.roadSide} onChange={(v) => set({ roadSide: v as Land["roadSide"] })} options={[["front", t("side_front")], ["left", t("side_left")], ["right", t("side_right")], ["rear", t("side_rear")]]} /></F>
          <F label={t("road_width_u", { u: unitShort })}><Input type="number" value={toU(land.roadWidth)} onChange={(e) => set({ roadWidth: fromU(e.target.value) })} /></F>
          <F label={t("terrain")}><Sel value={land.terrain} onChange={(v) => set({ terrain: v as Land["terrain"] })} options={[["flat", t("terrain_flat")], ["gentle", t("terrain_gentle")], ["steep", t("terrain_steep")]]} /></F>
          <F label={t("slope_pct")}><Input type="number" value={land.slope} onChange={(e) => set({ slope: Number(e.target.value) })} /></F>
          <F label={t("location_town")}><Input value={land.location} onChange={(e) => set({ location: e.target.value })} placeholder={t("location_ph")} /></F>
        </div>
        <F label={t("soil")}><Input value={land.soil} onChange={(e) => set({ soil: e.target.value })} placeholder={t("soil_ph")} /></F>
        <F label={t("existing")}><Input value={land.existingStructures} onChange={(e) => set({ existingStructures: e.target.value })} /></F>
        <F label={t("restrictions")}><Textarea value={land.restrictions} onChange={(e) => set({ restrictions: e.target.value })} placeholder={t("restrictions_ph")} /></F>
        <label className="flex cursor-pointer flex-wrap items-center justify-center gap-2 rounded-lg border border-dashed p-4 text-center text-sm hover:bg-accent">
          <Upload className="size-4 shrink-0" /> <span className="min-w-0 break-words">{uploading ? t("uploading") : t("upload_site")}</span>
          <input type="file" multiple accept=".pdf,image/*" className="hidden" disabled={uploading} onChange={(e) => e.target.files && upload(e.target.files)} />
        </label>
        {(p.files ?? []).length > 0 && <p className="text-xs text-muted-foreground">{t("files_attached", { n: p.files.length })}</p>}
      </Card>
      <div className="grid min-w-0 content-start gap-4">
        <Card className="blueprint-grid">
          <PlanView
            plan={{
              id: "",
              name: "",
              description: "",
              floors: p.requirements.floors,
              ...(p.requirements.category === "apartment"
                ? {
                    unitsPerFloor: p.requirements.apartmentsPerFloor ?? 2,
                    parkingFloors: effectiveParkingFloors(p.requirements.floors, p.requirements.parkingFloors),
                  }
                : {}),
              footprint: { x: 0, y: 0, w: 0, h: 0 },
              rooms: [],
            }}
            land={land}
            floor={0}
            unit={unit}
          />
          <div className="mt-4 grid grid-cols-3 gap-2 font-mono text-xs sm:gap-3 sm:text-sm">
            <div className="min-w-0"><div className="text-xs text-muted-foreground">{t("area")}</div>{fmt(area)} m²</div>
            <div className="min-w-0"><div className="text-xs text-muted-foreground">{t("u_sqft")}</div>{fmt(sqmToSqft(area), 0)}</div>
            <div className="min-w-0"><div className="text-xs text-muted-foreground">{t("perches")}</div>{fmt(sqmToPerch(area), 2)}</div>
          </div>
          {(() => {
            const sb = udaSetbacksForHeight(land, p.requirements.floors, p.requirements.category);
            return (
              <p className="mt-3 text-xs text-muted-foreground">
                {t("buildable_note_dynamic", { front: sb.front, side: sb.side, rear: sb.rear })}
              </p>
            );
          })()}
        </Card>
        <UdaCompliancePanel land={land} req={p.requirements} />
        {warns.length > 0 && <Card><h3 className="flex items-center gap-2 font-bold"><AlertTriangle className="size-4 text-gold" /> {t("check_these")}</h3><ul className="mt-2 list-disc pl-5 text-sm text-muted-foreground">{warns.map((w) => <li key={w}>{landWarningText(t, w)}</li>)}</ul></Card>}
        <SitePlotMap
          district={land.district}
          coords={pinnedCoords}
          onChangeCoords={(next, label) => {
            setPinnedCoords(next);
            if (label) set({ location: label });
          }}
          onRegisterPlacesSearch={handleRegisterPlacesSearch}
        />
        <Card className="grid gap-3 overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="flex min-w-0 items-start gap-2 break-words text-sm font-bold leading-snug"><MapPin className="mt-0.5 size-4 shrink-0 text-primary" /> <span className="min-w-0">{t("maps_grounding_title")}</span></h3>
            <Button size="sm" variant="outline" className="h-auto min-h-8 w-full max-w-full whitespace-normal py-2 text-center leading-snug sm:w-auto sm:whitespace-nowrap" onClick={loadSiteMaps} disabled={mapsBusy}>
              <MapPin className="size-3.5 shrink-0" />
              {mapsBusy ? t("maps_grounding_loading") : t("maps_grounding_btn")}
            </Button>
          </div>
          {mapsResult && (
            <div className="grid min-w-0 gap-2.5 border-t pt-3 text-sm">
              {mapsResult.summary && <p className="whitespace-pre-line break-words text-xs leading-relaxed text-muted-foreground">{mapsResult.summary}</p>}
              {mapsResult.places.length > 0 && (
                <div className="grid min-w-0 gap-2">
                  {mapsResult.places.map((pl) => (
                    <div key={pl.uri} className="min-w-0 rounded-lg border bg-muted/30 p-2.5 text-xs">
                      <a href={pl.uri} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-start gap-1.5 break-words font-semibold text-primary hover:underline">
                        <span className="min-w-0">{pl.title}</span>
                        <ExternalLink className="mt-0.5 size-3 shrink-0" />
                      </a>
                      {(pl.category || pl.address) && (
                        <p className="mt-0.5 break-words text-muted-foreground">
                          {[pl.category, pl.address].filter(Boolean).join(" · ")}
                        </p>
                      )}
                      {pl.reviewSnippets.map((snip, idx) => (
                        <p key={idx} className="mt-1 break-words text-muted-foreground">"{snip}"</p>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </Card>
        <Button size="lg" className="h-auto min-h-10 w-full max-w-full whitespace-normal px-4 py-2.5 text-center leading-snug" onClick={next} disabled={!(land.width > 0 && land.length > 0)}>{t("continue_req")}</Button>
      </div>
    </div>
  );
}

const GROUND = ["living", "dining", "kitchen", "bedroom", "bathroom", "parking", "guest", "study", "store"];
const UPPER = ["master", "bedroom", "attached_bath", "family", "balcony", "study", "prayer", "laundry"];
const APARTMENT_GROUND = ["parking", "lobby", "security", "utility", "waste", "store"];
const APARTMENT_UPPER = ["living", "dining", "kitchen", "master", "bedroom", "attached_bath", "bathroom", "balcony", "laundry", "store", "study"];

function Counter({ label, value, onChange, max = 6 }: { label: string; value: number; onChange: (n: number) => void; max?: number }) {
  return (
    <div className="flex items-center justify-between rounded-lg border px-3 py-2">
      <span className="text-sm">{label}</span>
      <div className="flex items-center gap-2 font-mono">
        <button type="button" aria-label={`− ${label}`} className="size-6 rounded border" onClick={() => onChange(Math.max(0, value - 1))}>−</button>
        <span className="w-5 text-center">{value}</span>
        <button type="button" aria-label={`+ ${label}`} className="size-6 rounded border" onClick={() => onChange(Math.min(max, value + 1))}>+</button>
      </div>
    </div>
  );
}

function ReqStep({ p, update, next }: StepProps) {
  const { t, lang } = useT();
  const r = p.requirements;
  const category: ProjectCategory = r.category === "apartment" ? "apartment" : "house";
  const isApartment = category === "apartment";
  const set = (patch: Partial<Requirements>) => update({ requirements: { ...r, ...patch } });
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [voiceState, setVoiceState] = useState<"idle" | "recording" | "transcribing">("idle");
  const [summary, setSummary] = useState("");
  const [liveOpen, setLiveOpen] = useState(false);
  const recorderRef = useRef<{ stop: () => Promise<File> } | null>(null);
  const speechRef = useRef<{ stop: () => string; abort: () => void } | null>(null);
  const speechTextRef = useRef("");
  const timerRef = useRef<number | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const parse = useServerFn(parseBrief);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      speechRef.current?.abort();
      recorderRef.current?.stop().catch(() => {});
    };
  }, []);

  const applyAiText = async (input: string) => {
    if (input.trim().length < 5) {
      toast.error(t("ai_too_short"));
      return;
    }
    setBusy(true);
    try {
      const res = await parse({ data: { text: input, category } });
      if (!res.ok) {
        toast.error(res.error || t("ai_failed"));
        return;
      }
      const b = res.brief;
      const curFac = { ...DEFAULT_APARTMENT_FACILITIES, ...(r.apartmentFacilities ?? {}) };
      const nextFloors = isApartment
        ? Math.max(MIN_APARTMENT_FLOORS, Math.min(MAX_APARTMENT_FLOORS, b.floors))
        : b.floors;
      set({
        category,
        floors: nextFloors,
        parkingFloors: isApartment
          ? effectiveParkingFloors(nextFloors, b.parkingFloors ?? r.parkingFloors)
          : r.parkingFloors,
        apartmentsPerFloor: isApartment ? Math.max(1, Math.min(6, b.apartmentsPerFloor ?? r.apartmentsPerFloor ?? 2)) : r.apartmentsPerFloor,
        apartmentFacilities: isApartment
          ? {
              ...curFac,
              rooftopGarden: b.rooftopGarden ?? curFac.rooftopGarden,
              swimmingPool: b.swimmingPool ?? curFac.swimmingPool,
              gym: b.gym ?? curFac.gym,
            }
          : r.apartmentFacilities,
        style: b.style || r.style,
        budget: b.budget ?? r.budget,
        ground: isApartment
          ? {
              parking: Math.max(2, b.ground.parking || 6),
              lobby: Math.max(1, b.ground.lobby || 1),
              security: b.ground.security ?? 1,
              utility: b.ground.utility ?? 1,
              waste: b.ground.waste ?? 1,
              store: b.ground.store ?? 1,
              staircase: 1,
            }
          : { ...b.ground, staircase: b.floors > 1 ? 1 : 0 },
        upper: b.upper,
        openKitchen: b.openKitchen,
        garden: b.garden,
        accessibility: b.accessibility,
        privacy: b.privacy,
        notes: input,
      });
      setSummary(b.summary);
      toast.success(t("ai_filled"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("ai_failed"));
    } finally {
      setBusy(false);
    }
  };

  const stopVoice = async (autoStop = false) => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const speech = speechRef.current;
    speechRef.current = null;
    const webSpeechTranscript = (speech?.stop() ?? speechTextRef.current).trim();

    const rec = recorderRef.current;
    recorderRef.current = null;
    if (!rec && !speech) return;
    if (autoStop) toast.info(t("voice_limit"));
    setVoiceState("transcribing");

    let finalTranscript = webSpeechTranscript;
    try {
      if (rec) {
        const file = await rec.stop();
        const token = await getAuthBearerToken();
        const form = new FormData();
        form.append("file", file);
        form.append("lang", lang);
        const res = await fetch("/api/transcribe", {
          method: "POST",
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          body: form,
        });
        const payload = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
        if (res.ok && payload.text?.trim()) {
          finalTranscript = payload.text.trim();
        } else if (!finalTranscript) {
          toast.error(payload.error || t("voice_failed"));
          setVoiceState("idle");
          return;
        }
      }
    } catch (err) {
      if (!finalTranscript) {
        const msg = err instanceof Error ? err.message : "";
        toast.error(msg.includes("empty") ? t("voice_empty") : t("voice_failed"));
        setVoiceState("idle");
        return;
      }
    }

    if (!finalTranscript) {
      toast.error(t("voice_empty"));
      setVoiceState("idle");
      return;
    }

    setText(finalTranscript);
    setVoiceState("idle");
    await applyAiText(finalTranscript);
  };

  const toggleVoice = async () => {
    if (voiceState === "recording") {
      await stopVoice(false);
      return;
    }
    if (voiceState === "transcribing" || busy) return;

    const hasMediaMic = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
    const hasWebSpeech = isWebSpeechSupported();
    if (!hasMediaMic && !hasWebSpeech) {
      toast.error(t("voice_unsupported"));
      return;
    }

    speechTextRef.current = "";
    const baseText = text.trim();

    try {
      let startedAudio = false;
      if (hasMediaMic) {
        try {
          recorderRef.current = await recordWav();
          startedAudio = true;
        } catch (err) {
          const name = err instanceof DOMException ? err.name : "";
          if (!hasWebSpeech) {
            toast.error(name === "NotAllowedError" || name === "PermissionDeniedError" ? t("voice_denied") : t("voice_unsupported"));
            return;
          }
        }
      }

      if (hasWebSpeech) {
        speechRef.current = startWebSpeech({
          lang,
          onTranscript: (live) => {
            speechTextRef.current = live;
            if (live) {
              setText(baseText ? `${baseText} ${live}` : live);
            }
          },
          onError: (code) => {
            if ((code === "not-allowed" || code === "service-not-allowed") && !startedAudio) {
              toast.error(t("voice_denied"));
            }
          },
        });
      }

      if (!startedAudio && !speechRef.current) {
        toast.error(t("voice_unsupported"));
        return;
      }

      setVoiceState("recording");
      timerRef.current = window.setTimeout(() => {
        stopVoice(true);
      }, 120_000);
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        toast.error(t("voice_denied"));
      } else {
        toast.error(t("voice_unsupported"));
      }
    }
  };

  const uploadAudioFile = async (file: File) => {
    if (file.size > 15 * 1024 * 1024) {
      toast.error(t("file_over", { name: file.name }));
      return;
    }
    setVoiceState("transcribing");
    try {
      const token = await getAuthBearerToken();
      const form = new FormData();
      form.append("file", file);
      form.append("lang", lang);
      const res = await fetch("/api/transcribe", {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
      });
      const payload = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
      if (!res.ok || !payload.text?.trim()) {
        toast.error(payload.error || t("voice_failed"));
        return;
      }
      const transcript = payload.text.trim();
      setText(transcript);
      await applyAiText(transcript);
    } catch {
      toast.error(t("voice_failed"));
    } finally {
      setVoiceState("idle");
      if (audioInputRef.current) audioInputRef.current.value = "";
    }
  };

  const styleOptions: [string, string][] = [
    ["Modern", "Modern"],
    ["Modern tropical", t("style_modern")],
    ["Contemporary", t("style_contemporary")],
    ["Minimalist", t("style_minimalist")],
    ["Colonial", t("style_colonial")],
    ["Traditional Sri Lankan", t("style_traditional")],
  ];
  const facilities: ApartmentFacilities = { ...DEFAULT_APARTMENT_FACILITIES, ...(r.apartmentFacilities ?? {}) };
  const unitsPerFloor = Math.max(1, Math.min(6, r.apartmentsPerFloor ?? 2));
  const aptFloors = Math.max(MIN_APARTMENT_FLOORS, Math.min(MAX_APARTMENT_FLOORS, r.floors));
  const parkingFloors = effectiveParkingFloors(aptFloors, r.parkingFloors);
  const residentialFloors = Math.max(1, aptFloors - parkingFloors);
  const toggleFacility = (key: keyof ApartmentFacilities, checked: boolean) => {
    const nextFac = { ...facilities, [key]: checked };
    const nextGround = { ...r.ground };
    if (key === "securityRoom") nextGround.security = checked ? 1 : 0;
    if (key === "wasteDisposal") nextGround.waste = checked ? 1 : 0;
    if (key === "generatorBackup" || key === "waterStorage") {
      nextGround.utility = nextFac.generatorBackup || nextFac.waterStorage ? 1 : 0;
    }
    set({ apartmentFacilities: nextFac, ground: nextGround });
  };

  return (
    <div className="grid gap-6">
      <div className="grid gap-2" data-testid="category-switcher">
        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t("cat_label")}</Label>
        <div className="grid gap-3 sm:grid-cols-2">
          {(["house", "apartment"] as const).map((cat) => {
            const active = category === cat;
            const Icon = cat === "house" ? Home : Building2;
            return (
              <button
                key={cat}
                type="button"
                data-category={cat}
                aria-pressed={active}
                onClick={() => {
                  const nextReq = switchRequirementsCategory(r, cat);
                  let nextFinishes = p.finishes;
                  if (cat === "apartment" && !isApartmentDesignStyle(p.finishes.designStyle)) {
                    nextFinishes = applyDesignStyleToFinishes(p.finishes, DEFAULT_APARTMENT_DESIGN_STYLE);
                  } else if (cat === "house" && isApartmentDesignStyle(p.finishes.designStyle)) {
                    nextFinishes = applyDesignStyleToFinishes(p.finishes, DEFAULT_DESIGN_STYLE);
                  }
                  update({ requirements: nextReq, finishes: nextFinishes });
                }}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${
                  active ? "border-primary bg-emerald-soft ring-2 ring-primary/30" : "bg-card hover:border-primary/50"
                }`}
              >
                <div className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg ${active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                  <Icon className="size-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-bold">{t(cat === "house" ? "cat_house" : "cat_apartment")}</div>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                    {t(cat === "house" ? "cat_house_desc" : "cat_apartment_desc")}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 content-start gap-6">
          <Card className="bg-emerald-soft">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Sparkles className="size-5 text-primary" /> {isApartment ? t("describe_apt") : t("describe_home")}
            </h2>
            <Textarea
              className="mt-3 bg-card"
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={isApartment ? t("describe_apt_ph") : t("describe_ph")}
            />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button type="button" onClick={() => applyAiText(text)} disabled={busy || voiceState !== "idle"}>
                <Wand2 /> {busy ? t("understanding") : t("fill_ai")}
              </Button>
              <Button
                type="button"
                variant={voiceState === "recording" ? "destructive" : "outline"}
                onClick={toggleVoice}
                disabled={busy || voiceState === "transcribing"}
                aria-pressed={voiceState === "recording"}
              >
                {voiceState === "recording" ? <Square className="size-4" /> : <Mic className="size-4" />}
                {voiceState === "recording" ? t("voice_stop") : voiceState === "transcribing" ? t("voice_transcribing") : t("voice_speak")}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy || voiceState !== "idle"}
                onClick={() => audioInputRef.current?.click()}
              >
                <FileAudio className="size-4" />
                {t("voice_upload_audio")}
              </Button>
              <input
                ref={audioInputRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) uploadAudioFile(file);
                }}
              />
              <Button type="button" variant="outline" disabled={busy || voiceState !== "idle"} onClick={() => setLiveOpen(true)}>
                <AudioLines className="size-4" />
                {t("voice_live_btn")}
              </Button>
              {voiceState === "recording" && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-destructive">
                  <Mic className="size-3.5" />
                  {t("voice_listening")}
                </span>
              )}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {voiceState === "recording" ? t("voice_listening") : voiceState === "transcribing" ? t("voice_transcribing") : t("voice_hint")}
            </p>
            {summary && <p className="mt-3 rounded-md border bg-card/70 p-2.5 text-sm text-foreground">{summary}</p>}
            <LiveArchitectDialog
              open={liveOpen}
              onOpenChange={setLiveOpen}
              projectName={p.name}
              district={p.land.district}
              onApplyTranscript={(transcript) => {
                setText(transcript);
                applyAiText(transcript);
              }}
            />
          </Card>

          {isApartment ? (
            <>
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold">{t("apt_ground_title")}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">{t("apt_ground_note")}</p>
                  </div>
                  {(() => {
                    const pReq = computeApartmentParkingRequirement(r, aptFloors);
                    const curBays = r.ground.parking ?? 0;
                    return (
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="font-mono text-[11px]">
                          {t("uda_parking_req_lbl")}: {pReq.residentBays}+{pReq.visitorBays} ({pReq.totalCarBays})
                        </Badge>
                        {curBays < pReq.totalCarBays && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              set({
                                ground: {
                                  ...r.ground,
                                  parking: pReq.totalCarBays,
                                  staircase: 1,
                                },
                              })
                            }
                          >
                            {t("uda_match_parking_btn", { n: pReq.totalCarBays })}
                          </Button>
                        )}
                      </div>
                    );
                  })()}
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {APARTMENT_GROUND.map((k) => (
                    <Counter
                      key={k}
                      label={k === "parking" ? t("apt_parking_bays") : roomTypeLabel(t, k)}
                      value={r.ground[k] ?? 0}
                      max={k === "parking" ? 60 : 6}
                      onChange={(n) =>
                        set({
                          ground: {
                            ...r.ground,
                            [k]: k === "parking" || k === "lobby" ? Math.max(1, n) : n,
                            staircase: 1,
                          },
                        })
                      }
                    />
                  ))}
                </div>
                {parkingFloors > 1 && (
                  <p className="mt-2 font-mono text-xs text-muted-foreground">
                    {t("apt_parking_per_floor", {
                      per: Math.ceil(Math.max(1, r.ground.parking ?? 6) / parkingFloors),
                      floors: parkingFloors,
                    })}
                  </p>
                )}
              </Card>
              <Card>
                <h3 className="font-bold">
                  {t("apt_upper_title", { from: parkingFloors, top: Math.max(parkingFloors, aptFloors - 1) })}
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">{t("apt_upper_note")}</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {APARTMENT_UPPER.map((k) => (
                    <Counter key={k} label={roomTypeLabel(t, k)} value={r.upper[k] ?? 0} onChange={(n) => set({ upper: { ...r.upper, [k]: n } })} />
                  ))}
                </div>
              </Card>
              <Card className="grid gap-3">
                <h3 className="font-bold">{t("apt_facilities_title")}</h3>
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("apt_facilities_core")}</div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {([
                    ["elevator", "fac_elevator"],
                    ["emergencyExit", "fac_emergency"],
                    ["securityRoom", "fac_security"],
                    ["cctvSystem", "fac_cctv"],
                    ["fireSafety", "fac_fire"],
                    ["waterStorage", "fac_water"],
                    ["generatorBackup", "fac_generator"],
                    ["wasteDisposal", "fac_waste"],
                  ] as const).map(([fk, labelKey]) => (
                    <label key={fk} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-medium">
                      <span>{t(labelKey)}</span>
                      <Switch checked={facilities[fk]} onCheckedChange={(v) => toggleFacility(fk, v)} />
                    </label>
                  ))}
                </div>
                <div className="mt-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("apt_facilities_opt")}</div>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {([
                    ["rooftopGarden", "fac_rooftop_garden"],
                    ["swimmingPool", "fac_pool"],
                    ["gym", "fac_gym"],
                  ] as const).map(([fk, labelKey]) => (
                    <label key={fk} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-medium">
                      <span>{t(labelKey)}</span>
                      <Switch checked={facilities[fk]} onCheckedChange={(v) => toggleFacility(fk, v)} />
                    </label>
                  ))}
                </div>
              </Card>
            </>
          ) : (
            <>
              <Card>
                <h3 className="font-bold">{t("ground_floor")}</h3>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">{GROUND.map((k) => <Counter key={k} label={roomTypeLabel(t, k)} value={r.ground[k] ?? 0} onChange={(n) => set({ ground: { ...r.ground, [k]: n } })} />)}</div>
              </Card>
              {r.floors > 1 && (
                <Card>
                  <h3 className="font-bold">{r.floors > 2 ? t("upper_floors_each") : t("upper_floor")}</h3>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">{UPPER.map((k) => <Counter key={k} label={roomTypeLabel(t, k)} value={r.upper[k] ?? 0} onChange={(n) => set({ upper: { ...r.upper, [k]: n } })} />)}</div>
                </Card>
              )}
            </>
          )}
        </div>
        <div className="grid min-w-0 content-start gap-6">
          <Card className="grid gap-4">
            <h3 className="font-bold">{t("general")}</h3>
            {isApartment ? (
              <div className="grid gap-3">
                <F label={t("apt_type")}>
                  <Sel
                    ariaLabel={t("apt_type")}
                    value={r.houseType}
                    onChange={(v) => set({ houseType: v })}
                    options={[
                      ["Mid/High-rise Apartment", t("cat_apartment")],
                      ["Walk-up Apartment", t("at_walkup")],
                      ["Boutique Condo", t("at_condo")],
                      ["Duplex Block", t("at_duplex")],
                      ["Serviced Apartment", t("at_serviced")],
                    ]}
                  />
                </F>
                <F
                  label={t("apt_per_floor")}
                  hint={t("apt_total_units", {
                    total: residentialFloors * unitsPerFloor,
                    floors: residentialFloors,
                    units: unitsPerFloor,
                  })}
                >
                  <Sel
                    ariaLabel={t("apt_per_floor")}
                    value={String(unitsPerFloor)}
                    onChange={(v) => set({ apartmentsPerFloor: Number(v) })}
                    options={[1, 2, 3, 4, 5, 6].map((n) => [String(n), `${n}`] as [string, string])}
                  />
                </F>
                <F
                  label={t("apt_parking_floors")}
                  hint={t("apt_parking_floors_hint", {
                    topPkg: Math.max(0, parkingFloors - 1),
                    firstRes: parkingFloors,
                    topRes: Math.max(parkingFloors, aptFloors - 1),
                  })}
                >
                  <Sel
                    ariaLabel={t("apt_parking_floors")}
                    value={String(parkingFloors)}
                    onChange={(v) => set({ parkingFloors: Number(v), ground: { ...r.ground, staircase: 1 } })}
                    options={Array.from(
                      { length: Math.min(MAX_PARKING_FLOORS, Math.max(MIN_PARKING_FLOORS, aptFloors - 1)) - MIN_PARKING_FLOORS + 1 },
                      (_, i) => [String(MIN_PARKING_FLOORS + i), String(MIN_PARKING_FLOORS + i)] as [string, string],
                    )}
                  />
                </F>
              </div>
            ) : (
              <F label={t("house_type")}>
                <Sel
                  ariaLabel={t("house_type")}
                  value={r.houseType}
                  onChange={(v) => set({ houseType: v })}
                  options={[
                    ["Single family home", t("ht_single")],
                    ["Two-unit house", t("ht_two_unit")],
                    ["Holiday bungalow", t("ht_holiday")],
                    ["Annex", t("ht_annex")],
                  ]}
                />
              </F>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {isApartment ? (
                <F label={t("floors")} hint={t("apt_floors_hint")}>
                  <Sel
                    ariaLabel={t("floors")}
                    value={String(aptFloors)}
                    onChange={(v) => {
                      const nextFloors = Number(v);
                      set({
                        floors: nextFloors,
                        parkingFloors: effectiveParkingFloors(nextFloors, r.parkingFloors),
                        ground: { ...r.ground, staircase: 1 },
                      });
                    }}
                    options={Array.from(
                      { length: MAX_APARTMENT_FLOORS - MIN_APARTMENT_FLOORS + 1 },
                      (_, i) => [String(MIN_APARTMENT_FLOORS + i), String(MIN_APARTMENT_FLOORS + i)] as [string, string],
                    )}
                  />
                </F>
              ) : (
                <F label={t("floors")}>
                  <Sel
                    ariaLabel={t("floors")}
                    value={String(r.floors)}
                    onChange={(v) => set({ floors: Number(v), ground: { ...r.ground, staircase: Number(v) > 1 ? 1 : 0 } })}
                    options={Array.from({ length: MAX_FLOORS }, (_, i) => [String(i + 1), String(i + 1)] as [string, string])}
                  />
                </F>
              )}
              <F label={t("style")}><Sel ariaLabel={t("style")} value={r.style} onChange={(v) => set({ style: v })} options={styleOptions} /></F>
              <F label={t("budget_lkr")} hint={lkr(r.budget)}><Input type="number" value={r.budget} onChange={(e) => set({ budget: Number(e.target.value) })} /></F>
              <F label={t("completion_months")}><Input type="number" value={r.completionMonths} onChange={(e) => set({ completionMonths: Number(e.target.value) })} /></F>
            </div>
          </Card>
          <Card className="grid gap-3">
            <h3 className="font-bold">{t("preferences")}</h3>
            {(["openKitchen", "garden", "naturalLight", "ventilation", "accessibility"] as const).map((k) => (
              <label key={k} className="flex items-center justify-between text-sm">{t(`pref_${k}` as MsgKey)}<Switch checked={r[k]} onCheckedChange={(v) => set({ [k]: v })} /></label>
            ))}
            <F label={t("privacy")}><Sel ariaLabel={t("privacy")} value={r.privacy} onChange={(v) => set({ privacy: v as Requirements["privacy"] })} options={[["low", t("lvl_low")], ["medium", t("lvl_medium")], ["high", t("lvl_high")]]} /></F>
          </Card>
          <Button size="lg" className="h-auto min-h-10 w-full max-w-full whitespace-normal px-4 py-2.5 text-center leading-snug" onClick={next}><Sparkles className="shrink-0" /> {isApartment ? t("generate_apt_plans") : t("generate_plans")}</Button>
        </div>
      </div>
    </div>
  );
}

function PlansStep({ p, update, next }: StepProps) {
  const { t } = useT();
  const [floor, setFloor] = useState(0);
  const [unitFilter, setUnitFilter] = useState<number | null>(null);
  const [showMep, setShowMep] = useState(false);
  const [viewMode, setViewMode] = useState<"2d" | "diagram" | "elevations">("2d");
  if (!p.plans.length) return <Card className="text-center"><p className="text-muted-foreground">{t("plans_empty")}</p></Card>;
  const floors = p.plans[0].floors;
  const category: ProjectCategory = p.requirements.category === "apartment" ? "apartment" : "house";
  const isApartment = category === "apartment";
  const parkingFloors = isApartment
    ? effectiveParkingFloors(floors, p.plans[0].parkingFloors ?? p.requirements.parkingFloors)
    : 0;
  const resFloors = isApartment ? Math.max(1, floors - parkingFloors) : floors;
  const unitsPerFloor = Math.max(1, p.plans[0].unitsPerFloor ?? p.requirements.apartmentsPerFloor ?? 1);
  const activeFloor = Math.min(floor, Math.max(0, floors - 1));
  const isResidentialAptFloor = isApartment && activeFloor >= parkingFloors;
  const activeUnitFilter = isResidentialAptFloor ? unitFilter : null;
  const selectedIdx = p.selected_plan ?? 0;
  const activePlan = p.plans[selectedIdx] ?? p.plans[0];

  const applyDiagramRooms = (nextRooms: Room[], changedFloor: number) => {
    let finalRooms = nextRooms;
    if (isApartment && changedFloor >= parkingFloors) {
      const parkingRooms = nextRooms.filter((r) => r.floor < parkingFloors);
      const editedUpper = nextRooms.filter((r) => r.floor === changedFloor);
      const mirrored: Room[] = [];
      for (let f = parkingFloors; f < activePlan.floors; f++) {
        editedUpper.forEach((r, idx) => {
          mirrored.push({
            ...r,
            floor: f,
            id: f === changedFloor ? r.id : `f${f}-sync-${idx}-${r.type}`,
          });
        });
      }
      finalRooms = [...parkingRooms, ...mirrored];
    }
    update({
      plans: p.plans.map((x, i) => (i === selectedIdx ? { ...x, rooms: finalRooms } : x)),
    });
  };

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{t("plans_intro")}</p>
          {isApartment && (
            <p className="mt-1 text-xs font-medium text-primary">
              {t("apt_plans_banner", {
                pkg: parkingFloors <= 1 ? "0" : `0–${parkingFloors - 1}`,
                from: parkingFloors,
                to: Math.max(parkingFloors, floors - 1),
              })}{" "}
              ·{" "}
              {t("apt_total_units", {
                total: resFloors * unitsPerFloor,
                floors: resFloors,
                units: unitsPerFloor,
              })}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {viewMode === "2d" && (
            <>
              {floors > 6 ? (
                <div className="w-44">
                  <Sel
                    ariaLabel={t("floors")}
                    value={String(activeFloor)}
                    onChange={(v) => setFloor(Number(v))}
                    options={Array.from({ length: floors }, (_, f) => [String(f), floorLabel(t, f, category, parkingFloors || 1)] as [string, string])}
                  />
                </div>
              ) : (
                <div className="flex flex-wrap gap-1">{Array.from({ length: floors }).map((_, f) => <Button key={f} size="sm" variant={activeFloor === f ? "default" : "outline"} onClick={() => setFloor(f)}>{floorLabel(t, f, category, parkingFloors || 1)}</Button>)}</div>
              )}
              {isResidentialAptFloor && unitsPerFloor > 1 && (
                <div className="flex flex-wrap gap-1">
                  <Button size="sm" variant={activeUnitFilter === null ? "default" : "outline"} onClick={() => setUnitFilter(null)}>{t("view_full_floor")}</Button>
                  {Array.from({ length: unitsPerFloor }, (_, ui) => (
                    <Button key={ui + 1} size="sm" variant={activeUnitFilter === ui + 1 ? "default" : "outline"} onClick={() => setUnitFilter(ui + 1)}>
                      {t("view_unit_n", { n: ui + 1 })}
                    </Button>
                  ))}
                </div>
              )}
              <Button size="sm" variant={showMep ? "default" : "outline"} onClick={() => setShowMep((v) => !v)}>
                {t("toggle_mep")}
              </Button>
            </>
          )}
          <div className="flex rounded-md border p-0.5 text-xs">
            <button type="button" onClick={() => setViewMode("2d")} className={`rounded px-2.5 py-1 font-medium ${viewMode === "2d" ? "bg-primary text-primary-foreground" : ""}`}>
              {t("plan_2d_btn")}
            </button>
            <button type="button" data-testid="plans-diagram-tab" onClick={() => setViewMode("diagram")} className={`rounded px-2.5 py-1 font-medium ${viewMode === "diagram" ? "bg-primary text-primary-foreground" : ""}`}>
              {t("diag_tab_btn")}
            </button>
            <button type="button" onClick={() => setViewMode("elevations")} className={`rounded px-2.5 py-1 font-medium ${viewMode === "elevations" ? "bg-primary text-primary-foreground" : ""}`}>
              {t("elev_tab_btn")}
            </button>
          </div>
        </div>
      </div>

      {viewMode === "elevations" ? (
        <BuildingElevations plan={activePlan} req={p.requirements} finishes={p.finishes} />
      ) : viewMode === "diagram" ? (
        <FloorPlanDiagramStudio
          projectName={p.name}
          plan={activePlan}
          land={p.land}
          req={p.requirements}
          finishes={p.finishes}
          onApplyRooms={applyDiagramRooms}
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {p.plans.map((pl, i) => {
            const area = pl.rooms.reduce((s, r) => s + r.w * r.h, 0);
            const sel = p.selected_plan === i;
            const pt = planText(t, pl);
            return (
              <div key={pl.id} className={`overflow-hidden rounded-xl border bg-card shadow-soft transition ${sel ? "ring-2 ring-primary" : "hover:shadow-lift"}`}>
                <PlanView plan={pl} land={p.land} floor={activeFloor} unitFilter={activeUnitFilter} showMep={showMep} />
                <div className="flex flex-col items-start justify-between gap-3 border-t p-4 sm:flex-row">
                  <div className="min-w-0">
                    <h3 className="font-bold">{t("plan_n", { n: i + 1 })}: {pt.name}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{pt.description}</p>
                    <p className="mt-2 font-mono text-xs">{t("sqft_total", { n: fmt(sqmToSqft(area), 0) })} · {lkr(estimate(pl, p.finishes, p.land.district).total)}</p>
                  </div>
                  <Button size="sm" className="shrink-0" variant={sel ? "default" : "outline"} onClick={() => { update({ selected_plan: i }); if (!sel) next?.(); }}>{sel ? <><Check /> {t("selected")}</> : t("select")}</Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function EditStep({ p, plan, update, next }: StepProps & { plan: Plan; next: () => void }) {
  const { t } = useT();
  const category: ProjectCategory = p.requirements.category === "apartment" ? "apartment" : "house";
  const isApartment = category === "apartment";
  const [floor, setFloor] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  const [unit, setUnit] = useState<"m" | "ft">("m");
  const [syncUpper, setSyncUpper] = useState(true);
  const [showMep, setShowMep] = useState(false);
  const [unitFilter, setUnitFilter] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<"2d" | "diagram" | "elevations">("2d");
  const activeFloor = Math.min(floor, Math.max(0, plan.floors - 1));
  const parkingFloors = isApartment
    ? effectiveParkingFloors(plan.floors, plan.parkingFloors ?? p.requirements.parkingFloors)
    : 0;
  const isResidentialAptFloor = isApartment && activeFloor >= parkingFloors;
  const unitsPerFloor = Math.max(1, plan.unitsPerFloor ?? p.requirements.apartmentsPerFloor ?? 1);
  const activeUnitFilter = isResidentialAptFloor ? unitFilter : null;

  const setRooms = (nextRooms: Room[], changedFloor = activeFloor) => {
    let finalRooms = nextRooms;
    if (isApartment && syncUpper && changedFloor >= parkingFloors) {
      const parkingRooms = nextRooms.filter((r) => r.floor < parkingFloors);
      const editedUpper = nextRooms.filter((r) => r.floor === changedFloor);
      const mirrored: Room[] = [];
      for (let f = parkingFloors; f < plan.floors; f++) {
        editedUpper.forEach((r, idx) => {
          mirrored.push({
            ...r,
            floor: f,
            id: f === changedFloor ? r.id : `f${f}-sync-${idx}-${r.type}`,
          });
        });
      }
      finalRooms = [...parkingRooms, ...mirrored];
    }
    update({ plans: p.plans.map((x, i) => (i === p.selected_plan ? { ...x, rooms: finalRooms } : x)) });
  };

  const room = plan.rooms.find((r) => r.id === sel);
  const warns = planWarnings(plan, p.land);
  const patch = (k: keyof Room, v: string) => setRooms(plan.rooms.map((r) => (r.id === sel ? { ...r, [k]: ["x", "y", "w", "h"].includes(k) ? Math.max(0, Number(v)) : v } : r)));
  const add = () => {
    const fp = plan.footprint;
    const r: Room = { id: `r-${Date.now()}`, type: "study", name: "New Room", floor: activeFloor, x: fp.x, y: fp.y + fp.h + 0.5, w: 3, h: 3 };
    setRooms([...plan.rooms, r]); setSel(r.id);
  };
  return (
    <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <Card className="p-3 sm:p-3">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {viewMode === "2d" && (
            plan.floors > 6 ? (
              <div className="w-40 sm:w-44">
                <Sel
                  ariaLabel={t("floors")}
                  value={String(activeFloor)}
                  onChange={(v) => setFloor(Number(v))}
                  options={Array.from({ length: plan.floors }, (_, f) => [String(f), floorLabel(t, f, category, parkingFloors || 1)] as [string, string])}
                />
              </div>
            ) : (
              Array.from({ length: plan.floors }).map((_, f) => <Button key={f} size="sm" variant={activeFloor === f ? "default" : "outline"} onClick={() => setFloor(f)}>{floorLabel(t, f, category, parkingFloors || 1)}</Button>)
            )
          )}
          {viewMode === "2d" && isResidentialAptFloor && unitsPerFloor > 1 && (
            <div className="flex flex-wrap gap-1">
              <Button size="sm" variant={activeUnitFilter === null ? "default" : "outline"} onClick={() => setUnitFilter(null)}>{t("view_full_floor")}</Button>
              {Array.from({ length: unitsPerFloor }, (_, ui) => (
                <Button key={ui + 1} size="sm" variant={activeUnitFilter === ui + 1 ? "default" : "outline"} onClick={() => setUnitFilter(ui + 1)}>
                  {t("view_unit_n", { n: ui + 1 })}
                </Button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            {viewMode !== "diagram" && (
              <Button size="sm" variant="outline" onClick={() => setUnit(unit === "m" ? "ft" : "m")}>{t("units_u", { u: unit === "ft" ? t("unit_ft") : t("unit_m") })}</Button>
            )}
            {viewMode === "2d" && (
              <>
                <Button size="sm" variant={showMep ? "default" : "outline"} onClick={() => setShowMep((v) => !v)}>{t("toggle_mep")}</Button>
                <Button size="sm" variant="outline" onClick={add}><Plus /> {t("add_room")}</Button>
              </>
            )}
            <div className="flex rounded-md border p-0.5 text-xs">
              <button type="button" onClick={() => setViewMode("2d")} className={`rounded px-2 py-1 font-medium ${viewMode === "2d" ? "bg-primary text-primary-foreground" : ""}`}>
                {t("plan_2d_btn")}
              </button>
              <button type="button" data-testid="edit-diagram-tab" onClick={() => setViewMode("diagram")} className={`rounded px-2 py-1 font-medium ${viewMode === "diagram" ? "bg-primary text-primary-foreground" : ""}`}>
                {t("diag_tab_btn")}
              </button>
              <button type="button" onClick={() => setViewMode("elevations")} className={`rounded px-2 py-1 font-medium ${viewMode === "elevations" ? "bg-primary text-primary-foreground" : ""}`}>
                {t("elev_tab_btn")}
              </button>
            </div>
            <Button size="sm" onClick={next}>{t("view_3d")}</Button>
          </div>
        </div>
        {viewMode === "elevations" ? (
          <BuildingElevations plan={plan} req={p.requirements} finishes={p.finishes} unit={unit} />
        ) : viewMode === "diagram" ? (
          <FloorPlanDiagramStudio
            projectName={p.name}
            plan={plan}
            land={p.land}
            req={p.requirements}
            finishes={p.finishes}
            unit={unit}
            onUnitChange={setUnit}
            onApplyRooms={(nextRooms, fIdx) => setRooms(nextRooms, fIdx)}
          />
        ) : (
          <>
            <PlanView plan={plan} land={p.land} floor={activeFloor} unit={unit} selected={sel} unitFilter={activeUnitFilter} showMep={showMep} onSelect={setSel} onChange={setRooms} />
            <p className="mt-2 text-xs text-muted-foreground">{t("drag_hint")}</p>
          </>
        )}
      </Card>
      <div className="grid content-start gap-4">
        {isApartment && (
          <Card className="grid gap-2">
            <label className="flex items-center justify-between gap-2 text-xs font-medium">
              <span>{t("apt_sync_upper", { from: parkingFloors, to: Math.max(parkingFloors, plan.floors - 1) })}</span>
              <Switch checked={syncUpper} onCheckedChange={setSyncUpper} />
            </label>
          </Card>
        )}
        <Card className="grid gap-3">
          <h3 className="font-bold">{room ? t("room_props") : t("select_room")}</h3>
          {room && <>
            <F label={t("name")}><Input value={room.name} onChange={(e) => patch("name", e.target.value)} /></F>
            <F label={t("type")}><Sel value={room.type} onChange={(v) => patch("type", v)} options={[...Object.keys(ROOM_CATALOG).map((k) => [k, roomTypeLabel(t, k)] as [string, string]), ["staircase", roomTypeLabel(t, "staircase")]]} /></F>
            <div className="grid grid-cols-2 gap-2 font-mono">
              {(["x", "y", "w", "h"] as const).map((k) => <F key={k} label={t({ x: "x_m", y: "y_m", w: "width_m", h: "depth_m" }[k] as MsgKey)}><Input type="number" step="0.1" value={room[k]} onChange={(e) => patch(k, e.target.value)} /></F>)}
            </div>
            <p className="font-mono text-xs text-muted-foreground">{fmt(room.w * room.h)} m² · {fmt(sqmToSqft(room.w * room.h), 0)} {t("u_sqft")}</p>
            <Button variant="outline" size="sm" onClick={() => { setRooms(plan.rooms.filter((r) => r.id !== sel)); setSel(null); }}><Trash2 /> {t("delete_room")}</Button>
          </>}
        </Card>
        <Card>
          <h3 className="flex items-center gap-2 font-bold">{warns.length ? <AlertTriangle className="size-4 text-gold" /> : <Check className="size-4 text-primary" />} {t("validation")}</h3>
          {warns.length ? <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">{warns.slice(0, 8).map((w, idx) => <li key={`${w.code}-${w.room}-${w.floor}-${idx}`}>{planWarningText(t, w, category, parkingFloors || 1)}</li>)}</ul> : <p className="mt-1 text-sm text-muted-foreground">{t("no_issues")}</p>}
        </Card>
        <UdaCompliancePanel land={p.land} req={p.requirements} plan={plan} compact />
      </div>
    </div>
  );
}

function ThreeStep({ p, plan, update, onEdit2D }: StepProps & { plan: Plan; onEdit2D: () => void }) {
  const { t } = useT();
  const f = p.finishes;
  const category: ProjectCategory = p.requirements.category === "apartment" ? "apartment" : "house";
  const minF = effectiveMinFloors(category);
  const maxF = effectiveMaxFloors(category);
  const set = (patch: Partial<Finishes>) => update({ finishes: { ...f, ...patch } });
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3 text-sm">
        <span className="text-muted-foreground">{t("edit2d_hint")}</span>
        <Button size="sm" variant="outline" onClick={onEdit2D}>{t("edit_2d")}</Button>
      </div>
      <div className="rounded-xl border bg-card p-4 shadow-soft">
        <DesignStyleSelector
          category={category}
          value={f.designStyle}
          onChange={(styleId) => update({ finishes: applyDesignStyleToFinishes(f, styleId) })}
        />
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <House3D plan={plan} land={p.land} finishes={f} category={category} />
        <HouseFinishes
          finishes={f}
          onChange={set}
          floors={plan.floors}
          minFloors={minF}
          maxFloors={maxF}
          onFloors={(count) =>
            update({
              requirements: { ...p.requirements, floors: count },
              plans: p.plans.map((pl) => resizePlanFloors(pl, count, maxF, minF)),
            })
          }
        />
      </div>
    </div>
  );
}

function CostStep({ est, p, plan, update }: { est: ReturnType<typeof estimate>; p: Project; plan: Plan; update: (x: Partial<Project>) => void }) {
  const { t, lang } = useT();
  const over = est.total > p.requirements.budget;
  const unitLabel = (u: string) => (u === "nos" ? t("u_nos") : u);
  const [ratesBusy, setRatesBusy] = useState(false);
  const [ratesResult, setRatesResult] = useState<{ summary: string; sources: SearchSource[] } | null>(null);
  const fetchRates = useServerFn(researchSriLankaRates);
  const activeTier = normalizeFinishLevel(p.finishes.level);

  const loadLiveRates = async () => {
    setRatesBusy(true);
    try {
      const res = await fetchRates({ data: { district: p.land.district, lang } });
      if (!res.ok) {
        toast.error(res.error || t("ai_failed"));
      } else {
        setRatesResult({ summary: res.summary, sources: res.sources });
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("ai_failed"));
    } finally {
      setRatesBusy(false);
    }
  };

  return (
    <div className="grid gap-6">
      <div className="grid gap-3 rounded-xl border bg-card p-4 shadow-soft" data-testid="cost-finish-tiers">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold">{t("cost_tiers_title")}</h3>
          <span className="font-mono text-xs text-muted-foreground">
            {fmt(est.areaSqft, 0)} {t("u_sqft")} × LKR {fmt(est.tierAvgPerSqft, 0)} = {lkr(est.baseTotal)}
          </span>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {(["basic", "standard", "luxury"] as const).map((tierKey) => {
            const spec = FINISH_TIERS[tierKey];
            const selected = activeTier === tierKey;
            const tierEst = Math.round(est.areaSqft * spec.avgPerSqft * est.regional);
            return (
              <button
                key={tierKey}
                type="button"
                onClick={() => update({ finishes: { ...p.finishes, level: tierKey } })}
                aria-pressed={selected}
                data-finish-tier={tierKey}
                className={`grid gap-1 rounded-xl border p-3.5 text-left transition ${
                  selected ? "border-primary bg-emerald-soft ring-2 ring-primary/30" : "bg-background hover:border-primary/50"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-sm">{t(`level_${tierKey}` as MsgKey)}</span>
                  <span className="shrink-0 whitespace-nowrap rounded-md bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-primary">
                    {t("tier_avg_rate", { avg: fmt(spec.avgPerSqft, 0) })}
                  </span>
                </div>
                <p className="font-mono text-xs text-muted-foreground">
                  {t(`tier_range_${tierKey}` as MsgKey)}
                </p>
                <p className="text-xs leading-snug text-muted-foreground">
                  {t(`level_${tierKey}_desc` as MsgKey)}
                </p>
                <p className="mt-1 font-mono text-sm font-bold text-foreground">{lkr(tierEst)}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="overflow-x-auto p-0 sm:p-0">
          <Table>
            <TableHeader><TableRow><TableHead>{t("item")}</TableHead><TableHead className="text-right">{t("qty")}</TableHead><TableHead className="text-right">{t("rate")}</TableHead><TableHead className="text-right">{t("amount")}</TableHead></TableRow></TableHeader>
            <TableBody className="font-mono text-xs">
              {est.lines.map((l) => (
                <TableRow key={l.item}>
                  <TableCell className="min-w-[140px] font-sans text-sm">{l.key ? t(`cost_${l.key}` as MsgKey) : l.item}</TableCell>
                  <TableCell className="whitespace-nowrap text-right">{fmt(l.qty, 1)} {unitLabel(l.unit)}</TableCell>
                  <TableCell className="whitespace-nowrap text-right">{fmt(l.rate, 0)}</TableCell>
                  <TableCell className="whitespace-nowrap text-right">{fmt(l.amount, 0)}</TableCell>
                </TableRow>
              ))}
              <TableRow><TableCell className="font-sans text-sm">{t("labour_pct")}</TableCell><TableCell /><TableCell /><TableCell className="whitespace-nowrap text-right">{fmt(est.labour, 0)}</TableCell></TableRow>
              <TableRow><TableCell className="font-sans text-sm">{t("contingency_pct")}</TableCell><TableCell /><TableCell /><TableCell className="whitespace-nowrap text-right">{fmt(est.contingency, 0)}</TableCell></TableRow>
            </TableBody>
            <TableFooter><TableRow><TableCell colSpan={3} className="font-bold">{t("total_estimate")}</TableCell><TableCell className="whitespace-nowrap text-right font-mono font-bold">{lkr(est.total)}</TableCell></TableRow></TableFooter>
          </Table>
        </Card>
        <div className="grid min-w-0 content-start gap-4">
          <Card>
            <p className="text-xs text-muted-foreground">{t("estimated_total")}</p>
            <p className="font-mono text-2xl text-primary">{lkr(est.total)}</p>
            <p className="mt-3 font-mono text-sm">{fmt(sqmToSqft(est.area), 0)} {t("u_sqft")} · {lkr(est.perSqft)}/{t("u_sqft")}</p>
            <p className="mt-1 font-mono text-xs text-muted-foreground">{t("tier_avg_formula", { sqft: fmt(est.areaSqft, 0), avg: fmt(est.tierAvgPerSqft, 0), base: lkr(est.baseTotal) })}</p>
            <p className="mt-1 font-mono text-xs text-muted-foreground">{t("regional_factor", { d: districtName(lang, p.land.district), n: est.regional })}</p>
            <p className={`mt-3 text-sm ${over ? "text-destructive" : "text-primary"}`}>{over ? t("over_budget", { a: lkr(est.total - p.requirements.budget) }) : t("within_budget", { a: lkr(p.requirements.budget) })}</p>
          </Card>
        <Card className="grid gap-3">
          <h3 className="flex items-center gap-2 text-sm font-bold"><Globe className="size-4 text-primary" /> {t("search_rates_title")}</h3>
          <Button size="sm" variant="outline" onClick={loadLiveRates} disabled={ratesBusy}>
            <Globe className="size-3.5" />
            {ratesBusy ? t("search_rates_loading") : t("search_rates_btn")}
          </Button>
          {ratesResult && (
            <div className="grid gap-2.5 border-t pt-3">
              {ratesResult.summary && <p className="whitespace-pre-line text-xs leading-relaxed text-muted-foreground">{ratesResult.summary}</p>}
              {ratesResult.sources.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {ratesResult.sources.slice(0, 5).map((src) => (
                    <a
                      key={src.uri}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border bg-muted/40 px-2 py-1 text-[11px] font-medium text-primary hover:underline"
                    >
                      <span className="max-w-[190px] truncate">{src.title}</span>
                      <ExternalLink className="size-3 shrink-0" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </Card>
          <p className="text-xs text-muted-foreground">{t("cost_note")}</p>
        </div>
      </div>

      <ApartmentProposal land={p.land} req={p.requirements} plan={plan} finishes={p.finishes} est={est} />
    </div>
  );
}

function PublishStep({
  p,
  save,
  setStatus,
  onSaveSuggestion,
  onEdit2D,
}: {
  p: Project;
  save: (x?: Record<string, unknown>) => Promise<boolean>;
  setStatus: (s: string) => void;
  onSaveSuggestion: (companyName: string, suggestion: PlanSuggestion) => Promise<void>;
  onEdit2D: () => void;
}) {
  const qc = useQueryClient();
  const { t, lang } = useT();
  const fetchQuotesFn = useServerFn(listProjectQuotations);
  const acceptQuoteFn = useServerFn(acceptProjectQuotation);
  const { data: quotes } = useQuery({
    queryKey: ["quotes", p.id],
    queryFn: () => fetchQuotesFn({ data: { projectId: p.id } }),
  });
  const toggle = async () => {
    const s = p.status === "published" ? "draft" : "published";
    if (await save({ status: s })) { setStatus(s); toast.success(s === "published" ? t("published_toast") : t("unpublished_toast")); }
  };
  const accept = async (qid: string) => {
    try {
      await acceptQuoteFn({ data: { quotationId: qid } });
      toast.success(t("company_selected"));
      qc.invalidateQueries({ queryKey: ["quotes", p.id] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("err_generic"));
    }
  };
  const accepted = quotes?.find((q) => q.status === "accepted");

  const verdictBadge = (verdict: "approved" | "minor_changes" | "needs_revision") => {
    if (verdict === "needs_revision") {
      return (
        <Badge variant="destructive" className="gap-1">
          <AlertCircle className="size-3" />
          {t("verdict_needs_revision")}
        </Badge>
      );
    }
    if (verdict === "minor_changes") {
      return (
        <Badge variant="secondary" className="gap-1 text-gold">
          <Wrench className="size-3" />
          {t("verdict_minor_changes")}
        </Badge>
      );
    }
    return (
      <Badge variant="secondary" className="gap-1 text-primary">
        <CheckCircle2 className="size-3" />
        {t("verdict_approved")}
      </Badge>
    );
  };

  return (
    <div className="grid gap-6">
      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-bold">{p.status === "published" ? t("published_title") : t("publish_title")}</h3>
          <p className="text-sm text-muted-foreground">{t("publish_body")}</p>
        </div>
        <Button onClick={toggle} variant={p.status === "published" ? "outline" : "default"}>{p.status === "published" ? t("unpublish") : t("publish_btn")}</Button>
      </Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-bold">{t("quotations_n", { n: quotes?.length ?? 0 })}</h3>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="sm" variant="outline">
            <Link to="/directory" search={{ district: p.land.district }}>
              {t("dir_find_local_pros", { district: districtName(lang, p.land.district) })}
            </Link>
          </Button>
          {accepted && (
            <Badge className="gap-1.5 px-3 py-1">
              <ShieldCheck className="size-3.5" />
              {t("awarded_contractor")}: {accepted.company?.company_name ?? t("company_fallback")}
            </Badge>
          )}
        </div>
      </div>
      {!quotes?.length ? <p className="text-sm text-muted-foreground">{t("no_quotes")}</p> : (
        <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
          {quotes.map((q) => {
            const details = decodeQuoteDetails(q.notes);
            const companyName = q.company?.company_name ?? t("company_fallback");
            return (
              <Card key={q.id} className={`grid content-between gap-4 ${q.status === "accepted" ? "ring-2 ring-primary" : ""}`}>
                <div className="grid gap-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <b className="text-base">{companyName}</b>
                        {q.company?.verified && <ShieldCheck className="size-4 text-primary" />}
                      </div>
                      <p className="mt-1 font-mono text-2xl font-bold text-primary">{lkr(Number(q.amount))}</p>
                      <p className="font-mono text-xs text-muted-foreground">{q.duration_months ? t("months_n", { n: q.duration_months }) : t("duration_na")}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      <Badge variant={q.status === "accepted" ? "default" : "secondary"}>{quoteStatus(t, q.status)}</Badge>
                      {verdictBadge(details.verdict)}
                    </div>
                  </div>

                  {details.inclusions && (
                    <p className="text-sm text-muted-foreground">{details.inclusions}</p>
                  )}

                  <div className="rounded-lg border bg-muted/30 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("plan_feedback_label")}</p>
                    <p className="mt-1 text-sm leading-relaxed">
                      {details.feedback ? details.feedback : <span className="text-muted-foreground">{t("no_plan_feedback")}</span>}
                    </p>
                  </div>

                  {details.suggestions.length > 0 && (
                    <div className="grid gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("plan_suggestions_label")}</p>
                        <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={onEdit2D}>
                          <PencilRuler className="size-3" />
                          {t("edit_2d")}
                        </Button>
                      </div>
                      {details.suggestions.map((sug) => (
                        <div key={sug.id} className="grid gap-1.5 rounded-lg border bg-card p-2.5 text-sm">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="flex items-center gap-1.5 font-medium">
                              <Badge variant="outline" className="text-[11px]">{t(`sug_cat_${sug.category}` as MsgKey)}</Badge>
                              <span>{sug.room}</span>
                            </span>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs"
                              onClick={() => onSaveSuggestion(companyName, sug)}
                            >
                              <BookmarkPlus className="size-3" />
                              {t("sug_save_to_project")}
                            </Button>
                          </div>
                          <p className="text-xs leading-relaxed text-muted-foreground">{sug.note}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
                  {q.status === "accepted" && q.company?.phone ? (
                    <p className="text-sm">{t("contact_label")} <span className="font-mono font-semibold">{q.company.phone}</span></p>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      {q.status === "accepted" ? t("awarded_contractor") : t("quote_section_title")}
                    </span>
                  )}
                  {!accepted && (
                    <Button size="sm" onClick={() => accept(q.id)}>
                      <Check className="size-4" />
                      {t("choose_company_work")}
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
