export default function Loading() {
  return (
    <div className="gallery" role="status">
      <p className="container-page py-10 text-lg">Loading assets…</p>
      <div className="grid gap-20" aria-hidden="true">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="h-24 animate-pulse bg-fill" />
        ))}
      </div>
    </div>
  );
}
