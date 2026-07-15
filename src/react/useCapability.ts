import * as React from "react";
import type { Capability } from "../core/types";
import { useDocent } from "./Provider";

export function useCapability(cap: Capability) {
  const { registry } = useDocent();
  const capRef = React.useRef(cap);
  capRef.current = cap;

  React.useEffect(() => {
    const unregister = registry.registerCapability(capRef.current);
    return unregister;
  }, [registry, cap.id]);
}
