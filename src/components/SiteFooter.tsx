export default function SiteFooter() {
  return (
    <footer className="border-t border-[var(--color-line)] bg-[var(--color-paper-dark)]/60">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 text-sm text-[var(--color-ink-soft)] sm:grid-cols-3 sm:px-6">
        <div>
          <p className="font-serif text-lg font-semibold text-[var(--color-ink)]">StreetLore</p>
          <p className="mt-2 max-w-xs">
            A living memory layer for cities. Every street has a story; now every story has a place.
          </p>
        </div>
        <div>
          <p className="font-semibold text-[var(--color-ink)]">Built with Sarvam AI</p>
          <p className="mt-2">Saaras v4 transcription · Sarvam 105B story intelligence · Mayura translation · Bulbul narration · EmbeddingGemma retrieval.</p>
        </div>
        <div>
          <p className="font-semibold text-[var(--color-ink)]">Provenance & privacy</p>
          <p className="mt-2">
            Stories are private by default, consent is recorded before upload, and answers cite the
            original recordings they came from.
          </p>
        </div>
      </div>
    </footer>
  );
}
