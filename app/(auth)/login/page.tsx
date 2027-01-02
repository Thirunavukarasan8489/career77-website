import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";
import { authCard, AuthTitle } from "@/components/auth/auth-title";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Sign up or log in" };

export default function LoginPage() {
  return (
    <>
      <AuthTitle mark="ready.">Let’s get you</AuthTitle>
      <div className={authCard}>
        <Suspense fallback={<Skeleton className="h-[540px]" />}>
          <AuthForm />
        </Suspense>
      </div>
    </>
  );
}
