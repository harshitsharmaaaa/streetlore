export default function Loading() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="skeleton h-4 w-32" />
      <div className="skeleton mt-6 h-12 w-3/4" />
      <div className="skeleton mt-4 h-5 w-1/2" />
      <div className="mt-8 grid gap-4">
        <div className="skeleton h-40 w-full" />
        <div className="skeleton h-40 w-full" />
        <div className="skeleton h-40 w-full" />
      </div>
    </div>
  );
}
