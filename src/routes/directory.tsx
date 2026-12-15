import { createFileRoute } from "@tanstack/react-router";
import { SiteFooter, SiteHeader } from "@/components/site/SiteHeader";
import { ProfessionalDirectory } from "@/components/app/ProfessionalDirectory";
import type { ProfessionalRole } from "@/lib/buildora/directory";
import { useT } from "@/lib/i18n";

export const Route = createFileRoute("/directory")({
  validateSearch: (search: Record<string, unknown>): { district?: string; role?: "all" | ProfessionalRole } => ({
    district: typeof search.district === "string" && search.district ? search.district : undefined,
    role: search.role === "architect" || search.role === "contractor" ? search.role : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Sri Lanka Architects & Contractors Directory – Buildora" },
      {
        name: "description",
        content:
          "Search SLIA chartered architects and CIDA-registered contractors across Sri Lanka by expertise, district, and verified rating.",
      },
      { property: "og:title", content: "Sri Lanka Architects & Contractors Directory – Buildora" },
      {
        property: "og:description",
        content:
          "Search SLIA chartered architects and CIDA-registered contractors across Sri Lanka by expertise, district, and verified rating.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DirectoryPage,
});

function DirectoryPage() {
  const { t } = useT();
  const { district, role } = Route.useSearch();

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <section className="blueprint-grid border-b">
        <div className="mx-auto max-w-7xl px-4 py-10 animate-rise sm:px-5 sm:py-14">
          <p className="font-mono text-xs uppercase tracking-widest text-primary">{t("dir_kicker")}</p>
          <h1 className="mt-2 max-w-2xl text-3xl font-extrabold text-balance sm:text-4xl md:text-5xl">
            {t("dir_title")}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            {t("dir_subtitle")}
          </p>
        </div>
      </section>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-5 sm:py-10">
        <ProfessionalDirectory initialDistrict={district ?? "all"} initialRole={role ?? "all"} />
      </main>
      <SiteFooter />
    </div>
  );
}
