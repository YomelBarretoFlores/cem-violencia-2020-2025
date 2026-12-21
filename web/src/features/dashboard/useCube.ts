import { useEffect, useState } from "react";
import type { Cube } from "@/data/schemas";

type State = { status: "loading" } | { status: "ready"; cube: Cube } | { status: "error" };

export function useCube(load: () => Promise<Cube>) {
  const [state, setState] = useState<State>({ status: "loading" });
  useEffect(() => {
    let active = true;
    load().then(
      (cube) => active && setState({ status: "ready", cube }),
      () => active && setState({ status: "error" }),
    );
    return () => {
      active = false;
    };
  }, [load]);
  return state;
}
