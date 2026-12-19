import { cn } from "@/lib/cn";

function Bone({ className }: { className?: string }) {
  return <span className={cn("block animate-pulse rounded-md bg-zinc-200/80 motion-reduce:animate-none", className)} />;
}

/** Placeholder with the same shape as <PropertyCard>, shown while listings load. */
export function PropertyCardSkeleton() {
  return (
    <div aria-hidden className="flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white">
      <Bone className="aspect-[16/9] w-full rounded-none" />

      <div className="flex flex-col gap-2 p-4">
        <Bone className="h-5 w-4/5" />
        <Bone className="h-5 w-1/2" />
        <Bone className="mt-3 h-4 w-2/5" />
        <Bone className="h-4 w-3/5" />
        <Bone className="mt-2 h-7 w-1/3" />
      </div>
    </div>
  );
}

/** A grid of card skeletons matching the listings grid. */
export function PropertyGridSkeleton({
  count = 6,
  className = "grid gap-6 sm:grid-cols-2 lg:grid-cols-3",
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div role="status" aria-busy className={className}>
      {Array.from({ length: count }, (_, i) => (
        <PropertyCardSkeleton key={i} />
      ))}
    </div>
  );
}
