import type { Metadata } from "next";
import { LogInForm } from "@/components/auth-forms";
import { Footer } from "@/components/kit";
import { Logo } from "@/components/ui";

export const metadata: Metadata = { title: "Log in · Called It" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-4 py-12">
      <Logo className="text-5xl" />
      <p className="font-display text-xl font-semibold text-balance">
        Make friend bets official. Lock the terms, settle the result, and actually get paid.
      </p>
      <LogInForm />
      <Footer />
    </main>
  );
}
