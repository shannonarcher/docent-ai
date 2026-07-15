import * as React from "react";
import type { SavedTour } from "../core/store";
import { useAIJoyride } from "./Provider";

export type UseSavedToursResult = {
  tours: SavedTour[];
  loading: boolean;
  refresh: () => Promise<void>;
  remove: (id: string) => Promise<void>;
};

export function useSavedTours(): UseSavedToursResult {
  const { store } = useAIJoyride();
  const [tours, setTours] = React.useState<SavedTour[]>([]);
  const [loading, setLoading] = React.useState(false);

  const refresh = React.useCallback(async () => {
    if (!store) {
      setTours([]);
      return;
    }
    setLoading(true);
    try {
      const list = await store.list();
      setTours(list);
    } finally {
      setLoading(false);
    }
  }, [store]);

  React.useEffect(() => {
    void refresh();
    if (store?.subscribe) {
      return store.subscribe(() => {
        void refresh();
      });
    }
    return undefined;
  }, [refresh, store]);

  const remove = React.useCallback(
    async (id: string) => {
      if (!store) return;
      await store.delete(id);
      await refresh();
    },
    [refresh, store],
  );

  return { tours, loading, refresh, remove };
}
