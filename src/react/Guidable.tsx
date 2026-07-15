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
  as = "span",
  className,
  style,
  children,
}: GuidableProps) {
  const { registry } = useAIJoyride();
  const ref = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    const unregister = registry.registerAction(
      {
        id,
        capabilityId,
        description,
        kind,
        route,
        completionEvent,
      },
      () => ref.current,
    );
    return unregister;
  }, [registry, id, capabilityId, description, kind, route, completionEvent]);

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
