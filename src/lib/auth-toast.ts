import { toast } from "sonner";
import type { MsgKey, Vars } from "@/lib/i18n";

export type AuthSuccessEvent =
  | { kind: "register"; appId?: string | null; identifier?: string | null }
  | { kind: "signin"; identifier?: string | null }
  | { kind: "reset_request"; email: string }
  | { kind: "reset_complete"; email?: string | null };

type Translator = (key: MsgKey, vars?: Vars) => string;

export interface ToastPayload {
  title: string;
  description?: string;
}

export function buildAuthSuccessToast(event: AuthSuccessEvent, t: Translator): ToastPayload {
  switch (event.kind) {
    case "register": {
      const cleanId = event.appId?.trim();
      const title = cleanId
        ? t("app_id_assigned_toast", { id: cleanId })
        : t("signup_success_toast");
      const description = event.identifier?.trim() || undefined;
      return { title, description };
    }
    case "signin": {
      return {
        title: t("signin_success_toast"),
        description: event.identifier?.trim() || undefined,
      };
    }
    case "reset_request": {
      return {
        title: t("reset_sent"),
        description: event.email.trim(),
      };
    }
    case "reset_complete": {
      return {
        title: t("reset_success"),
        description: event.email?.trim() || undefined,
      };
    }
  }
}

export function notifyAuthSuccess(event: AuthSuccessEvent, t: Translator): void {
  const { title, description } = buildAuthSuccessToast(event, t);
  toast.success(title, {
    ...(description ? { description } : {}),
    duration: 4500,
  });
}
