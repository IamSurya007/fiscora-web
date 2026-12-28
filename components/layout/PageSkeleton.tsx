import { Skeleton } from '@/components/ui/States';

/** Stands in for a page while its code or the session is loading. */
export default function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading">
      <div className="mb-3 flex min-h-11 items-center md:mb-4">
        <Skeleton className="h-6 w-40" />
      </div>
      <div className="space-y-3 md:space-y-4">
        <div className="card h-38 p-4">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="mt-5 h-8 w-48" />
        </div>
        <div className="card space-y-5 p-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="size-9 rounded-[10px]!" />
              <Skeleton className="h-3.5 w-2/5" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
