export default function Loading() {
  return (
    <div role="status" className="mx-auto w-full max-w-5xl animate-pulse space-y-4 p-4 sm:p-8">
      <span className="sr-only">Loading</span>
      <div className="h-9 w-56 rounded-control bg-sunken" />
      <div className="h-40 rounded-panel bg-sunken" />
      <div className="h-64 rounded-panel bg-sunken" />
    </div>
  );
}
