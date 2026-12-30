import { Suspense } from "react";
import type { Metadata } from "next";
import { GitHubLink, Logo } from "@/components/logo";
import { SharedGroup } from "./shared-group";

export const metadata: Metadata = {
  title: "Shared group",
  description: "Someone shared their expenses with you. See who pays whom, and save the group to your phone.",
};

export default function Page() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 sm:px-6">
      <header className="flex h-16 items-center justify-between pt-[env(safe-area-inset-top)]">
        <Logo />
        <GitHubLink />
      </header>
      <Suspense fallback={<div className="mt-6 h-40 animate-pulse rounded-2xl bg-muted" aria-hidden />}>
        <SharedGroup />
      </Suspense>
    </div>
  );
}
