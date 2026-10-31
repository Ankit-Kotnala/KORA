"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useAuth } from "@/components/auth-context";

export default function LoginRoute() {
  const router = useRouter();
  const { openAuthDialog } = useAuth();

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const next = query.get("next");
    let destination = "/";

    if (next?.startsWith("/") && !next.startsWith("//")) {
      try {
        const candidate = new URL(next, window.location.origin);
        if (candidate.origin === window.location.origin) {
          destination = `${candidate.pathname}${candidate.search}${candidate.hash}`;
        }
      } catch { /* Fall back to the storefront for an invalid return path. */ }
    }

    openAuthDialog();
    router.replace(destination);
  }, [openAuthDialog, router]);

  return null;
}
