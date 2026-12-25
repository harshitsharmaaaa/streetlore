import Link from "next/link";

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-line)] bg-[var(--color-paper)]/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--color-indigo)] text-white font-serif text-lg">
            S
          </span>
          <span className="font-serif text-xl font-semibold tracking-tight">StreetLore</span>
        </Link>
        <nav className="hidden items-center gap-6 text-sm font-medium text-[var(--color-ink-soft)] md:flex">
          <Link href="/map" className="hover:text-[var(--color-ink)]">Memory Map</Link>
          <Link href="/ask" className="hover:text-[var(--color-ink)]">Ask This Place</Link>
          <Link href="/capture" className="hover:text-[var(--color-ink)]">Record a story</Link>
          <Link href="/interview/loc-inner-circle" className="hover:text-[var(--color-ink)]">Interview</Link>
          <Link href="/search" className="hover:text-[var(--color-ink)]">Search</Link>
        </nav>
        <div className="flex items-center gap-3">
          <Link href="/capture" className="btn-accent hidden sm:inline-flex !px-4 !py-2 text-sm">
            Share a memory
          </Link>
          <details className="md:hidden">
            <summary className="cursor-pointer rounded-lg border border-[var(--color-line)] px-3 py-2 text-sm">Menu</summary>
            <div className="absolute right-4 top-16 w-52 rounded-2xl border border-[var(--color-line)] bg-white p-3 shadow-xl">
              <Link href="/map" className="block rounded-lg px-3 py-2 hover:bg-[var(--color-paper-dark)]">Memory Map</Link>
              <Link href="/ask" className="block rounded-lg px-3 py-2 hover:bg-[var(--color-paper-dark)]">Ask This Place</Link>
              <Link href="/capture" className="block rounded-lg px-3 py-2 hover:bg-[var(--color-paper-dark)]">Record a story</Link>
              <Link href="/interview/loc-inner-circle" className="block rounded-lg px-3 py-2 hover:bg-[var(--color-paper-dark)]">Interview</Link>
              <Link href="/search" className="block rounded-lg px-3 py-2 hover:bg-[var(--color-paper-dark)]">Search</Link>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
