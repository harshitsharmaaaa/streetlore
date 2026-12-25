import AskBox from "@/components/AskBox";
import { listLocationsWithCounts } from "@/lib/queries";

export const dynamic = "force-dynamic";

export const metadata = { title: "Ask This Place — StreetLore" };

export default function AskPage() {
  let locations: { id: string; name: string; placeType: string; storyCount: number }[] = [];
  try {
    locations = listLocationsWithCounts()
      .filter((l) => l.storyCount > 0)
      .map((l) => ({ id: l.id, name: l.name, placeType: l.placeType, storyCount: l.storyCount }));
  } catch {
    locations = [];
  }
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <p className="chip mb-2">Ask This Place</p>
      <h1 className="font-serif text-4xl font-semibold">What was this place like?</h1>
      <p className="mt-3 max-w-2xl text-[var(--color-ink-soft)]">
        Ask a natural-language question about a real location. StreetLore retrieves published oral
        memories, cites the transcript segments and audio timestamps behind the answer, and says so
        when the evidence is thin.
      </p>
      <div className="mt-8">
        {locations.length ? (
          <AskBox locations={locations} />
        ) : (
          <div className="card p-8 text-center">
            <p className="font-serif text-2xl font-semibold">No places with memories yet</p>
            <p className="mt-2 text-[var(--color-ink-soft)]">Publish a story first, then ask it questions.</p>
          </div>
        )}
      </div>
    </div>
  );
}
