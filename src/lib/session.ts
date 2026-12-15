import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  getCurrentAuthUser,
  isAuthReady,
  subscribeAuthState,
  type AuthUserSummary,
} from "@/lib/client-auth";
import { getMyAccount } from "@/lib/db.functions";

export function useUser() {
  const [user, setUser] = useState<AuthUserSummary | null>(null);
  const [ready, setReady] = useState<boolean>(false);

  useEffect(() => {
    const sync = () => {
      setUser(getCurrentAuthUser());
      setReady(isAuthReady());
    };
    sync();
    const unsub = subscribeAuthState(sync);
    return () => unsub();
  }, []);

  return { user, ready };
}

export function useAccount() {
  const { user, ready } = useUser();
  const fetchAccount = useServerFn(getMyAccount);

  const q = useQuery({
    queryKey: ["account", user?.uid],
    enabled: ready && !!user,
    queryFn: () => fetchAccount(),
  });

  return { user, ready: ready && (!user || !q.isLoading), account: q.data };
}
