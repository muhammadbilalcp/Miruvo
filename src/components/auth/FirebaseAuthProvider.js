"use client";
import React, { createContext, useContext, useEffect, useState } from "react";
import Image from "next/image";
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
} from "firebase/auth";
import { Modal, ModalContent, ModalBody, Button, Input } from "@nextui-org/react";
import { toast } from "sonner";
import { auth, googleProvider, initAnalytics } from "@/lib/firebase";

const MIRUVO_LOGO = "/assets/aistudio/3D44C3BF-3FF5-498C-A2A5-1EDDB63D209C_32126f72.png";

const FirebaseAuthContext = createContext({
  user: null,
  loading: true,
  isAuthModalOpen: false,
  openAuthModal: () => {},
  closeAuthModal: () => {},
  signInWithGoogle: async () => {},
  signInWithEmail: async () => {},
  signUpWithEmail: async () => {},
  logout: async () => {},
});

export function formatAuthError(error) {
  const code = error?.code || "";
  if (code === "auth/popup-closed-by-user") return "Sign-in popup was closed before completing.";
  if (code === "auth/cancelled-popup-request") return "Another sign-in popup is already open.";
  if (code === "auth/unauthorized-domain") {
    return "This domain is not authorized in Firebase Console (Authentication → Settings → Authorized domains).";
  }
  if (code === "auth/operation-not-allowed") {
    return "This sign-in method is disabled in Firebase Console (Authentication → Sign-in method).";
  }
  if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
    return "Invalid email or password.";
  }
  if (code === "auth/email-already-in-use") return "An account with this email already exists.";
  if (code === "auth/weak-password") return "Password must be at least 6 characters.";
  if (code === "auth/invalid-email") return "Please enter a valid email address.";
  return error?.message || "Authentication failed. Please try again.";
}

export function GoogleIcon() {
  return (
    <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function AuthForm({ onSuccess, title = "Sign in to Miruvo", subtitle = "Sign in to unlock anime streaming and save your account session." }) {
  const { signInWithGoogle, signInWithEmail, signUpWithEmail } = useFirebaseAuth();
  const [mode, setMode] = useState("login");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleGoogle = async () => {
    setError("");
    setSubmitting(true);
    try {
      const signedInUser = await signInWithGoogle();
      if (signedInUser) onSuccess?.(signedInUser);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const signedInUser =
        mode === "login"
          ? await signInWithEmail(email.trim(), password)
          : await signUpWithEmail(email.trim(), password, displayName.trim());
      if (signedInUser) onSuccess?.(signedInUser);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col items-center w-full">
      <Image
        src={MIRUVO_LOGO}
        alt="Miruvo"
        width={96}
        height={96}
        className="rounded-2xl object-cover mb-3 border border-white/10"
      />
      <h2 className="text-2xl font-bold text-white tracking-tight text-center">{title}</h2>
      <p className="text-sm text-zinc-400 text-center mt-1 mb-5 max-w-sm">{subtitle}</p>

      <Button
        onPress={handleGoogle}
        isDisabled={submitting}
        className="w-full bg-white text-black font-semibold hover:bg-zinc-200 transition-colors"
        size="lg"
        radius="md"
        startContent={<GoogleIcon />}
      >
        Continue with Google
      </Button>

      <div className="flex items-center gap-3 w-full my-4">
        <div className="flex-1 h-px bg-white/10" />
        <span className="text-xs uppercase tracking-wider text-zinc-500">or with email</span>
        <div className="flex-1 h-px bg-white/10" />
      </div>

      <form onSubmit={handleSubmit} className="w-full flex flex-col gap-3">
        {mode === "signup" && (
          <Input
            type="text"
            label="Display Name"
            variant="bordered"
            radius="md"
            value={displayName}
            onValueChange={setDisplayName}
            classNames={{
              inputWrapper: "border-white/15 bg-black/40 data-[hover=true]:border-white/30",
              label: "text-zinc-400",
            }}
          />
        )}
        <Input
          type="email"
          label="Email"
          variant="bordered"
          radius="md"
          isRequired
          value={email}
          onValueChange={setEmail}
          classNames={{
            inputWrapper: "border-white/15 bg-black/40 data-[hover=true]:border-white/30",
            label: "text-zinc-400",
          }}
        />
        <Input
          type="password"
          label="Password"
          variant="bordered"
          radius="md"
          isRequired
          value={password}
          onValueChange={setPassword}
          classNames={{
            inputWrapper: "border-white/15 bg-black/40 data-[hover=true]:border-white/30",
            label: "text-zinc-400",
          }}
        />

        {error && (
          <div className="text-xs text-red-400 bg-red-950/50 border border-red-500/30 rounded-lg px-3 py-2">
            {error}
          </div>
        )}

        <Button
          type="submit"
          isLoading={submitting}
          className="w-full bg-[#CA1313] hover:bg-[#b01010] text-white font-semibold mt-1"
          size="lg"
          radius="md"
        >
          {mode === "login" ? "Sign In" : "Create Account"}
        </Button>
      </form>

      <div className="mt-4 text-sm text-zinc-400">
        {mode === "login" ? (
          <>
            New to Miruvo?{" "}
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError("");
              }}
              className="text-white font-semibold hover:text-red-400 transition-colors"
            >
              Create an account
            </button>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError("");
              }}
              className="text-white font-semibold hover:text-red-400 transition-colors"
            >
              Sign in
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function FirebaseAuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  useEffect(() => {
    initAnalytics();
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    const result = await signInWithPopup(auth, googleProvider);
    toast.success(`Welcome to Miruvo, ${result.user.displayName || result.user.email}!`);
    return result.user;
  };

  const signInWithEmail = async (email, password) => {
    const result = await signInWithEmailAndPassword(auth, email, password);
    toast.success(`Welcome back, ${result.user.displayName || result.user.email}!`);
    return result.user;
  };

  const signUpWithEmail = async (email, password, displayName) => {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    if (displayName) {
      try {
        await updateProfile(result.user, { displayName });
      } catch (err) {
        console.warn("Could not update display name:", err?.message || err);
      }
    }
    setUser(auth.currentUser || result.user);
    toast.success(`Account created! Welcome to Miruvo${displayName ? `, ${displayName}` : ""}.`);
    return result.user;
  };

  const logout = async () => {
    await signOut(auth);
    toast.success("Signed out of Miruvo.");
  };

  return (
    <FirebaseAuthContext.Provider
      value={{
        user,
        loading,
        isAuthModalOpen,
        openAuthModal: () => setIsAuthModalOpen(true),
        closeAuthModal: () => setIsAuthModalOpen(false),
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        logout,
      }}
    >
      {children}
      <Modal
        isOpen={isAuthModalOpen}
        onOpenChange={(open) => setIsAuthModalOpen(open)}
        placement="center"
        backdrop="blur"
        classNames={{
          base: "bg-[#0d0d10] border border-white/10 text-white",
          closeButton: "text-zinc-400 hover:bg-white/10 hover:text-white",
        }}
      >
        <ModalContent className="p-2 sm:p-4">
          {() => (
            <ModalBody className="py-5">
              <AuthForm onSuccess={() => setIsAuthModalOpen(false)} />
            </ModalBody>
          )}
        </ModalContent>
      </Modal>
    </FirebaseAuthContext.Provider>
  );
}

export function useFirebaseAuth() {
  return useContext(FirebaseAuthContext);
}
