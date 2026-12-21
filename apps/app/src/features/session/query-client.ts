import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { ApiError } from "../../lib/api.ts";
import { SESSION_QUERY_KEY } from "./session.api.ts";

/**
 * A 401 anywhere means the session is gone (expired, revoked or signed in elsewhere):
 * drop the cached session so the route layouts send the person to /auth/sign-in.
 */
export function createQueryClient(): QueryClient {
  const handleError = (error: unknown) => {
    if (error instanceof ApiError && error.statusCode === 401) {
      client.removeQueries({ predicate: (query) => query.queryKey[0] !== SESSION_QUERY_KEY[0] });
      client.setQueryData(SESSION_QUERY_KEY, null);
    }
  };
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError: handleError }),
    mutationCache: new MutationCache({ onError: handleError }),
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
  });
  return client;
}
