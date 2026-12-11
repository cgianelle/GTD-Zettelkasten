import { useState, useCallback, useEffect, useRef } from "react";
import { authApi } from "../api/auth";

export function useFavorites() {
  const [favorites, setFavorites] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  // Debounce timer ref so rapid toggles send a single request
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load favorites from server on mount
  useEffect(() => {
    authApi
      .getFavorites()
      .then((res) => {
        setFavorites(res.data.favorites);
        setLoaded(true);
      })
      .catch(() => {
        // If not authenticated yet, just start empty
        setLoaded(true);
      });
  }, []);

  // Persist to server whenever favorites change (after initial load)
  const syncToServer = useCallback((ids: string[]) => {
    if (syncTimer.current) clearTimeout(syncTimer.current);
    syncTimer.current = setTimeout(() => {
      authApi.setFavorites(ids).catch(() => {
        // Silently ignore network errors; local state is still correct
      });
    }, 300);
  }, []);

  const toggle = useCallback(
    (id: string) => {
      setFavorites((prev) => {
        const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
        syncToServer(next);
        return next;
      });
    },
    [syncToServer]
  );

  const isFavorite = useCallback((id: string) => favorites.includes(id), [favorites]);

  return { favorites, toggle, isFavorite, loaded };
}
