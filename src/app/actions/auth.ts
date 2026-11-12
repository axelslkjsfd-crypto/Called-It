"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string; message?: string } | undefined;

// Turn Supabase's error text into something a person can act on.
function friendly(message: string) {
  if (/invalid login credentials/i.test(message))
    return "That email and password don't match. Try again.";
  if (/already registered|already been registered/i.test(message))
    return "There's already an account with that email. Log in instead.";
  if (/email not confirmed/i.test(message))
    return "Confirm your email first. Check your inbox for the link.";
  if (/rate limit/i.test(message))
    return "Too many tries in a row. Wait a minute and try again.";
  if (/fetch failed|network/i.test(message))
    return "Can't reach the server right now. Try again in a minute.";
  return message;
}

const text = (formData: FormData, key: string) =>
  String(formData.get(key) ?? "").trim();

export async function logIn(_: FormState, formData: FormData): Promise<FormState> {
  const email = text(formData, "email");
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: friendly(error.message) };
  redirect("/");
}

export async function signUp(_: FormState, formData: FormData): Promise<FormState> {
  const displayName = text(formData, "display_name");
  const email = text(formData, "email");
  const password = String(formData.get("password") ?? "");
  if (!displayName) return { error: "Add the name your friends know you by." };
  if (displayName.length > 40) return { error: "Keep your name under 40 characters." };
  if (!email) return { error: "Enter your email." };
  if (password.length < 6) return { error: "Use a password with at least 6 characters." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    // The database trigger copies this into profiles.display_name.
    options: { data: { display_name: displayName } },
  });
  if (error) return { error: friendly(error.message) };
  // With email confirmation on, Supabase creates the account but no session.
  if (!data.session)
    return { message: "Account created. Check your email for a confirmation link, then log in." };
  redirect("/");
}

export async function logOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
