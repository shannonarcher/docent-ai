import * as React from "react";
import type { EngineRenderer, EngineRendererStep } from "../core/engine";
import type { GuidableActionKind, TooltipPlacement } from "../core/types";

function defaultPlacementForKind(kind?: GuidableActionKind): TooltipPlacement {
  // "auto" lets joyride pick, but it often chooses to overlap the target when
  // there's ambiguous space; prefer a side that's typically clear.
  switch (kind) {
    case "type":
      return "top";
    case "select":
      return "right";
    default:
      return "right";
  }
}

type LazyJoyride = React.ComponentType<any>;

let joyrideModulePromise: Promise<LazyJoyride | null> | null = null;

function loadJoyride(): Promise<LazyJoyride | null> {
  if (joyrideModulePromise) return joyrideModulePromise;
  joyrideModulePromise = (async () => {
    try {
      const mod = (await import(/* @vite-ignore */ "react-joyride")) as {
        default: LazyJoyride;
      };
      return mod.default;
    } catch {
      return null;
    }
  })();
  return joyrideModulePromise;
}

export type UseJoyrideRendererResult = {
  renderer: EngineRenderer;
  element: React.ReactNode;
};

export function useJoyrideRenderer(opts?: {
  onManualNext?: () => void;
  continuous?: boolean;
  disableScrolling?: boolean;
}): UseJoyrideRendererResult {
  const [current, setCurrent] = React.useState<EngineRendererStep | null>(null);
  const [Joyride, setJoyride] = React.useState<LazyJoyride | null>(null);

  React.useEffect(() => {
    let alive = true;
    loadJoyride().then((c) => {
      if (alive) setJoyride(() => c);
    });
    return () => {
      alive = false;
    };
  }, []);

  const renderer = React.useMemo<EngineRenderer>(
    () => ({
      onStep(step) {
        setCurrent(step);
      },
      onFinish() {
        setCurrent(null);
      },
    }),
    [],
  );

  const steps = React.useMemo(() => {
    if (!current) return [];
    const placement =
      current.action.placement ?? defaultPlacementForKind(current.action.kind);
    return [
      {
        target: current.target as HTMLElement,
        content: current.step.instruction,
        disableBeacon: true,
        placement,
        hideFooter: true,
      },
    ];
  }, [current]);

  const handleCallback = React.useCallback(
    (data: { type?: string; action?: string; index?: number }) => {
      if (data.type === "step:after" && data.action !== "close") {
        opts?.onManualNext?.();
      }
    },
    [opts],
  );

  const element = current && Joyride ? (
    <Joyride
      // Remount joyride per step. React-Joyride caches spotlight geometry
      // relative to the previous target, so swapping `steps[0].target` in
      // place lands the tooltip on the new element but the spotlight (and
      // sometimes the tooltip arrow) can stay anchored to the old one — most
      // visibly when the previous target unmounts, or the next target is
      // inside a modal that just opened.
      key={`${current.step.actionId}:${current.index}`}
      steps={steps}
      run
      stepIndex={0}
      continuous={opts?.continuous ?? true}
      disableScrolling={opts?.disableScrolling ?? false}
      disableOverlayClose
      hideBackButton
      hideCloseButton
      showSkipButton={false}
      spotlightClicks
      callback={handleCallback}
      styles={{
        options: {
          zIndex: 10_000,
          primaryColor: "#0f172a",
          overlayColor: "rgba(15, 23, 42, 0.35)",
        },
        buttonNext: { display: "none" },
        buttonBack: { display: "none" },
        buttonClose: { display: "none" },
        buttonSkip: { display: "none" },
      }}
    />
  ) : null;

  return { renderer, element };
}
