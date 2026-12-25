try {
  process.loadEnvFile?.(".env.local");
} catch {}
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { getDb } from "../lib/db";
import {
  contributors,
  consents,
  locations,
  recordings,
  stories,
  storyLocations,
  transcriptSegments,
} from "../lib/schema";
import { extractStory, indexStory, translateStory } from "../lib/pipeline";
import { textToSpeech } from "../lib/sarvam";

const db = getDb();

const LOCATIONS = [
  { id: "loc-inner-circle", name: "Connaught Place (Inner Circle)", placeType: "district", lat: 28.6315, lng: 77.2167, description: "Central Delhi's commercial heart since the 1930s." },
  { id: "loc-palika", name: "Palika Bazaar", placeType: "market", lat: 28.6298, lng: 77.216, description: "The underground market beneath Connaught Place." },
  { id: "loc-janpath", name: "Janpath & Central Park", placeType: "street", lat: 28.6355, lng: 77.2195, description: "The eastern edge of CP, known for its book market." },
  { id: "loc-barakhamba", name: "Barakhamba Road", placeType: "street", lat: 28.628, lng: 77.223, description: "Office and media corridor east of CP." },
  { id: "loc-regal", name: "Regal Cinema", placeType: "landmark", lat: 28.6305, lng: 77.2178, description: "One of Delhi's oldest surviving cinemas." },
  { id: "loc-national-museum", name: "National Museum", placeType: "landmark", lat: 28.6118, lng: 77.221, description: "India's largest museum, near Central Secretariat." },
  { id: "loc-baba-kharak", name: "Baba Kharak Singh Marg", placeType: "street", lat: 28.6325, lng: 77.219, description: "Tree-lined road between CP and Janpath." },
  { id: "loc-jantar", name: "Jantar Mantar", placeType: "landmark", lat: 28.6271, lng: 77.2167, description: "18th-century observatory near CP." },
];

type SeedSegment = { text: string; start: number; end: number; speakerId?: string };
type SeedStory = {
  id: string;
  contributorId: string;
  contributorName: string;
  locationId: string;
  title: string;
  languageCode: string;
  recordedAt: string;
  segments: SeedSegment[];
};

const STORIES: SeedStory[] = [
  {
    id: "story-palika-1",
    contributorId: "contrib-asha",
    contributorName: "Asha Sharma (synthetic demo)",
    locationId: "loc-palika",
    title: "The Palika bazaar before the escalators",
    languageCode: "en-IN",
    recordedAt: "1974",
    segments: [
      { text: "When I was eight, my mother took me down into Palika Bazaar almost every Sunday.", start: 0, end: 5, speakerId: "0" },
      { text: "The market was dark and cool, full of cloth shops, cassette stalls and a fountain in the middle where children sat with their feet in the water.", start: 5.2, end: 13, speakerId: "0" },
      { text: "My father worked nearby at a bank, and after office he would meet us at the fountain and buy us ice cream from a small kiosk.", start: 13.4, end: 21, speakerId: "0" },
      { text: "People say the bazaar is different now, but I still remember the smell of wet stone and old paper every time I pass the entrance.", start: 21.5, end: 29, speakerId: "0" },
    ],
  },
  {
    id: "story-inner-1",
    contributorId: "contrib-ramesh",
    contributorName: "Ramesh Iyer (synthetic demo)",
    locationId: "loc-inner-circle",
    title: "Evenings on the inner circle in the eighties",
    languageCode: "hi-IN",
    recordedAt: "1985",
    segments: [
      { text: "मेरे बचपन में Connaught Place की inner circle शाम को बहुत जीवंत रहती थी।", start: 0, end: 6, speakerId: "0" },
      { text: "दुकानों की रोशनी, विदेशियों की आवाज़ें और घोड़ों पर सवार पुलिस — सब कुछ एक साथ मिलता था।", start: 6.4, end: 14, speakerId: "0" },
      { text: "हमारी family Sunday को andar घूमने जाते थे, और माँ हमेशा söylती थीं कि यहाँ हर इमारत के पीछे कोई कहानी है।", start: 14.5, end: 22, speakerId: "0" },
      { text: "आज क्लिक करें तो सारे multitasking की वजह से वो शांति नहीं रहती, लेकिन अस्सी के दशक की CP की गंध मैं अब भी याद कर सकता हूँ।", start: 22.5, end: 30, speakerId: "0" },
    ],
  },
  {
    id: "story-janpath-1",
    contributorId: "contrib-meena",
    contributorName: "Meena Rao (synthetic demo)",
    locationId: "loc-janpath",
    title: "The book market on Janpath",
    languageCode: "en-IN",
    recordedAt: "1998",
    segments: [
      { text: "Janpath was where Delhi's readers went when they wanted books that bookshops did not stock.", start: 0, end: 6, speakerId: "0" },
      { text: "Stalls sold second-hand paperbacks, poetry pamphlets and old maps under the trees near Central Park.", start: 6.3, end: 13, speakerId: "0" },
      { text: "My grandfather taught me to bargain there; he said the books remembered every argument they had survived.", start: 13.2, end: 20, speakerId: "0" },
      { text: "On Sunday mornings the pavement was full of students reading on the steps while tea-wallahs moved between the stalls.", start: 20.4, end: 28, speakerId: "0" },
    ],
  },
  {
    id: "story-regal-1",
    contributorId: "contrib-imran",
    contributorName: "Imran Khan (synthetic demo)",
    locationId: "loc-regal",
    title: "First film at Regal Cinema",
    languageCode: "en-IN",
    recordedAt: "1968",
    segments: [
      { text: "My first cinema was Regal, in 1968, when I was nine years old.", start: 0, end: 5, speakerId: "0" },
      { text: "The marquee lights were so bright that the whole street looked like a film set before we even entered.", start: 5.4, end: 12, speakerId: "0" },
      { text: "Inside it smelled of velvet, cigarette smoke and warm air; the balcony seats were the best in Delhi.", start: 12.3, end: 20, speakerId: "0" },
      { text: "After the film we stood outside discussing the story until the police asked us to move along.", start: 20.2, end: 27, speakerId: "0" },
    ],
  },
  {
    id: "story-barakhamba-1",
    contributorId: "contrib-sunita",
    contributorName: "Sunita Verma (synthetic demo)",
    locationId: "loc-barakhamba",
    title: "Lunch breaks on Barakhamba Road",
    languageCode: "hi-IN",
    recordedAt: "2001",
    segments: [
      { text: "Barakhamba Road in 2001 was the place where office workers went for cheap thalis and long lunches.", start: 0, end: 7, speakerId: "0" },
      { text: "The dhabas were tiny but the food was honest; everyone knew the owner by name.", start: 7.3, end: 14, speakerId: "0" },
      { text: "We used to sit outside with our tiffin boxes and listen to the traffic and the radio.", start: 14.2, end: 21, speakerId: "0" },
      { text: "Now the same stretch is all glass offices, but the old dhaba still serves the same dal on the side street.", start: 21.4, end: 29, speakerId: "0" },
    ],
  },
  {
    id: "story-inner-2",
    contributorId: "contrib-vasanthi",
    contributorName: "Vasanthi (synthetic demo)",
    locationId: "loc-inner-circle",
    title: "Connaught Place in the seventies from a new angle",
    languageCode: "ta-IN",
    recordedAt: "1979",
    segments: [
      { text: "என் பாட்டி மாலையில் எப்போதும் சந்தைக்கு வருவாள்.", start: 0, end: 5, speakerId: "0" },
      { text: "BIG BAZAAR-ல் பட்டு துணி வாங்கி குழந்தைகளுக்கு partition-ஐ கொண்டு வருவாள்.", start: 5.3, end: 12, speakerId: "0" },
      { text: "அந்த வயதில் CP-க்குينا traffic குறைவு, தெருக்கள் சுத்தமாக இருந்தன.", start: 12.2, end: 19, speakerId: "0" },
      { text: "இன்று பாட்டி இருந்தால் நிச்சயம் அதே bench-ல் உட்கார்ந்து அங்கு பாட்டி சொன்ன பழைய stories-ஐ கேட்பாள்.", start: 19.4, end: 27, speakerId: "0" },
    ],
  },
  {
    id: "story-baba-1",
    contributorId: "contrib-nikhil",
    contributorName: "Nikhil Bhatia (synthetic demo)",
    locationId: "loc-baba-kharak",
    title: "Tree shade on Baba Kharak Singh Marg",
    languageCode: "en-IN",
    recordedAt: "1990",
    segments: [
      { text: "Baba Kharak Singh Marg used to be Delhi's green corridor between CP and Janpath.", start: 0, end: 6, speakerId: "0" },
      { text: "Under the trees there were benches where students read and old men played cards.", start: 6.3, end: 13, speakerId: "0" },
      { text: "My mother would take me there after school and we would feed the pigeons near the book stalls.", start: 13.2, end: 20, speakerId: "0" },
      { text: "The road is busier now, but the trees still give the same tired welcome in the afternoon.", start: 20.4, end: 28, speakerId: "0" },
    ],
  },
  {
    id: "story-museum-1",
    contributorId: "contrib-farida",
    contributorName: "Farida Khan (synthetic demo)",
    locationId: "loc-national-museum",
    title: "School trips to the National Museum",
    languageCode: "en-IN",
    recordedAt: "1972",
    segments: [
      { text: "Every year our school took us to the National Museum and the Indus galleries felt endless.", start: 0, end: 6, speakerId: "0" },
      { text: "The terracotta figures and old coins made history feel like something you could touch.", start: 6.4, end: 13, speakerId: "0" },
      { text: "On the way back we stopped for tea near Central Secretariat and argued about which gallery was best.", start: 13.2, end: 21, speakerId: "0" },
      { text: "I still hear the echo of the marble halls when I think of those field trips.", start: 21.3, end: 28, speakerId: "0" },
    ],
  },
];

async function ensureLocations() {
  for (const l of LOCATIONS) {
    const existing = db.select({ id: locations.id }).from(locations).where(eq(locations.id, l.id)).get();
    if (existing) continue;
    db.insert(locations).values(l).run();
  }
}

async function ensureContributors() {
  const ids = new Set(STORIES.map((s) => s.contributorId));
  for (const id of ids) {
    const exists = db.select({ id: contributors.id }).from(contributors).where(eq(contributors.id, id)).get();
    if (exists) continue;
    const story = STORIES.find((s) => s.contributorId === id)!;
    db.insert(contributors)
      .values({ id, displayName: story.contributorName, isAnonymous: false })
      .run();
  }
}

function speakerFor(lang: string) {
  if (lang.startsWith("hi") || lang.startsWith("ta") || lang.startsWith("bn") || lang.startsWith("mr")) return "ishita";
  return "shubh";
}

async function synthesize(story: SeedStory): Promise<string | null> {
  const text = story.segments.map((s) => s.text).join(" ");
  if (text.length > 2400) return null;
  try {
    const wav = await textToSpeech({
      text,
      languageCode: story.languageCode,
      model: "bulbul:v3",
      speaker: speakerFor(story.languageCode),
    });
    const dir = path.join(process.cwd(), "data", "audio");
    mkdirSync(dir, { recursive: true });
    const rel = path.join("data", "audio", `seed-${story.id}.wav`);
    writeFileSync(path.join(process.cwd(), rel), wav);
    return rel;
  } catch (e) {
    console.warn("tts failed for", story.id, e instanceof Error ? e.message : e);
    return null;
  }
}

async function seedStory(story: SeedStory) {
  const exists = db.select({ id: stories.id }).from(stories).where(eq(stories.id, story.id)).get();
  if (exists) {
    console.log("skip existing", story.id);
    return;
  }
  const relAudio = await synthesize(story);
  const recordingId = relAudio ? randomUUID() : null;
  db.insert(stories)
    .values({
      id: story.id,
      contributorId: story.contributorId,
      title: story.title,
      summary: null,
      languageCode: story.languageCode,
      recordedAt: story.recordedAt,
      visibility: "public",
      isSynthetic: true,
      status: "processing",
      shareToken: randomUUID(),
    })
    .run();
  if (relAudio && recordingId) {
    db.insert(recordings)
      .values({
        id: recordingId,
        storyId: story.id,
        filePath: relAudio,
        mimeType: "audio/wav",
        durationSeconds: story.segments.at(-1)?.end ?? null,
        sizeBytes: null,
      })
      .run();
  }
  db.insert(storyLocations)
    .values({ storyId: story.id, locationId: story.locationId, role: "primary", confidence: 1 })
    .run();
  db.insert(consents)
    .values({
      id: randomUUID(),
      storyId: story.id,
      consentType: "synthetic_demo",
      granted: true,
      userAgent: "streetlore-seed",
    })
    .run();
  let seq = 0;
  for (const s of story.segments) {
    db.insert(transcriptSegments)
      .values({
        id: randomUUID(),
        storyId: story.id,
        recordingId,
        seq: seq++,
        speakerId: s.speakerId ?? "0",
        startMs: Math.round(s.start * 1000),
        endMs: Math.round(s.end * 1000),
        text: s.text,
        languageCode: story.languageCode,
      })
      .run();
  }
  try {
    await extractStory(story.id);
  } catch (e) {
    console.warn("extract failed", story.id, e instanceof Error ? e.message : e);
  }
  try {
    await translateStory(story.id);
  } catch (e) {
    console.warn("translate failed", story.id, e instanceof Error ? e.message : e);
  }
  try {
    await indexStory(story.id);
  } catch (e) {
    console.warn("index failed", story.id, e instanceof Error ? e.message : e);
  }
  db.update(stories)
    .set({ status: "published", updatedAt: new Date().toISOString() })
    .where(eq(stories.id, story.id))
    .run();
  console.log("seeded", story.id);
}

async function main() {
  await ensureLocations();
  await ensureContributors();
  for (const s of STORIES) {
    await seedStory(s);
  }
  console.log("seed complete");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
