// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { loadEnv, type Plugin, type ViteDevServer } from "vite";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

const fileEnv = loadEnv(process.env.NODE_ENV || "development", process.cwd(), "");
for (const key of [
  "SUPABASE_URL",
  "SUPABASE_DB_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_SECRET_KEY",
  "SUPABASE_JWKS_URL",
  "VITE_SUPABASE_URL",
  "VITE_SUPABASE_PUBLISHABLE_KEY",
  "DATABASE_URL",
  "POSTGRES_URL",
  "POSTGRES_PRISMA_URL",
  "POSTGRES_URL_NON_POOLING",
  "SQL_SSL",
  "AUTH_SESSION_SECRET",
]) {
  if (!process.env[key] && fileEnv[key]) {
    process.env[key] = fileEnv[key];
  }
}

function liveApiWsPlugin(): Plugin {
  return {
    name: "buildora-live-api-ws",
    configureServer(server: ViteDevServer) {
      server.httpServer?.on("upgrade", async (req: IncomingMessage, socket: Duplex, head: Buffer) => {
        if (!req.url?.startsWith("/api/live-ws")) return;
        try {
          const { handleLiveUpgrade } = await server.ssrLoadModule("/src/lib/voice/live-server.ts");
          handleLiveUpgrade(req, socket, head);
        } catch (err) {
          console.error("Failed to handle Live API WebSocket upgrade:", err);
          socket.destroy();
        }
      });
    },
  };
}

const supabaseDefine: Record<string, string> = {};
if (!process.env.VITE_SUPABASE_URL && process.env.SUPABASE_URL) {
  supabaseDefine["import.meta.env.VITE_SUPABASE_URL"] = JSON.stringify(process.env.SUPABASE_URL);
}
if (!process.env.VITE_SUPABASE_PUBLISHABLE_KEY && process.env.SUPABASE_PUBLISHABLE_KEY) {
  supabaseDefine["import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY"] = JSON.stringify(process.env.SUPABASE_PUBLISHABLE_KEY);
}

function r3fStripTsdSourcePlugin(): Plugin {
  return {
    name: "buildora-r3f-strip-tsd-source",
    enforce: "post",
    transform(code, id) {
      if (!/src\/components\/app\/(House3D|HouseFurniture|ModernFacade)\.tsx(\?|$)/.test(id)) return null;
      if (!code.includes("data-tsd-source")) return null;
      const cleaned = code
        .replace(/(?:,\s*)?["']data-tsd-source["']\s*:\s*["'][^"']*["']/g, "")
        .replace(/\{\s*,/g, "{");
      return { code: cleaned, map: null };
    },
  };
}

export default defineConfig({
  nitro: {
    preset: process.env.VERCEL ? "vercel" : process.env.NITRO_PRESET || "node-server",
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
    router: {
      autoCodeSplitting: process.argv.includes("build"),
    },
  },
  vite: {
    define: supabaseDefine,
    resolve: {
      dedupe: [
        "react",
        "react-dom",
        "react-dom/client",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "its-fine",
        "zustand",
        "@tanstack/react-router",
        "@tanstack/react-store",
        "@tanstack/react-query",
        "@tanstack/query-core",
      ],
    },
    plugins: [liveApiWsPlugin(), r3fStripTsdSourcePlugin()],
    optimizeDeps: {
      exclude: [
        "@ai-sdk/openai",
        "@google/genai",
        "@tanstack/router-core/ssr/server",
        "ai",
        "drizzle-orm",
        "drizzle-orm/node-postgres",
        "drizzle-orm/pg-core",
        "firebase-admin/app",
        "firebase-admin/auth",
        "h3-v2",
        "pg",
      ],
      include: [
        "react",
        "react-dom",
        "react-dom/client",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "its-fine",
        "suspend-react",
        "zustand",
        "zustand/traditional",
        "use-sync-external-store",
        "use-sync-external-store/shim",
        "use-sync-external-store/shim/with-selector",
        "motion/react",
        "lucide-react",
        "@radix-ui/react-accordion",
        "@radix-ui/react-alert-dialog",
        "@radix-ui/react-aspect-ratio",
        "@radix-ui/react-avatar",
        "@radix-ui/react-checkbox",
        "@radix-ui/react-collapsible",
        "@radix-ui/react-context-menu",
        "@radix-ui/react-dialog",
        "@radix-ui/react-dropdown-menu",
        "@radix-ui/react-hover-card",
        "@radix-ui/react-label",
        "@radix-ui/react-menubar",
        "@radix-ui/react-navigation-menu",
        "@radix-ui/react-popover",
        "@radix-ui/react-progress",
        "@radix-ui/react-radio-group",
        "@radix-ui/react-scroll-area",
        "@radix-ui/react-select",
        "@radix-ui/react-separator",
        "@radix-ui/react-slider",
        "@radix-ui/react-slot",
        "@radix-ui/react-switch",
        "@radix-ui/react-tabs",
        "@radix-ui/react-toggle",
        "@radix-ui/react-toggle-group",
        "@radix-ui/react-tooltip",
        "@react-three/drei",
        "@react-three/fiber",
        "@tanstack/history",
        "@tanstack/react-query",
        "@tanstack/react-router",
        "@tanstack/react-store",
        "@tanstack/react-router > @tanstack/react-store",
        "@tanstack/router-core",
        "@tanstack/router-core/isServer",
        "@tanstack/router-core/ssr/client",
        "seroval",
        "@vis.gl/react-google-maps",
        "sonner",
        "firebase/app",
        "firebase/auth",
        "clsx",
        "tailwind-merge",
        "class-variance-authority",
        "cmdk",
        "embla-carousel-react",
        "react-day-picker",
        "react-resizable-panels",
        "vaul",
        "zod",
        "three",
        "three-stdlib",
        "three/examples/jsm/environments/RoomEnvironment.js",
        "recharts",
        "date-fns",
        "react-hook-form",
        "@hookform/resolvers/zod",
        "input-otp",
      ],
    },
    server: {
      host: "0.0.0.0",
      port: 3000,
      allowedHosts: true,
      hmr: process.env.DISABLE_HMR !== "true",
      watch: process.env.DISABLE_HMR === "true" ? null : {},
    },
  },
});
