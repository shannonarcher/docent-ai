import * as React from "react";
import type { GuidableAction } from "../core/types";
import { useAIJoyride } from "./Provider";

export function useAction(action: GuidableAction) {
  const { registry } = useAIJoyride();
  const ref = React.useRef(action);
  ref.current = action;
  React.useEffect(() => {
    const unregister = registry.registerAction(ref.current);
    return unregister;
  }, [registry, action.id]);
}

export function useActions(actions: GuidableAction[]) {
  const { registry } = useAIJoyride();
  React.useEffect(() => {
    const unsubs = actions.map((a) => registry.registerAction(a));
    return () => {
      for (const u of unsubs) u();
    };
  }, [registry, actions]);
}
