import { useEffect, useState } from 'react';

/** Call an async fetcher immediately and then every `ms` milliseconds. */
export function usePolling(fetcher, ms = 2000) {
  const [data, setData] = useState(null);
  useEffect(() => {
    let alive = true;
    const run = () => fetcher().then((d) => alive && setData(d)).catch(() => {});
    run();
    const id = setInterval(run, ms);
    return () => { alive = false; clearInterval(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ms]);
  return data;
}
