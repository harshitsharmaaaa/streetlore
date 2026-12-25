import { getMapMemories } from "@/lib/queries";
import MapExplorer from "@/components/MapExplorer";

export const dynamic = "force-dynamic";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

export default function MapPage() {
  const memories = safe(() => getMapMemories(), []);
  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="chip mb-2">Memory Map</p>
          <h1 className="font-serif text-4xl font-semibold">The city remembers</h1>
          <p className="mt-2 max-w-2xl text-[var(--color-ink-soft)]">
            Every pin is a place with real oral-history memories. Filter by language, place type, or
            decade — then open a location to hear what stood there before.
          </p>
        </div>
        <a href="/capture" className="btn-accent">+ Add a memory</a>
      </div>
      {memories.length ? (
        <MapExplorer memories={memories} />
      ) : (
        <div className="card p-10 text-center">
          <p className="font-serif text-2xl font-semibold">No public memories yet</p>
          <p className="mt-2 text-[var(--color-ink-soft)]">
            Record or upload the first story and it will appear here after review.
          </p>
          <a href="/capture" className="btn-primary mt-5 inline-flex">Record a memory</a>
        </div>
      )}
    </div>
  );
}
