import Link from "next/link";
import { listLocationsWithCounts, listPublishedStories } from "@/lib/queries";

export const dynamic = "force-dynamic";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

export default function HomePage() {
  const locations = safe(() => listLocationsWithCounts(), []);
  const stories = safe(() => listPublishedStories(500), []);
  const storyCount = stories.length;
  const locationCount = locations.filter((l) => l.storyCount > 0).length;
  const languages = new Set(stories.map((s) => s.story.languageCode)).size;

  return (
    <div>
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[var(--color-gold)]/20 blur-3xl" />
        <div className="pointer-events-none absolute -left-24 top-40 h-80 w-80 rounded-full bg-[var(--color-indigo)]/10 blur-3xl" />
        <div className="mx-auto grid max-w-7xl gap-12 px-4 pb-20 pt-16 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:pt-24">
          <div>
            <p className="chip mb-5 !bg-white">A multilingual memory layer for cities</p>
            <h1 className="font-serif text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
              Every street has a story.
              <span className="block text-[var(--color-accent)]">Now every story has a place.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-[var(--color-ink-soft)]">
              StreetLore turns conversations and recordings into searchable, evidence-backed
              memories tied to real locations — so a visitor can stand on a street and ask what it
              was like decades ago, then hear the person who remembers.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/map" className="btn-primary">Explore the Memory Map</Link>
              <Link href="/capture" className="btn-ghost">Record a memory</Link>
            </div>
            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4">
              <div className="card p-4">
                <dt className="text-xs uppercase tracking-wide text-[var(--color-ink-soft)]">Places</dt>
                <dd className="font-serif text-3xl font-semibold">{locationCount}</dd>
              </div>
              <div className="card p-4">
                <dt className="text-xs uppercase tracking-wide text-[var(--color-ink-soft)]">Memories</dt>
                <dd className="font-serif text-3xl font-semibold">{storyCount}</dd>
              </div>
              <div className="card p-4">
                <dt className="text-xs uppercase tracking-wide text-[var(--color-ink-soft)]">Languages</dt>
                <dd className="font-serif text-3xl font-semibold">{languages}</dd>
              </div>
            </dl>
          </div>
          <div className="relative">
            <div className="card relative overflow-hidden p-6">
              <div className="flex items-center justify-between">
                <p className="font-serif text-xl font-semibold">Ask This Place</p>
                <span className="chip">Evidence-backed</span>
              </div>
              <div className="mt-5 space-y-3">
                <div className="rounded-2xl bg-[var(--color-paper-dark)] p-4 text-sm">
                  <p className="text-[var(--color-ink-soft)]">What was this street like 40 years ago?</p>
                </div>
                <div className="rounded-2xl border border-[var(--color-line)] bg-white p-4 text-sm leading-relaxed">
                  <p>
                    “The cloth market had a covered arcade, and the fountain in the middle was where
                    children played after school.”{" "}
                    <span className="text-[var(--color-ink-soft)]">— recorded 1987, Connaught Place</span>
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="chip">Transcript 01:24</span>
                    <span className="chip">Original audio</span>
                    <span className="chip">2 corroborating memories</span>
                  </div>
                </div>
              </div>
              <div className="mt-5 flex items-center gap-3 rounded-2xl bg-[var(--color-indigo-deep)] p-4 text-white">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-white/10">▶</span>
                <div>
                  <p className="text-sm font-semibold">Play the original recording</p>
                  <p className="text-xs text-white/70">Keep the storyteller’s voice, not a paraphrase.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-[var(--color-line)] bg-white/60">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <h2 className="font-serif text-3xl font-semibold">From conversation to city memory</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {[
              {
                step: "01",
                title: "Capture",
                body: "Record or upload an oral history with consent, language, date, and place — designed to be simple for elders and first-time contributors.",
              },
              {
                step: "02",
                title: "Understand",
                body: "Sarvam transcribes the audio, extracts people, places, events and time periods, translates the story, and links every claim to transcript evidence.",
              },
              {
                step: "03",
                title: "Explore",
                body: "Memories become pins on a living map. Ask a place a question, filter by decade or language, and hear the original voices behind the answer.",
              },
            ].map((s) => (
              <div key={s.step} className="card p-6">
                <p className="font-serif text-sm font-semibold text-[var(--color-accent)]">{s.step}</p>
                <h3 className="mt-2 font-serif text-xl font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-soft)]">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className="font-serif text-3xl font-semibold">Built for family memory, not tourism</h2>
            <p className="mt-4 text-[var(--color-ink-soft)] leading-relaxed">
              StreetLore is for the conversations that happen at kitchen tables: a grandmother
              describing the market she grew up in, a parent remembering a demolished cinema, a
              family archive of places that no longer exist. The goal is to keep generations
              connected through the places they share.
            </p>
            <ul className="mt-6 space-y-3 text-sm">
              <li className="flex gap-3"><span className="mt-1 h-2 w-2 rounded-full bg-[var(--color-accent)]" />Consent-first recording with private-by-default stories.</li>
              <li className="flex gap-3"><span className="mt-1 h-2 w-2 rounded-full bg-[var(--color-accent)]" />Every answer cites the original transcript segment and audio timestamp.</li>
              <li className="flex gap-3"><span className="mt-1 h-2 w-2 rounded-full bg-[var(--color-accent)]" />Conflicting memories stay visible instead of being silently resolved.</li>
            </ul>
          </div>
          <div className="card p-6">
            <h3 className="font-serif text-xl font-semibold">What you can do</h3>
            <div className="mt-5 grid gap-3">
              <Link href="/map" className="group flex items-center justify-between rounded-2xl border border-[var(--color-line)] p-4 hover:border-[var(--color-indigo)]">
                <div>
                  <p className="font-semibold">Memory Map</p>
                  <p className="text-sm text-[var(--color-ink-soft)]">Explore places through the memories attached to them.</p>
                </div>
                <span className="text-[var(--color-indigo)]">→</span>
              </Link>
              <Link href="/ask" className="group flex items-center justify-between rounded-2xl border border-[var(--color-line)] p-4 hover:border-[var(--color-indigo)]">
                <div>
                  <p className="font-semibold">Ask This Place</p>
                  <p className="text-sm text-[var(--color-ink-soft)]">Ask what a street was like decades ago and hear the evidence.</p>
                </div>
                <span className="text-[var(--color-indigo)]">→</span>
              </Link>
              <Link href="/capture" className="group flex items-center justify-between rounded-2xl border border-[var(--color-line)] p-4 hover:border-[var(--color-accent)]">
                <div>
                  <p className="font-semibold">Story Capture Studio</p>
                  <p className="text-sm text-[var(--color-ink-soft)]">Record in your language, attach a place, and share with family.</p>
                </div>
                <span className="text-[var(--color-accent)]">→</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
