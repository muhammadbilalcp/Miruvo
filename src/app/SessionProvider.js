"use client";
import React from "react";
import { SessionProvider } from "next-auth/react";
import { AppProgressBar as ProgressBar } from "next-nprogress-bar";
import "react-loading-skeleton/dist/skeleton.css";
import { SkeletonTheme } from "react-loading-skeleton";
import { toast } from 'sonner';
import { FirebaseAuthProvider } from "@/components/auth/FirebaseAuthProvider";


export function AuthProvider({ children, session }) {

    React.useEffect(() => {
        // Only run this effect in the browser
        if (typeof window !== 'undefined') {
            // Check if the toast has already been shown
            const hasToastShown = sessionStorage.getItem('toastShown');

            if (!hasToastShown && session?.user) {
                // Display the toast
                toast.success(`Welcome Back, ${session.user.name}! You are currently logged in. Enjoy your time with us.`);
                // Set the flag in sessionStorage
                sessionStorage.setItem('toastShown', 'true');
            }
        }
    }, [session]);

    return (
        <SessionProvider session={session}>
            <FirebaseAuthProvider>
                <SkeletonTheme baseColor="#18181b" highlightColor="#1e1e24" borderRadius={"0.5rem"}>
                    {children}
                </SkeletonTheme>
            </FirebaseAuthProvider>
            <ProgressBar
                height="3px"
                color="#CA1313"
                options={{ showSpinner: true }}
            // shallowRouting // by enabling this progressbar does not show on query params change
            />
        </SessionProvider>
    );
}
