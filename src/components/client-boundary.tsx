"use client";

import { useEffect, useState } from "react";
import { HomeSkeleton } from "./home-skeleton";

export function ClientBoundary({ home, children }: { home: boolean; children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(true);
  }, []);
  if (!ready) return home ? <HomeSkeleton /> : <div className="co-stage-placeholder" aria-hidden="true" />;
  return children;
}
