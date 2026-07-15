import * as React from "react";
import type { EngineRenderer, EngineRendererStep } from "../core/engine";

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
    return [
      {
        target: current.target as HTMLElement,
        content: current.step.instruction,
        disableBeacon: true,
        placement: "auto" as const,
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
      steps={steps}
      run
      stepIndex={0}
      continuous={opts?.continuous ?? true}
      disableScrolling={opts?.disableScrolling ?? false}
      disableOverlayClose
      hideBackButton
      hideCloseButton={false}
      showSkipButton={false}
      spotlightClicks
      callback={handleCallback}
      styles={{
        options: {
          zIndex: 10_000,
          primaryColor: "#0f172a",
        },
      }}
    />
  ) : null;

  return { renderer, element };
}
