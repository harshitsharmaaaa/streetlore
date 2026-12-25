import Link from "next/link";
import { notFound } from "next/navigation";
import { getShareCollection } from "@/lib/queries";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ token: string }> };

export default async function SharePage({ params }: Params) {
  const { token } = await params;
  const data = getShareCollection(token);
  if (!data) notFound();
  const { collection, items } = data;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <p className="chip">Family collection</p>
      <h1 className="mt-3 font-serif text-4xl font-semibold">{collection.name}</h1>
      <p className="mt-2 text-[var(--color-ink-soft)]">
        {items.length} {items.length === 1 ? "memory" : "memories"} shared with family via StreetLore.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {items.map(({ story, contributor, location }) => (
          <Link
            key={story.id}
            href={`/stories/${story.id}${story.shareToken ? `?key=${story.shareToken}` : ""}`}
            className="card block p-5 hover:border-[var(--color-indigo)]"
          >
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-serif text-lg font-semibold">{story.title}</h3>
              {story.isSynthetic && <span className="chip !border-amber-300 !bg-amber-50 !text-amber-800">demo</span>}
            </div>
            {story.summary && <p className="mt-2 line-clamp-2 text-sm text-[var(--color-ink-soft)]">{story.summary}</p>}
            <p className="mt-3 text-xs text-[var(--color-ink-soft)]">
              {contributor?.isAnonymous ? "Anonymous" : contributor?.displayName}
              {location ? ` · ${location.name}` : ""}
              {story.recordedAt ? ` · ${story.recordedAt}` : ""}
            </p>
          </Link>
        ))}
      </div>

      <p className="mt-10 text-center text-sm text-[var(--color-ink-soft)]">
        Preserved with <Link href="/" className="font-semibold text-[var(--color-indigo)] hover:underline">StreetLore</Link> — every street has a story.
      </p>
    </div>
  );
}
