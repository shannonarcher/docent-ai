import * as React from "react";
import type { GuidableAction } from "../core/types";
import { useAIJoyride } from "./Provider";

type GuidableProps = Omit<GuidableAction, "id"> & {
  id: string;
  as?: keyof JSX.IntrinsicElements;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
};

export function Guidable({
  id,
  capabilityId,
  description,
  kind,
  route,
  completionEvent,
  placement,
  as = "span",
  className,
  style,
  children,
}: GuidableProps) {
  const { registry } = useAIJoyride();
  const ref = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    // If the action is already declared in a static manifest via useActions,
    // preserve its metadata and only attach the element resolver.
    const existing = registry.getAction(id);
    const action: GuidableAction = existing ?? {
      id,
      capabilityId,
      description,
      kind,
      route,
      completionEvent,
      placement,
    };
    const unregister = registry.registerAction(action, () => ref.current);
    return unregister;
  }, [registry, id, capabilityId, description, kind, route, completionEvent, placement]);

  const Wrapper = as as React.ElementType;
  return (
    <Wrapper
      ref={(node: HTMLElement | null) => {
        ref.current = node;
      }}
      data-guide-id={id}
      className={className}
      style={style}
    >
      {children}
    </Wrapper>
  );
}
