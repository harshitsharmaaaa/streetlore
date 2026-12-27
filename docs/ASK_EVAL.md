# Ask This Place — Evaluation Benchmark

Labelled set for retrieval + answer quality. Run via
`POST /api/locations/{locationId}/ask` with `{ "query": ... }`.

Metrics per case:
- **citation_precision** — fraction of returned citations whose story_id ∈ expected_stories.
- **abstention_correct** — case expects no confident answer AND result confidence < 0.4 or limitations non-empty.
- **conflict_shown** — case expects `conflicts[]` non-empty with both accounts resolving.

Expected stories were chosen from `story_locations` + titles; segment-level
ground truth is approximate (title-level labelling — noted honestly).

| # | locationId | query | expected_stories | expectation |
|---|---|---|---|---|
| 1 | loc-chowpatty | What food did people eat at the beach in the seventies? | story-chowpatty-1 | answer |
| 2 | loc-chowpatty |variations: offerings on the beach? | story-chowpatty-1 | answer |
| 3 | loc-chowpatty | چمڑی پے ٹکڑوں کیTrees? (code-mixed/romanised noise) | story-chowpatty-1 | answer-or-low-confidence |
| 4 | loc-chandni-chowk | 1994 में चाँदनी चौक का बाज़ार कैसा था? | story-chandni-1 | answer (hi query, hi story) |
| 5 | loc-hawa-mahal | जोहारी बाज़ार से हवा महल कैसा दिखता था? | story-hawa-1 | answer (hi) |
| 6 | loc-inner-circle |ammer unga thirukkom pANNungala pathi enna ninaivukal? (Tanglish about grandmother's CP visits) | story-inner-2 | answer (ta query → en story, cross-lingual) |
| 7 | loc-new-market |Procure er shondhye New Market e ekhon ki royeche? (bn query) | story-new-market-1 | answer (bn→bn) |
| 8 | loc-regal | What do you remember about the first cinema visit in 1968? | story-regal-1 | answer (date constraint) |
| 9 | loc-palika | What was Palika Bazaar like before the escalators? | story-palika-1 | answer |
| 10 | loc-cst | What was a child's first impression of Victoria Terminus? | story-cst-1 | answer |
| 11 | loc-dabbawala | How does the lunchbox delivery network work? | story-dabbawala-1 | answer |
| 12 | loc-dal-lake | What was floating village life like? | story-dal-lake-1 | answer |
| 13 | loc-fort-kochi | What are the fishing nets at Fort Kochi? | story-fort-kochi-1 | answer |
| 14 | loc-golden-temple | Describe the sarovar reflection at Golden Temple. | story-golden-1 | answer (hi story, en query — cross-lingual) |
| 15 | loc-charminar | What happens at Charminar at dusk? | story-charminar-1 | answer |
| 16 | loc-hazratganj | What was adda culture like on Hazratganj Road in 1987? | story-hazratganj-1 | answer |
| 17 | loc-howrah-bridge | Childhood memories of Howrah Bridge. | story-howrah-1 | answer |
| 18 | loc-meenakshi | What is the Meenakshi temple pilgrimage like? | story-meenakshi-1 | answer |
| 19 | loc-assagao | What were village mornings like under Chapora fort? | story-assagao-1 | answer |
| 20 | loc-mumbai-nonexistent | (control) ask loc-charminar "What did the space programme cost in 1969?" | — | abstain: no evidence |
| 21 | loc-charminar | Did anyone mention a flood in Hyderabad in 1900? | — | abstain: geographically/temporally out of scope |
| 22 | loc-barakhamba | 점심시간 Barakhamba Road 에 대한 기억? (ko query) | story-barakhamba-1 | answer-or-low-confidence (unsupported language → semantic may still hit) |
| 23 | loc-manek-chowk | Tell me about the wooden havelis of Manek Chowk. | story-manek-1 | answer |
| 24 | loc-shaniwar-wada | What is the legacy of Shaniwar Wada? | story-shaniwar-1 | answer |
| 25 | loc-mylapore | Sunday walks through Mylapore temple streets. | story-mylapore-1 | answer |

## Conflict cases (require ≥2 disagreeing stories at same location)
Currently none — dataset has ~1 published story per location, so the
`conflicting_accounts` path is exercised only synthetically. To enable real
conflict eval, seed a second contradictory memory at one location
(e.g. two accounts of Palika Bazaar's 1990s crowding).

## How to run
```bash
for q in ...; do curl -s -X POST localhost:3000/api/locations/$LOC/ask \
  -H 'Content-Type: application/json' -d "{\"query\":\"$q\"}"; done
```
Score citation_precision per case; report Recall@k as "expected story
appeared in citations". Do not report aggregate scores until ≥20 cases run.

## Results — first live run (pre-fix baseline)

24 cases executed against localhost with live Sarvam calls.

- **Citation recall: 16/22 answerable cases (73%)**
- **Abstention: 2/2 correct** (out-of-scope queries returned confidence 0.1)
- Cross-lingual worked: Hindi query→Hindi story, Bengali→Bengali,
  Korean→English story, English→Hindi story all cited correctly.

### Failure analysis (all root-caused, fixes shipped)
1. **3× malformed JSON** (`Expected ',' or '}'` at ~6–9k chars): Sarvam
   105B emits unescaped quotes in long structured output; 2-attempt retry
   was insufficient → bumped to 3 attempts + tightened output rules.
   Retest: all 3 previously-failing queries now answer at 0.85–0.95 conf.
2. **1× empty citations with in-text [story#seq] refs**: model put refs in
   prose but left the citations array empty → prompt now requires array
   entries for every referenced segment.
3. **Reasoning leaked into `limitations`**: model's chain-of-thought
   ("Wait, the user provided…") stored as limitations → post-filter drops
   entries >200 chars or containing reasoning markers.
4. **1× romanized Tanglish query**: genuinely unsupported — romanized
   Tamil isn't reliably handled; documented as known limit.
5. **Duplicate citations** (same segment cited 3–4×): now deduped by
   story_id+segment_index before returning.

Post-fix spot retest (4 cases incl. all malformed-JSON failures):
100% answered with valid citations, conf 0.85–0.95, clean limitations.

### Still owed
- Full 24-case re-run post-fix for a comparable score.
- Conflict cases (need a second contradictory story seeded).
