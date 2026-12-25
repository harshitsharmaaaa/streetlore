import Link from "next/link";
import { notFound } from "next/navigation";
import { getContributor, listStoriesForContributor } from "@/lib/queries";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export default async function ContributorPage({ params }: Params) {
  const { id } = await params;
  const contributor = getContributor(id);
  if (!contributor) notFound();
  const rows = listStoriesForContributor(id).filter(
    (r) => r.story.visibility === "public" || r.story.visibility === "family",
  );

  const byLocation = rows.reduce<Record<string, typeof rows>>((acc, r) => {
    const key = r.location?.name ?? "Unplaced";
    (acc[key] ??= []).push(r);
    return acc;
  }, {});

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <Link href="/map" className="text-sm font-semibold text-[var(--color-indigo)] hover:underline">← Memory Map</Link>
      <header className="mt-4">
        <p className="chip">Storyteller</p>
        <h1 className="mt-3 font-serif text-4xl font-semibold">
          {contributor.isAnonymous ? "Anonymous contributor" : contributor.displayName}
        </h1>
        <p className="mt-2 text-[var(--color-ink-soft)]">
          {rows.length} {rows.length === 1 ? "memory" : "memories"} preserved — their voice, their words, their places.
        </p>
      </header>

      {rows.length === 0 ? (
        <div className="card mt-8 p-8 text-center text-[var(--color-ink-soft)]">
          No shareable memories yet. Stories are private until the contributor chooses to share them.
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          {Object.entries(byLocation).map(([place, items]) => (
            <section key={place}>
              <h2 className="font-serif text-2xl font-semibold">{place}</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {items.map(({ story, location }) => (
                  <Link key={story.id + location?.id} href={`/stories/${story.id}${story.shareToken ? `?key=${story.shareToken}` : ""}`} className="card block p-5 hover:border-[var(--color-indigo)]">
                    <h3 className="font-serif text-lg font-semibold">{story.title}</h3>
                    {story.summary && <p className="mt-2 line-clamp-2 text-sm text-[var(--color-ink-soft)]">{story.summary}</p>}
                    <p className="mt-3 text-xs text-[var(--color-ink-soft)]">
                      {story.languageCode}{story.recordedAt ? ` · ${story.recordedAt}` : ""}
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
