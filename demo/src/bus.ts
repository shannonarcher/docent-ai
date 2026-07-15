import { useAIJoyride } from "ai-joyride/react";

export function useAeroTagBus() {
  const { bus } = useAIJoyride();
  return bus;
}
