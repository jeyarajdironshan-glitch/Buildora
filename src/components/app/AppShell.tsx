import type { ReactNode } from "react";
import { SiteHeader } from "@/components/site/SiteHeader";

export function AppShell({ title, subtitle, actions, children }: { title: string; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-screen overflow-x-clip bg-background">
      <SiteHeader />
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-5 sm:py-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:gap-4">
          <div className="min-w-0">
            <h1 className="break-words text-2xl font-extrabold sm:text-3xl">{title}</h1>
            {subtitle && <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">{subtitle}</div>}
          </div>
          {actions && <div className="w-full min-w-0 sm:w-auto sm:shrink-0">{actions}</div>}
        </div>
        <div className="mt-6 min-w-0 sm:mt-8">{children}</div>
      </div>
    </div>
  );
}

export function Empty({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="blueprint-grid rounded-2xl border border-dashed p-6 text-center sm:p-12">
      <h3 className="text-lg font-bold">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
