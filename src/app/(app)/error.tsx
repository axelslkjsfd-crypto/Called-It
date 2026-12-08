"use client";

// Shown if a signed-in screen crashes, instead of a blank page.
export default function ErrorScreen({ reset }: { reset: () => void }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-warn-soft px-4 py-6 text-center text-warn">
      <p className="font-bold">Something went wrong.</p>
      <button
        onClick={reset}
        className="self-center rounded-xl bg-accent px-4 py-2 font-bold text-accent-ink"
      >
        Try again
      </button>
    </div>
  );
}
