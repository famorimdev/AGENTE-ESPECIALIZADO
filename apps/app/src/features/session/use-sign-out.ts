import { useMutation, useQueryClient } from "@tanstack/react-query";
import { SESSION_QUERY_KEY, signOut } from "./session.api.ts";

/** Revokes the session on the API, then clears client state; the layouts redirect to /auth/sign-in. */
export function useSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: signOut,
    onSuccess: () => {
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== SESSION_QUERY_KEY[0],
      });
      queryClient.setQueryData(SESSION_QUERY_KEY, null);
    },
  });
}
