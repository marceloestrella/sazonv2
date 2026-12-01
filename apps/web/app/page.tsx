"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useCurrentUser } from "@/hooks/use-auth";
import { useSetupStatus } from "@/hooks/use-setup-status";

export default function HomePage() {
  const router = useRouter();
  const { data: setup, isLoading: setupLoading } = useSetupStatus();
  const { data: session, isLoading: userLoading } = useCurrentUser();

  useEffect(() => {
    if (setupLoading) return;
    if (!setup?.isSetup) {
      router.replace("/signup");
      return;
    }
    if (!userLoading) router.replace(session?.user ? "/dashboard" : "/login");
  }, [router, setup, setupLoading, session, userLoading]);

  return null;
}
