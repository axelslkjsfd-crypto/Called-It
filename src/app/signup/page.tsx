import type { Metadata } from "next";
import { SignUpForm } from "@/components/auth-forms";
import { Footer } from "@/components/kit";
import { Logo } from "@/components/ui";

export const metadata: Metadata = { title: "Sign up · Called It" };

export default function SignUpPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-4 py-12">
      <Logo className="text-5xl" />
      <h1 className="font-display text-2xl font-bold">Create your account</h1>
      <SignUpForm />
      <Footer />
    </main>
  );
}
