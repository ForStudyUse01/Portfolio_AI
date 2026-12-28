"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Button, Field, Input, Notice } from "@/components/ui";
import { logIn, requestPasswordReset, signInWithGoogle, signUp, updatePassword, type AuthState } from "./actions";

type Mode = "login" | "signup" | "forgot" | "reset";

const CONFIG = {
  login: { title: "Log in", action: logIn, submit: "Log in" },
  signup: { title: "Create your account", action: signUp, submit: "Create account" },
  forgot: { title: "Reset your password", action: requestPasswordReset, submit: "Send reset link" },
  reset: { title: "Choose a new password", action: updatePassword, submit: "Save password" },
} as const;

/** `local`: the built-in database has no mail server and no Google sign-in, so neither is offered. */
export function AuthForm({ mode, next, initialError, local, google, name }: { mode: Mode; next?: string; initialError?: string; local?: boolean; google?: boolean; name?: string }) {
  const { title, action, submit } = CONFIG[mode];
  const [state, formAction, pending] = useActionState<AuthState, FormData>(action, { error: initialError });
  // Controlled, so a rejected attempt does not wipe what was typed (React resets forms after an action).
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState(name ?? "");
  const noMail = local && mode === "forgot";

  return (
    <div className="w-full max-w-sm">
      <h1 className="title-type mb-6 text-2xl">{title}</h1>
      {noMail ? (
        <Notice>This site sends no email, so it cannot reset passwords. Ask the site owner.</Notice>
      ) : state.notice ? (
        <Notice tone="success">{state.notice}</Notice>
      ) : (
        <form action={formAction} className="space-y-4">
          {next && <input type="hidden" name="next" value={next} />}
          {mode === "signup" && (
            <Field label="Name">
              <Input name="name" autoComplete="name" maxLength={120} value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </Field>
          )}
          {mode !== "reset" && (
            <Field label="Email">
              <Input name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
          )}
          {mode !== "forgot" && (
            <Field label={mode === "reset" ? "New password" : "Password"} hint={mode === "login" ? undefined : "At least 10 characters."}>
              <Input
                name="password"
                type="password"
                required
                minLength={mode === "login" ? 1 : 10}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
              />
            </Field>
          )}
          {state.error && <Notice tone="danger">{state.error}</Notice>}
          <Button type="submit" className="w-full" loading={pending}>
            {submit}
          </Button>
        </form>
      )}

      {!local && google && (mode === "login" || mode === "signup") && (
        <form action={signInWithGoogle} className="mt-3">
          <Button type="submit" variant="secondary" className="w-full">
            Continue with Google
          </Button>
        </form>
      )}

      <p className="mt-6 flex flex-wrap justify-between gap-2 text-sm text-muted">
        {mode === "login" ? (
          <>
            {!local && (
              <Link href="/forgot-password" className="underline">
                Forgot password?
              </Link>
            )}
            <Link href="/signup" className="underline">
              Create an account
            </Link>
          </>
        ) : (
          <Link href="/login" className="underline">
            Back to log in
          </Link>
        )}
      </p>
    </div>
  );
}
