import { useCallback, useEffect, useRef, useState } from "react";
import { listClients, type ClientListItem, type ClientType } from "../../api/clients";

type State = { items: ClientListItem[]; total: number; status: "loading" | "ready" | "failed" };

/** Loads clients for a filter, a page at a time. Changing the filter cancels the older request, so a slow
 *  answer for "Ra" can never replace the results for "Rahim". */
export function useClientList(q: string, type: ClientType | null, archived: boolean) {
  const [state, setState] = useState<State>({ items: [], total: 0, status: "loading" });
  const request = useRef<AbortController | null>(null);

  const load = useCallback(
    (offset: number) => {
      request.current?.abort();
      const current = new AbortController();
      request.current = current;
      setState((s) => ({ ...s, status: "loading" }));
      listClients({ q, type, archived }, offset, current.signal)
        .then((page) => {
          if (current.signal.aborted) return;
          setState((s) => ({
            items: offset === 0 ? page.items : [...s.items, ...page.items],
            total: page.total,
            status: "ready",
          }));
        })
        .catch(() => {
          if (!current.signal.aborted) setState((s) => ({ ...s, status: "failed" }));
        });
    },
    [q, type, archived],
  );

  useEffect(() => {
    load(0);
    return () => request.current?.abort();
  }, [load]);

  return { ...state, reload: () => load(0), loadMore: () => load(state.items.length) };
}
