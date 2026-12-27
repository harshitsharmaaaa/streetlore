import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { canViewStory, getStoryBundle, relatedStoriesFor } from "@/lib/queries";
import AudioPlayer from "@/components/AudioPlayer";
import ReviewForm from "@/components/ReviewForm";
import ShareFamilyButton from "@/components/ShareFamilyButton";
import { TranscriptSegment } from "@/components/TranscriptSegment";
import { TranscriptExport } from "@/components/TranscriptExport";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }>; searchParams: Promise<{ key?: string; t?: string }> };

export async function generateMetadata({ params, searchParams }: Params): Promise<Metadata> {
  const { id } = await params;
  const { key } = await searchParams;
  const bundle = getStoryBundle(id);
  if (!bundle || !canViewStory(bundle.story, key)) {
    return { title: "Private memory — StreetLore" };
  }
  const { story } = bundle;
  const desc =
    story.summary ??
    `An oral history memory${story.isSynthetic ? " (synthetic demo)" : ""} preserved on StreetLore.`;
  return {
    title: `${story.title} — StreetLore`,
    description: desc.slice(0, 200),
    openGraph: {
      title: story.title,
      description: desc.slice(0, 200),
      type: "article",
    },
  };
}

function parseExtraction(json: string | null) {
  if (!json) return null;
  try {
    return JSON.parse(json) as {
      evidence_type?: string;
      confidence?: number;
      key_quotes?: { segment_index: number; quote: string; why: string }[];
      time_periods?: { label: string; start_year: number; end_year: number }[];
    };
  } catch {
    return null;
  }
}

export default async function StoryPage({ params, searchParams }: Params) {
  const { id } = await params;
  const { key, t } = await searchParams;
  const bundle = getStoryBundle(id);
  if (!bundle) notFound();
  const { story, contributor, recording, segments, extraction, entities, relations, locations: locs, translations } = bundle;
  if (!canViewStory(story, key)) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="chip mb-3">Private memory</p>
        <h1 className="font-serif text-3xl font-semibold">This story is private</h1>
        <p className="mt-3 text-[var(--color-ink-soft)]">
          Ask the contributor for the family share link, or publish the memory to the public map.
        </p>
        <Link href="/map" className="btn-ghost mt-6 inline-flex">Back to map</Link>
      </div>
    );
  }

  const extractionData = parseExtraction(extraction?.validatedJson ?? null);
  const audioSrc = recording ? `/api/audio/${recording.id}${key ? `?key=${encodeURIComponent(key)}` : ""}` : null;
  const langName = story.languageCode;
  const translationGroups = translations.reduce<Record<string, typeof translations>>((acc, t) => {
    (acc[t.targetLanguageCode] ??= []).push(t);
    return acc;
  }, {});
  const related = relatedStoriesFor(id);
  const entityGroups = entities.reduce<Record<string, typeof entities>>((acc, e) => {
    (acc[e.type] ??= []).push(e);
    return acc;
  }, {});

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link href={locs[0]?.location ? `/locations/${locs[0].location.id}` : "/map"} className="text-sm font-semibold text-[var(--color-indigo)] hover:underline">
        ← {locs[0]?.location?.name ?? "Memory Map"}
      </Link>

      <header className="mt-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="chip">{langName}</span>
          {story.recordedAt && <span className="chip">{story.recordedAt}</span>}
          <span className="chip">{story.visibility}</span>
          {story.isSynthetic && <span className="chip !border-amber-300 !bg-amber-50 !text-amber-800">Synthetic demo</span>}
          {extractionData?.evidence_type && <span className="chip">{extractionData.evidence_type.replace("_", " ")}</span>}
        </div>
        <h1 className="mt-3 font-serif text-4xl font-semibold leading-tight sm:text-5xl">{story.title}</h1>
        {story.summary && (
          <p className="dropcap mt-4 max-w-2xl font-serif text-lg italic leading-relaxed text-[var(--color-ink-soft)]">
            {story.summary}
          </p>
        )}
        <p className="mt-2 text-[var(--color-ink-soft)]">
          {contributor ? (
            <Link href={`/contributors/${contributor.id}`} className="font-semibold text-[var(--color-indigo)] hover:underline">
              {contributor.isAnonymous ? "Anonymous contributor" : contributor.displayName}
            </Link>
          ) : (
            "Unknown contributor"
          )}
          {" · "}status: {story.status}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {locs.map((l) => (
            <Link key={l.location.id} href={`/locations/${l.location.id}`} className="chip hover:border-[var(--color-indigo)]">
              📍 {l.location.name}
            </Link>
          ))}
        </div>
      </header>

      {story.status === "processing" && (
        <div className="card mt-6 p-5 text-sm">
          <p className="font-semibold">Processing with Sarvam…</p>
          <p className="mt-1 text-[var(--color-ink-soft)]">Transcription, extraction, translation and indexing are running. Refresh in a moment.</p>
        </div>
      )}

      {story.status === "pending_review" && (
        <div className="mt-6">
          <ReviewForm
            storyId={story.id}
            title={story.title}
            summary={story.summary ?? ""}
            visibility={story.visibility}
            status={story.status}
            shareToken={story.shareToken}
          />
        </div>
      )}

      {story.summary && (
        <section className="card mt-6 p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-soft)]">AI-generated summary — unverified</p>
          <p className="mt-2 leading-relaxed">{story.summary}</p>
        </section>
      )}

      {related.length > 0 && (
        <section className="card mt-6 p-5">
          <h2 className="font-serif text-xl font-semibold">Related memories</h2>
          <p className="mt-1 text-xs text-[var(--color-ink-soft)]">Other stories sharing the same people, places and events.</p>
          <div className="mt-3 space-y-2">
            {related.map(({ story: s, sharedCount }) => (
              <Link key={s.id} href={`/stories/${s.id}`} className="flex items-center justify-between rounded-xl border border-[var(--color-line)] bg-white px-4 py-3 text-sm hover:border-[var(--color-indigo)]">
                <span className="font-semibold">{s.title}</span>
                <span className="text-xs text-[var(--color-ink-soft)]">{sharedCount} shared {sharedCount === 1 ? "entity" : "entities"}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {audioSrc && recording && (
        <section className="mt-6">
          <AudioPlayer
            src={audioSrc}
            initialSeekSec={t ? Number(t) : undefined}
            title={`${story.title} — original recording`}
            segments={segments.map((s) => ({
              id: s.id,
              seq: s.seq,
              speakerId: s.speakerId,
              startMs: s.startMs,
              endMs: s.endMs,
              text: s.text,
            }))}
          />
        </section>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="font-serif text-xl font-semibold">Transcript & evidence</h2>
            <div className="mt-4 space-y-3">
              {segments.map((s) => (
                <TranscriptSegment
                  key={s.id}
                  storyId={story.id}
                  seq={s.seq}
                  startMs={s.startMs}
                  speakerId={s.speakerId}
                  text={s.text}
                  correctedText={s.correctedText}
                  editable={["draft", "private", "pending_review"].includes(story.status)}
                />
              ))}
              {!segments.length && <p className="text-sm text-[var(--color-ink-soft)]">No transcript yet.</p>}
            </div>
          </section>

          {Object.keys(translationGroups).length > 0 && (
            <section className="card p-5">
              <h2 className="font-serif text-xl font-semibold">Translations</h2>
              <p className="mt-1 text-xs text-[var(--color-ink-soft)]">AI translations via Sarvam — always compare with the original audio.</p>
              <div className="mt-4 space-y-4">
                {Object.entries(translationGroups).map(([lang, items]) => {
                  const titleT = items.find((i) => i.kind === "title" && i.status === "completed")?.translatedText;
                  const summaryT = items.find((i) => i.kind === "summary" && i.status === "completed")?.translatedText;
                  const transcriptT = items
                    .filter((i) => i.kind === "transcript" && i.status === "completed")
                    .sort((a, b) => a.seq - b.seq)
                    .map((i) => i.translatedText)
                    .join(" ");
                  return (
                    <details key={lang} className="rounded-xl border border-[var(--color-line)] bg-white p-3" open={lang === "en-IN"}>
                      <summary className="cursor-pointer text-sm font-semibold">{lang}</summary>
                      <div className="mt-3 space-y-2 text-sm">
                        {titleT && <p><span className="font-semibold">Title:</span> {titleT}</p>}
                        {summaryT && <p><span className="font-semibold">Summary:</span> {summaryT}</p>}
                        {transcriptT && <p className="leading-relaxed text-[var(--color-ink-soft)]">{transcriptT}</p>}
                      </div>
                    </details>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <ShareFamilyButton storyId={story.id} storyTitle={story.title} />
          {segments.length > 0 && (
            <section className="card p-5">
              <h2 className="font-serif text-xl font-semibold">Transcript export</h2>
              <p className="mt-1 text-xs text-[var(--color-ink-soft)]">Download the reviewed transcript — human corrections included, machine text preserved in JSON.</p>
              <div className="mt-3">
                <TranscriptExport
                  storyId={story.id}
                  storyTitle={story.title}
                  segments={segments.map((s) => ({
                    seq: s.seq,
                    startMs: s.startMs,
                    endMs: s.endMs,
                    speakerId: s.speakerId,
                    text: s.text,
                    correctedText: s.correctedText,
                  }))}
                />
              </div>
            </section>
          )}
          <section className="card p-5">
            <h2 className="font-serif text-xl font-semibold">Extracted knowledge</h2>
            <div className="mt-4 space-y-4 text-sm">
              {Object.entries(entityGroups).map(([type, ents]) => (
                <div key={type}>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-soft)]">{type}s</p>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {ents.slice(0, 12).map((e) => (
                      <span key={e.id} className="chip" title={e.metadata ?? undefined}>{e.name}</span>
                    ))}
                  </div>
                </div>
              ))}
              {!entities.length && <p className="text-[var(--color-ink-soft)]">No entities extracted yet.</p>}
              {relations.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-soft)]">Relationships</p>
                  <ul className="mt-1 space-y-1 text-xs text-[var(--color-ink-soft)]">
                    {relations.slice(0, 8).map((r) => (
                      <li key={r.id}>{r.relation}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>

          <section className="card p-5">
            <h2 className="font-serif text-xl font-semibold">Provenance</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-[var(--color-ink-soft)]">Model</dt><dd className="font-medium">{extraction?.model ?? "—"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-[var(--color-ink-soft)]">Extraction confidence</dt><dd className="font-medium">{extractionData?.confidence != null ? `${Math.round(extractionData.confidence * 100)}%` : "—"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-[var(--color-ink-soft)]">Evidence type</dt><dd className="font-medium">{extractionData?.evidence_type?.replace("_", " ") ?? "transcript only"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-[var(--color-ink-soft)]">Segments</dt><dd className="font-medium">{segments.length}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-[var(--color-ink-soft)]">Created</dt><dd className="font-medium">{story.createdAt?.slice(0, 10)}</dd></div>
            </dl>
            {extractionData?.key_quotes?.length ? (
              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-soft)]">Key quotes</p>
                <ul className="mt-2 space-y-2 text-xs">
                  {extractionData.key_quotes.slice(0, 5).map((q, i) => (
                    <li key={i} className="rounded-lg bg-[var(--color-paper-dark)] p-2">
                      <span className="font-semibold">#{q.segment_index}</span> {q.quote}
                      {q.why && <span className="block text-[var(--color-ink-soft)]">{q.why}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>
        </aside>
      </div>
    </div>
  );
}
