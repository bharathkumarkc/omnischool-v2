import { useEffect, useState, useCallback } from "react";
import { http } from "../lib/api";

interface State<T> { data: T | null; loading: boolean; error: string | null }

/** Tiny REST-GET hook. Skip a full data-fetching library when one isn't needed. */
export function useApi<T = unknown>(path: string | null, deps: unknown[] = []) {
  const [state, setState] = useState<State<T>>({ data: null, loading: !!path, error: null });

  const refetch = useCallback(async () => {
    if (!path) return;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const { data } = await http.get<T>(path);
      setState({ data, loading: false, error: null });
    } catch (e: any) {
      setState({ data: null, loading: false, error: e?.response?.data?.message ?? e?.message ?? "Request failed" });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, ...deps]);

  useEffect(() => { void refetch(); }, [refetch]);

  return { ...state, refetch };
}
