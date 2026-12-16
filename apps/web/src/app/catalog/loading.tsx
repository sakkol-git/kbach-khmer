export default function Loading() {
  return (
    <div className="container-page py-10" role="status">
      <p className="mb-6 text-lg">Loading assets…</p>
      <div className="asset-grid" aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-60 animate-pulse rounded-lg bg-fill" />
        ))}
      </div>
    </div>
  );
}
