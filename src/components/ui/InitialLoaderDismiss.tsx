"use client";

import { useEffect } from "react";

export function InitialLoaderDismiss() {
  useEffect(() => {
    const el = document.getElementById("padonde-initial-loader");
    if (el) el.remove();
  }, []);

  return null;
}
