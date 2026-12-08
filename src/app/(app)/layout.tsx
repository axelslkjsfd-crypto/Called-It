import { Suspense } from "react";
import { BottomNav } from "@/components/bottom-nav";
import { Footer } from "@/components/kit";
import { Logo } from "@/components/ui";

// Phone-style shell for every signed-in screen: header, scrolling content,
// bottom tab bar. On desktop it stays a centered phone-width column.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col border-x border-line bg-sunk">
      <header className="sticky top-0 z-10 border-b border-line bg-surface px-4 py-3">
        <Logo className="text-xl" />
      </header>
      <main className="flex flex-1 flex-col gap-4 px-4 py-4">{children}</main>
      <Footer />
      {/* The nav reads the address, which isn't known ahead of time on group pages. */}
      <Suspense fallback={<div className="h-14 border-t border-line bg-surface" />}>
        <BottomNav />
      </Suspense>
    </div>
  );
}
