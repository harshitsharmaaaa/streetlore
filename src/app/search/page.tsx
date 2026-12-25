import SearchClient from "@/components/SearchClient";

export const metadata = { title: "Search memories — StreetLore" };

export default function SearchPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <p className="chip mb-2">Discovery</p>
      <h1 className="font-serif text-4xl font-semibold">Search the city’s memory</h1>
      <p className="mt-3 text-[var(--color-ink-soft)]">
        Search across languages, places, people and events. Results combine semantic similarity with
        keyword matching over published stories.
      </p>
      <div className="mt-8">
        <SearchClient />
      </div>
    </div>
  );
}
