import Link from "next/link";
import { getDb } from "@/lib/db";
import { locations } from "@/lib/schema";
import ArchiveClient from "@/components/ArchiveClient";

export const dynamic = "force-dynamic";

export default async function ArchivePage({ searchParams }: { searchParams: Promise<{ locationId?: string }> }) {
  const { locationId } = await searchParams;
  const locs = getDb().select().from(locations).all();
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <Link href="/map" className="text-sm font-semibold text-[var(--color-indigo)] hover:underline">← Memory Map</Link>
      <header className="mt-4">
        <h1 className="font-serif text-4xl font-semibold">Forgotten Archive</h1>
        <p className="mt-2 max-w-2xl text-[var(--color-ink-soft)]">
          Upload letters, clippings, diaries and old documents. Sarvam Vision parses them into searchable
          text, and we connect them to the places and memories they describe. Parsed output is AI-extracted —
          always review before treating it as verified history.
        </p>
      </header>
      <ArchiveClient locations={locs.map((l) => ({ id: l.id, name: l.name }))} initialLocationId={locationId} />
    </div>
  );
}
