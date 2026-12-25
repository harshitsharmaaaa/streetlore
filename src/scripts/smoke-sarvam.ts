try {
  process.loadEnvFile?.(".env.local");
} catch {}
import { chatCompletion, embedTexts, textToSpeech, translateText } from "../lib/sarvam";
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";

async function main() {
  if (!process.env.SARVAM_API_KEY) throw new Error("SARVAM_API_KEY missing");
  console.log("chat…");
  const chat = await chatCompletion({
    model: "sarvam-105b",
    messages: [{ role: "user", content: "Reply with exactly: StreetLore smoke test OK" }],
    maxTokens: 50,
    reasoningEffort: "none",
  });
  console.log("chat:", chat.slice(0, 120));

  console.log("translate…");
  const tr = await translateText({
    input: "The market was full of cloth shops and children playing near the fountain.",
    sourceLanguageCode: "en-IN",
    targetLanguageCode: "hi-IN",
  });
  console.log("translate:", tr.translatedText.slice(0, 120), `(${tr.model})`);

  console.log("embed…");
  const emb = await embedTexts({ texts: ["old cloth market near fountain"], kind: "document" });
  console.log("embed dims:", emb[0]?.length);

  console.log("tts…");
  const wav = await textToSpeech({
    text: "StreetLore smoke test.",
    languageCode: "en-IN",
    model: "bulbul:v3",
    speaker: "shubh",
  });
  const dir = path.join(process.cwd(), "data", "audio");
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, "smoke-test.wav");
  writeFileSync(file, wav);
  console.log("tts bytes:", wav.length, "->", file);

  console.log("smoke OK");
}

main().catch((e) => {
  console.error("smoke failed:", e);
  process.exit(1);
});
