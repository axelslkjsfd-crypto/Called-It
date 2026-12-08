"use client";

import { useState } from "react";

export function CopyCode({ code }: { code: string }) {
  const [label, setLabel] = useState("Copy");
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code);
          setLabel("Copied");
        } catch {
          setLabel("Select it");
        }
      }}
      className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-bold outline-accent"
    >
      {label}
    </button>
  );
}
