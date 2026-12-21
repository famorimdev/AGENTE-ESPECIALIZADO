import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, createContext, useContext, useMemo } from "react";
import { SESSION_QUERY_KEY, type SessionUser, fetchSession } from "./session.api.ts";

type SessionState =
  | { status: "loading"; user: null }
  | { status: "authenticated"; user: SessionUser }
  | { status: "unauthenticated"; user: null }
  | { status: "error"; user: null; retry: () => void };

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: fetchSession,
    staleTime: Number.POSITIVE_INFINITY,
  });

  const state = useMemo<SessionState>(() => {
    if (query.isError) {
      return {
        status: "error",
        user: null,
        retry: () => void queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY }),
      };
    }
    if (query.data === undefined) return { status: "loading", user: null };
    if (query.data === null) return { status: "unauthenticated", user: null };
    return { status: "authenticated", user: query.data };
  }, [query.isError, query.data, queryClient]);

  return <SessionContext.Provider value={state}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionState {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used within a SessionProvider");
  return value;
}
