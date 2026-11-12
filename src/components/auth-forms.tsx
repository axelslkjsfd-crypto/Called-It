"use client";

import Link from "next/link";
import { useActionState } from "react";
import { logIn, signUp } from "@/app/actions/auth";
import { Field, FormMessage, PrimaryButton } from "@/components/ui";

export function LogInForm() {
  const [state, action, pending] = useActionState(logIn, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required />
      <FormMessage state={state} />
      <PrimaryButton pending={pending}>Log in</PrimaryButton>
      <p className="text-center text-sm text-muted">
        New here?{" "}
        <Link href="/signup" className="font-bold text-accent">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function SignUpForm() {
  const [state, action, pending] = useActionState(signUp, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field
        label="Your name"
        name="display_name"
        maxLength={40}
        autoComplete="nickname"
        hint="What your friends see on bets and the leaderboard."
        required
      />
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <Field
        label="Password"
        name="password"
        type="password"
        minLength={6}
        autoComplete="new-password"
        hint="At least 6 characters."
        required
      />
      <FormMessage state={state} />
      <PrimaryButton pending={pending}>Create account</PrimaryButton>
      <p className="text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-bold text-accent">
          Log in
        </Link>
      </p>
    </form>
  );
}
