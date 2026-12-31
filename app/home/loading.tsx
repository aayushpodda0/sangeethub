export default function LoadingHome() {
  return (
    <main role="status" className="home-feed">
      <span className="sr-only">Loading your music</span>
      <div className="skeleton-shimmer h-11 w-1/2 rounded-xl" />
      <div className="skeleton-shimmer h-72 rounded-3xl" />
      <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
        {[1, 2, 3, 4].map((index) => (
          <div key={index} className="skeleton-shimmer aspect-square rounded-xl" />
        ))}
      </div>
    </main>
  );
}
