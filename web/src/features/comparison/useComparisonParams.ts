import { useCallback, useMemo, useSyncExternalStore } from "react";
import { parseParams, serializeParams, type ComparisonDomain, type ComparisonParams } from "./params";

const CHANGE = "comparisonchange";

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(CHANGE, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(CHANGE, onChange);
  };
}

// Same idea as the dashboard: the URL is the store, the server renders the defaults.
export function useComparisonParams(domain: ComparisonDomain) {
  const search = useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => "",
  );
  const params = useMemo(() => parseParams(search, domain), [search, domain]);

  const update = useCallback(
    (patch: Partial<ComparisonParams>) => {
      const next = { ...parseParams(window.location.search, domain), ...patch };
      window.history.replaceState(null, "", `${window.location.pathname}${serializeParams(next, domain)}`);
      window.dispatchEvent(new Event(CHANGE));
    },
    [domain],
  );

  return { params, update };
}
