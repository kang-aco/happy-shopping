/** 로딩 중 자리 표시 (3-6) */
export function CardSkeleton() {
  return (
    <div className="card p-4 animate-pulse">
      <div className="h-5 w-2/5 bg-line rounded-lg" />
      <div className="mt-3 h-3 w-1/4 bg-line rounded-lg" />
      <div className="mt-4 h-2 w-full bg-line rounded-full" />
    </div>
  );
}

export function RowSkeleton() {
  return (
    <div className="flex items-center gap-3 px-4 py-3 animate-pulse">
      <div className="size-6 rounded-lg bg-line" />
      <div className="h-4 w-1/3 bg-line rounded-lg" />
      <div className="ml-auto h-4 w-14 bg-line rounded-lg" />
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="mx-auto max-w-md px-4 pt-20 space-y-3">
      <CardSkeleton />
      <CardSkeleton />
    </div>
  );
}
