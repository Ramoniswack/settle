import { Suspense } from "react";
import { GitHubLink, Logo } from "@/components/logo";
import { Home } from "./home";

export default function Page() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6">
      <header className="flex h-16 items-center justify-between pt-[env(safe-area-inset-top)]">
        <Logo />
        <GitHubLink />
      </header>
      <Suspense fallback={<HomeSkeleton />}>
        <Home />
      </Suspense>
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div className="mt-6 space-y-3" aria-hidden>
      <div className="h-7 w-40 animate-pulse rounded-md bg-muted" />
      {[0, 1].map((i) => (
        <div key={i} className="h-24 animate-pulse rounded-2xl bg-muted" />
      ))}
    </div>
  );
}
