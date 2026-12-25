import CaptureForm from "@/components/CaptureForm";

export const metadata = { title: "Record a memory — StreetLore" };

export default function CapturePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <p className="chip mb-2">Story Capture Studio</p>
        <h1 className="font-serif text-4xl font-semibold">Preserve a memory</h1>
        <p className="mt-2 max-w-2xl text-[var(--color-ink-soft)]">
          Designed for elders and first-time contributors: speak naturally, attach a place, confirm
          consent, and StreetLore handles transcription, translation and structuring.
        </p>
      </div>
      <CaptureForm />
    </div>
  );
}
