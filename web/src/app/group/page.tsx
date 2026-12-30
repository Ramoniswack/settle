import { Suspense } from "react";
import type { Metadata } from "next";
import { GroupView } from "./group-view";

export const metadata: Metadata = { title: "Group" };

export default function Page() {
  return (
    <Suspense fallback={<GroupSkeleton />}>
      <GroupView />
    </Suspense>
  );
}

function GroupSkeleton() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-4 pt-6" aria-hidden>
      <div className="h-8 w-48 animate-pulse rounded-md bg-muted" />
      <div className="h-24 animate-pulse rounded-2xl bg-muted" />
      <div className="h-10 animate-pulse rounded-lg bg-muted" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
      ))}
    </div>
  );
}
