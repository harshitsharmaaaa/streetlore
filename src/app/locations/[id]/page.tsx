import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocation, listStoriesForLocation } from "@/lib/queries";
import AskBox from "@/components/AskBox";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

function yearOf(story: { recordedAt: string | null; createdAt: string }) {
  const src = story.recordedAt ?? story.createdAt ?? "";
  const m = src.match(/(19|20)\d{2}/);
  return m ? Number(m[0]) : null;
}

export default async function LocationPage({ params }: Params) {
  const { id } = await params;
  const location = getLocation(id);
  if (!location) notFound();
  const stories = listStoriesForLocation(id);

  const byYear = stories.reduce<Record<number, typeof stories>>((acc, s) => {
    const y = yearOf(s.story);
    const key = y ?? 0;
    (acc[key] ??= []).push(s);
    return acc;
  }, {});
  const years = Object.keys(byYear).map(Number).sort((a, b) => b - a);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link href="/map" className="text-sm font-semibold text-[var(--color-indigo)] hover:underline">← Memory Map</Link>
      <header className="mt-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="chip">{location.placeType}</span>
          <span className="chip">{stories.length} memor{stories.length === 1 ? "y" : "ies"}</span>
          {location.address && <span className="chip">{location.address}</span>}
          <Link href={`/interview/${location.id}`} className="chip !border-[var(--color-accent)] !text-[var(--color-accent)] hover:underline">
            🎙 Interview someone here
          </Link>
          <Link href={`/archive?locationId=${location.id}`} className="chip hover:border-[var(--color-indigo)] hover:text-[var(--color-indigo)]">
            📄 Archive a document
          </Link>
        </div>
        <h1 className="mt-3 font-serif text-4xl font-semibold">{location.name}</h1>
        {location.description && <p className="mt-2 max-w-2xl text-[var(--color-ink-soft)]">{location.description}</p>}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/locations/${location.id}.jpg`}
          alt={location.name}
          className="mt-5 h-56 w-full rounded-2xl object-cover sm:h-72"
        />
      </header>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-8">
          <section>
            <h2 className="font-serif text-2xl font-semibold">Memories of this place</h2>
            {stories.length ? (
              <div className="mt-4 space-y-4">
                {stories.map(({ story, contributor }) => (
                  <Link key={story.id} href={`/stories/${story.id}`} className="card block p-5 hover:border-[var(--color-indigo)]">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-serif text-xl font-semibold">{story.title}</h3>
                      <span className="chip">{story.languageCode}</span>
                      {story.isSynthetic && <span className="chip !border-amber-300 !bg-amber-50 !text-amber-800">demo</span>}
                    </div>
                    {story.summary && <p className="mt-2 line-clamp-2 text-sm text-[var(--color-ink-soft)]">{story.summary}</p>}
                    <p className="mt-3 text-xs text-[var(--color-ink-soft)]">
                      {contributor?.isAnonymous ? "Anonymous contributor" : contributor?.displayName ?? "Unknown"}
                      {story.recordedAt ? ` · ${story.recordedAt}` : ""}
                    </p>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="card mt-4 p-6 text-sm text-[var(--color-ink-soft)]">
                No published memories yet. Be the first to record one for this place.
              </div>
            )}
          </section>

          <section>
            <h2 className="font-serif text-2xl font-semibold">Through time</h2>
            {years.length > 1 && (() => {
              const min = Math.min(...years.filter((y) => y > 0));
              const max = Math.max(...years.filter((y) => y > 0));
              const span = Math.max(max - min, 10);
              return (
                <div className="decade-bar mt-4" title="Memory density by year">
                  {years.filter((y) => y > 0).map((y) => (
                    <span
                      key={y}
                      style={{ width: `${Math.max((byYear[y].length / Math.max(...years.map((k) => byYear[k].length))) * 100, 8)}%`, opacity: 0.35 + 0.65 * ((y - min) / span) }}
                    />
                  ))}
                </div>
              );
            })()}
            <div className="mt-4 space-y-4 border-l-2 border-[var(--color-line)] pl-5">
              {years.length ? years.map((y) => (
                <div key={y}>
                  <p className="font-serif text-lg font-semibold">{y === 0 ? "Undated" : `${y}s`}</p>
                  <ul className="mt-1 space-y-1 text-sm text-[var(--color-ink-soft)]">
                    {byYear[y].map(({ story }) => <li key={story.id}>• {story.title}</li>)}
                  </ul>
                </div>
              )) : <p className="text-sm text-[var(--color-ink-soft)]">No dated memories yet.</p>}
            </div>
          </section>
        </div>

        <aside className="space-y-6">
          <AskBox fixedLocation={{ id: location.id, name: location.name }} />
          <div className="card p-5 text-sm">
            <p className="font-semibold">Coordinates</p>
            <p className="mt-1 font-mono text-xs text-[var(--color-ink-soft)]">{location.lat.toFixed(5)}, {location.lng.toFixed(5)}</p>
            <a href={`/capture`} className="btn-ghost mt-4 inline-flex w-full justify-center text-sm">+ Add a memory here</a>
          </div>
        </aside>
      </div>
    </div>
  );
}
