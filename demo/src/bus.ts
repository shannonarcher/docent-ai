import { useDocent } from "docent-ai/react";

/**
 * Shared shortcut for both demos — grabs the completion event bus the
 * provider already sets up. Named `useAppBus` because the same bus serves
 * every demo route (AeroTag, PixelForge, …).
 */
export function useAppBus() {
  const { bus } = useDocent();
  return bus;
}

// Back-compat alias — remove once AeroTag stops importing it.
export { useAppBus as useAeroTagBus };
