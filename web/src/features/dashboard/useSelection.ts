import { useCallback, useMemo, useSyncExternalStore } from "react";
import { defaultSelection, parseSelection, serializeSelection, type Selection, type SelectionDomain } from "@/domain";

const CHANGE = "selectionchange";

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(CHANGE, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(CHANGE, onChange);
  };
}

// The URL is the store, so any view can be shared; the server renders the default selection.
export function useSelection(domain: SelectionDomain) {
  const search = useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => "",
  );
  const selection = useMemo(() => parseSelection(search, domain), [search, domain]);

  const update = useCallback(
    (patch: Partial<Selection>) => {
      const next = { ...parseSelection(window.location.search, domain), ...patch };
      window.history.replaceState(null, "", `${window.location.pathname}${serializeSelection(next, domain)}`);
      window.dispatchEvent(new Event(CHANGE));
    },
    [domain],
  );
  const reset = useCallback(() => update(defaultSelection(domain)), [update, domain]);

  return { selection, update, reset };
}
