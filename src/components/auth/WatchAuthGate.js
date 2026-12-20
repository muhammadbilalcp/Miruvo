"use client";
import React from "react";
import { Spinner } from "@nextui-org/react";
import { useFirebaseAuth, AuthForm } from "./FirebaseAuthProvider";

export default function WatchAuthGate({ children, title, epNum }) {
  const { user, loading } = useFirebaseAuth();

  if (loading) {
    return (
      <div className="w-full aspect-video rounded-xl border border-white/10 bg-[#0d0d10] flex flex-col items-center justify-center gap-3">
        <Spinner color="danger" size="lg" />
        <p className="text-sm text-zinc-400">Checking your Miruvo account...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="w-full rounded-2xl border border-white/10 bg-gradient-to-b from-[#16090b] via-[#0d0d10] to-[#0a0a0c] px-5 py-10 sm:py-14 flex items-center justify-center shadow-2xl">
        <div className="w-full max-w-md">
          <AuthForm
            title="Sign in to watch"
            subtitle={
              title
                ? `Create a free Miruvo account or sign in to watch ${title}${epNum ? ` (Episode ${epNum})` : ""}.`
                : "Create a free Miruvo account or sign in to watch anime on Miruvo."
            }
          />
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
