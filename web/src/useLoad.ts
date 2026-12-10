import { useCallback, useEffect, useState } from "react";

export const message = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

/** Load on mount and whenever `load` changes; a slower, older response never replaces a newer one. */
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let current = true;
    setError(null);
    load().then(
      (d) => current && setData(d),
      (e: unknown) => current && setError(message(e)),
    );
    return () => {
      current = false;
    };
  }, [load, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, reload };
}
