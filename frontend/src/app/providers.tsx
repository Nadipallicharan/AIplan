import { QueryClient, useQuery } from "@tanstack/react-query";
import { request } from "../services/api";
export const client = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 30000 } },
});
export function useData(url: string) {
  return useQuery({
    queryKey: [url],
    queryFn: ({ signal }) => request(url, "get", undefined, undefined, signal),
    enabled: !!url,
  });
}
export function State({ query: q }: { query: ReturnType<typeof useData> }) {
  if (q.isLoading)
    return (
      <div role="status" className="skeleton">
        Loading…
      </div>
    );
  if (q.error)
    return (
      <p role="alert">
        {q.error.message} <button onClick={() => q.refetch()}>Retry</button>
      </p>
    );
  return null;
}
client.setQueryDefaults(["tutor-state"], { gcTime: Infinity });
