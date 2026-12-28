export default function SkeletonCard() {
  return (
    <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden bg-white dark:bg-zinc-900">
      <div className="h-52 w-full skeleton-shimmer" />
      <div className="p-5 space-y-3">
        <div className="h-4 w-24 rounded skeleton-shimmer" />
        <div className="h-5 w-3/4 rounded skeleton-shimmer" />
        <div className="h-3.5 w-full rounded skeleton-shimmer" />
        <div className="flex justify-between items-center pt-2">
          <div className="h-6 w-16 rounded skeleton-shimmer" />
          <div className="h-9 w-24 rounded-xl skeleton-shimmer" />
        </div>
      </div>
    </div>
  );
}
