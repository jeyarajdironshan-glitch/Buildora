import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Building2,
  Compass,
  MapPin,
  RotateCcw,
  Search,
  ShieldCheck,
  Star,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ContactProfessionalDialog } from "@/components/app/ContactProfessionalDialog";
import {
  DEFAULT_DIRECTORY_FILTER,
  EXPERTISE_OPTIONS,
  filterAndSortDirectory,
  mergeDbCompaniesIntoDirectory,
  SRI_LANKA_DIRECTORY,
  type DirectoryFilter,
  type DirectoryProfessional,
  type ExpertiseTag,
  type ProfessionalRole,
} from "@/lib/buildora/directory";
import { DISTRICTS } from "@/lib/buildora/types";
import { listDirectoryCompanies } from "@/lib/db.functions";
import { useT, type MsgKey } from "@/lib/i18n";
import { districtName } from "@/lib/i18n-domain";

function getInitials(firmName: string) {
  const words = firmName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] ?? ""}${words[1][0] ?? ""}`.toUpperCase();
}

export function ProfessionalDirectory({
  initialDistrict = "all",
  initialRole = "all",
}: {
  initialDistrict?: string;
  initialRole?: "all" | ProfessionalRole;
}) {
  const { t, lang } = useT();
  const fetchDbCompanies = useServerFn(listDirectoryCompanies);

  const [filter, setFilter] = useState<DirectoryFilter>({
    ...DEFAULT_DIRECTORY_FILTER,
    district: initialDistrict || "all",
    role: initialRole || "all",
  });
  const [selected, setSelected] = useState<DirectoryProfessional | null>(null);
  const [focusInquiry, setFocusInquiry] = useState(true);

  const { data: dbCompanies = [] } = useQuery({
    queryKey: ["directory-companies"],
    queryFn: () => fetchDbCompanies(),
    staleTime: 60_000,
  });

  const catalog = useMemo(
    () => mergeDbCompaniesIntoDirectory(SRI_LANKA_DIRECTORY, dbCompanies),
    [dbCompanies],
  );

  const results = useMemo(() => filterAndSortDirectory(catalog, filter), [catalog, filter]);

  const hasActiveFilters =
    filter.query.trim().length > 0 ||
    filter.role !== "all" ||
    filter.expertise !== "all" ||
    filter.district !== "all" ||
    filter.minRating > 0 ||
    filter.verifiedOnly;

  const resetFilters = () => {
    setFilter({ ...DEFAULT_DIRECTORY_FILTER, sort: filter.sort });
  };

  const openContactDialog = (pro: DirectoryProfessional, startAtInquiry = true) => {
    setSelected(pro);
    setFocusInquiry(startAtInquiry);
  };

  const expertiseLabel = (tag: ExpertiseTag) => t(`dir_exp_${tag}` as MsgKey);

  return (
    <div className="grid gap-6">
      {/* Search + Filters Bar */}
      <section aria-label={t("dir_title")} className="min-w-0 rounded-xl border bg-card p-4 shadow-soft sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4 sm:gap-4">
          <div role="group" aria-label={t("dir_title")} className="flex w-full flex-wrap gap-1 rounded-lg border bg-muted/50 p-1 sm:inline-flex sm:w-auto sm:flex-nowrap">
            {(
              [
                ["all", t("dir_role_all")],
                ["architect", t("dir_role_architects")],
                ["contractor", t("dir_role_contractors")],
              ] as const
            ).map(([roleKey, label]) => {
              const active = filter.role === roleKey;
              return (
                <button
                  key={roleKey}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter((prev) => ({ ...prev, role: roleKey }))}
                  className={`flex-1 min-w-fit rounded-md px-3 py-1.5 text-center text-xs font-medium whitespace-nowrap transition-colors sm:flex-none sm:px-3.5 sm:text-sm ${
                    active
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-start sm:gap-3">
            <button
              type="button"
              aria-pressed={filter.verifiedOnly}
              onClick={() => setFilter((prev) => ({ ...prev, verifiedOnly: !prev.verifiedOnly }))}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                filter.verifiedOnly
                  ? "border-primary bg-emerald-soft text-primary"
                  : "bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              <ShieldCheck className="size-3.5" />
              {t("dir_verified_only")}
            </button>
            <span className="font-mono text-xs tabular-nums text-muted-foreground" data-testid="directory-result-count">
              {t("dir_results_n", { n: results.length })}
            </span>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_1fr_1fr_1fr_1fr]">
          {/* Search input */}
          <div className="grid gap-1.5 sm:col-span-2 lg:col-span-1">
            <Label htmlFor="dir-search" className="text-xs text-muted-foreground">
              {t("dir_search_label")}
            </Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="dir-search"
                type="search"
                value={filter.query}
                onChange={(e) => setFilter((prev) => ({ ...prev, query: e.target.value }))}
                placeholder={t("dir_search_ph")}
                className="pl-9 pr-8"
              />
              {filter.query && (
                <button
                  type="button"
                  aria-label={t("dir_clear_filters")}
                  onClick={() => setFilter((prev) => ({ ...prev, query: "" }))}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Expertise filter */}
          <div className="grid gap-1.5">
            <Label htmlFor="dir-expertise" className="text-xs text-muted-foreground">
              {t("dir_expertise_label")}
            </Label>
            <Select
              value={filter.expertise}
              onValueChange={(v) => setFilter((prev) => ({ ...prev, expertise: v as DirectoryFilter["expertise"] }))}
            >
              <SelectTrigger id="dir-expertise" aria-label={t("dir_expertise_label")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("dir_all_expertise")}</SelectItem>
                {EXPERTISE_OPTIONS.map((exp) => (
                  <SelectItem key={exp} value={exp}>
                    {expertiseLabel(exp)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* District / Location filter */}
          <div className="grid gap-1.5">
            <Label htmlFor="dir-district" className="text-xs text-muted-foreground">
              {t("dir_district_label")}
            </Label>
            <Select
              value={filter.district}
              onValueChange={(v) => setFilter((prev) => ({ ...prev, district: v }))}
            >
              <SelectTrigger id="dir-district" aria-label={t("dir_district_label")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("dir_all_districts")}</SelectItem>
                {DISTRICTS.map((d) => (
                  <SelectItem key={d} value={d}>
                    {districtName(lang, d)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Minimum Rating filter */}
          <div className="grid gap-1.5">
            <Label htmlFor="dir-rating" className="text-xs text-muted-foreground">
              {t("dir_rating_label")}
            </Label>
            <Select
              value={String(filter.minRating)}
              onValueChange={(v) => setFilter((prev) => ({ ...prev, minRating: Number(v) }))}
            >
              <SelectTrigger id="dir-rating" aria-label={t("dir_rating_label")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="0">{t("dir_rating_all")}</SelectItem>
                <SelectItem value="4">{t("dir_rating_40")}</SelectItem>
                <SelectItem value="4.5">{t("dir_rating_45")}</SelectItem>
                <SelectItem value="4.8">{t("dir_rating_48")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Sort order */}
          <div className="grid gap-1.5">
            <Label htmlFor="dir-sort" className="text-xs text-muted-foreground">
              {t("dir_sort_label")}
            </Label>
            <Select
              value={filter.sort}
              onValueChange={(v) => setFilter((prev) => ({ ...prev, sort: v as DirectoryFilter["sort"] }))}
            >
              <SelectTrigger id="dir-sort" aria-label={t("dir_sort_label")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="rating">{t("dir_sort_rating")}</SelectItem>
                <SelectItem value="reviews">{t("dir_sort_reviews")}</SelectItem>
                <SelectItem value="experience">{t("dir_sort_experience")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="mt-3 flex items-center justify-end border-t pt-3">
            <Button type="button" variant="ghost" size="sm" onClick={resetFilters}>
              <RotateCcw className="size-3.5" />
              {t("dir_clear_filters")}
            </Button>
          </div>
        )}
      </section>

      {/* Results Grid or Empty State */}
      {results.length === 0 ? (
        <div className="blueprint-grid rounded-2xl border border-dashed p-12 text-center" data-testid="directory-empty">
          <h3 className="text-lg font-bold">{t("dir_empty_title")}</h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{t("dir_empty_body")}</p>
          <Button type="button" variant="outline" className="mt-5" onClick={resetFilters}>
            <RotateCcw className="size-4" />
            {t("dir_clear_filters")}
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 sm:gap-5 md:grid-cols-2 xl:grid-cols-3" data-testid="directory-grid">
          {results.map((pro) => {
            const districtLabel = districtName(lang, pro.district);
            const servedPreview = pro.serviceDistricts
              .slice(0, 3)
              .map((d) => districtName(lang, d))
              .join(", ");
            const extraDistricts = pro.serviceDistricts.length - 3;

            return (
              <article
                key={pro.id}
                data-testid={`directory-card-${pro.id}`}
                className="group flex min-w-0 flex-col justify-between gap-4 rounded-xl border bg-card p-4 shadow-soft transition-colors hover:border-primary/40 sm:p-5"
              >
                {/* Clicking anywhere on the provider summary opens Contact Professional */}
                <button
                  type="button"
                  onClick={() => openContactDialog(pro, true)}
                  aria-label={`${t("dir_contact_pro")}: ${pro.firmName}`}
                  className="grid min-w-0 flex-1 content-start gap-3 text-left cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {/* Top row: Monogram + Name + Rating */}
                  <div className="flex min-w-0 items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <div
                        aria-hidden="true"
                        className="grid size-11 shrink-0 place-items-center rounded-lg border bg-muted/60 font-display text-sm font-bold text-foreground"
                      >
                        {getInitials(pro.firmName)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <h2 className="truncate font-display text-base font-bold text-foreground transition-colors group-hover:text-primary">
                            {pro.firmName}
                          </h2>
                          {pro.verified && (
                            <ShieldCheck
                              className="size-4 shrink-0 text-primary"
                              aria-label={t("dir_verified_badge")}
                            />
                          )}
                        </div>
                        <p className="truncate text-sm text-muted-foreground">{pro.name}</p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1 font-mono text-sm tabular-nums">
                      <Star className="size-3.5 fill-gold text-gold" aria-hidden="true" />
                      <span className="font-semibold text-foreground">{pro.rating.toFixed(1)}</span>
                      <span className="text-xs text-muted-foreground">
                        {t("dir_reviews_n", { n: pro.reviewCount })}
                      </span>
                    </div>
                  </div>

                  {/* Clean unboxed typographic metadata line */}
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1 font-medium text-foreground">
                      {pro.role === "architect" ? (
                        <Compass className="size-3.5 text-primary" aria-hidden="true" />
                      ) : (
                        <Building2 className="size-3.5 text-primary" aria-hidden="true" />
                      )}
                      {pro.role === "architect" ? t("dir_role_architect") : t("dir_role_contractor")}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{pro.registrationCode}</span>
                    <span aria-hidden="true">·</span>
                    <span>{t("dir_years_exp", { n: pro.yearsExperience })}</span>
                    <span aria-hidden="true">·</span>
                    <span>{t("dir_projects_done", { n: pro.completedProjects })}</span>
                  </p>

                  {/* Bio */}
                  <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">{pro.bio}</p>

                  {/* Expertise items (flat subtle rectangles, no rounded pill spam) */}
                  <div className="flex flex-wrap gap-1.5">
                    {pro.expertise.map((exp) => (
                      <span
                        key={exp}
                        className="rounded border bg-muted/40 px-2 py-0.5 text-xs text-foreground/85"
                      >
                        {expertiseLabel(exp)}
                      </span>
                    ))}
                  </div>
                </button>

                {/* Footer metadata + Actions */}
                <div className="grid min-w-0 gap-3 border-t pt-3">
                  <div className="grid min-w-0 gap-1 text-xs text-muted-foreground">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <MapPin className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                      <span className="truncate font-medium text-foreground">{pro.locationCity}</span>
                    </div>
                    <p className="truncate pl-5">
                      {t("dir_serves_districts", {
                        list:
                          extraDistricts > 0
                            ? `${servedPreview} (${t("dir_more_districts", { n: extraDistricts })})`
                            : servedPreview || districtLabel,
                      })}
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-0.5 font-mono text-xs tabular-nums">
                      <span>{t("dir_indicative_rate")}:</span>
                      <span className="font-medium text-foreground">{pro.indicativeRate}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-auto min-h-9 w-full whitespace-normal py-1.5 text-center"
                      onClick={() => openContactDialog(pro, false)}
                    >
                      {t("dir_view_profile")}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      className="h-auto min-h-9 w-full whitespace-normal py-1.5 text-center"
                      onClick={() => openContactDialog(pro, true)}
                    >
                      {t("dir_contact_pro")}
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ContactProfessionalDialog
        professional={selected}
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        focusInquiry={focusInquiry}
      />
    </div>
  );
}
