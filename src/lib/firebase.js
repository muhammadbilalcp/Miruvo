import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getAnalytics, isSupported } from "firebase/analytics";

const firebaseConfig = {
  apiKey: "AIzaSyD65rUpPA1AV5HaOJOzgouqNKcOuGOPKYM",
  authDomain: "miruvo-a1752.firebaseapp.com",
  projectId: "miruvo-a1752",
  storageBucket: "miruvo-a1752.firebasestorage.app",
  messagingSenderId: "926989386463",
  appId: "1:926989386463:web:61ce4fc449deaf63399f6a",
  measurementId: "G-0EL9WB524V",
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export const initAnalytics = async () => {
  if (typeof window === "undefined") return null;
  try {
    const supported = await isSupported();
    if (supported) {
      return getAnalytics(app);
    }
  } catch (err) {
    console.warn("Firebase analytics unavailable:", err?.message || err);
  }
  return null;
};

export { app, auth, googleProvider };
