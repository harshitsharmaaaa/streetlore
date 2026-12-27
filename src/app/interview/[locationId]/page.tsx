import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocation } from "@/lib/queries";
import { ensurePromptsForLocation } from "@/lib/prompts";
import InterviewClient from "@/components/InterviewClient";
import AiInterviewer from "@/components/AiInterviewer";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ locationId: string }> };

export default async function InterviewPage({ params }: Params) {
  const { locationId } = await params;
  const id = locationId;
  const location = getLocation(id);
  if (!location) notFound();
  const prompts = (await ensurePromptsForLocation(id).catch(() => [])).map((p) => p.prompt);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Link href={`/locations/${id}`} className="text-sm font-semibold text-[var(--color-indigo)] hover:underline">
        ← {location.name}
      </Link>
      <header className="mt-4">
        <h1 className="font-serif text-4xl font-semibold">Memory interview</h1>
        <p className="mt-2 max-w-xl text-[var(--color-ink-soft)]">
          Sit with an elder at <strong>{location.name}</strong> and ask these questions. Each answer
          is recorded, transcribed, and preserved — in their own words and language.
        </p>
      </header>
      <div className="mt-6">
        <InterviewClient locationId={location.id} locationName={location.name} prompts={prompts} />
      </div>
      <AiInterviewer locationId={location.id} locationName={location.name} />
    </div>
  );
}
