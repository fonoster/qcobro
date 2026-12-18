import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * A query parameter that only matters on arrival, such as the Panel's `?new=1`: returns the value
 * the page was opened with and drops it from the URL, so a reload doesn't repeat the action.
 */
export function useArrivalParam(name: string): string | null {
  const [params, setParams] = useSearchParams();
  const [value] = useState(() => params.get(name));
  useEffect(() => {
    if (value === null) return;
    setParams(
      (prev) => {
        prev.delete(name);
        return prev;
      },
      { replace: true }
    );
    // Only on arrival.
  }, []);
  return value;
}
