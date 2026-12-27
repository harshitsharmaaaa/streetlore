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
  // --- Pan-India expansion ---
  { id: "loc-chandni-chowk", name: "Chandni Chowk", placeType: "market", lat: 28.6506, lng: 77.2303, description: "Old Delhi's trading heart since the 17th century." },
  { id: "loc-india-gate", name: "India Gate", placeType: "landmark", lat: 28.6129, lng: 77.2295, description: "Memorial arch at the eastern end of Rajpath." },
  { id: "loc-hauz-khas", name: "Hauz Khas Village", placeType: "district", lat: 28.5535, lng: 77.1945, description: "Medieval reservoir and urban village south of Delhi." },
  { id: "loc-hawa-mahal", name: "Hawa Mahal", placeType: "landmark", lat: 26.9239, lng: 75.8268, description: "The Palace of Winds facade on Johari Bazaar, Jaipur." },
  { id: "loc-johari-bazaar", name: "Johari Bazaar", placeType: "market", lat: 26.9205, lng: 75.8248, description: "Jaipur's gem and textile market quarter." },
  { id: "loc-dashashwamedh", name: "Dashashwamedh Ghat", placeType: "landmark", lat: 25.3106, lng: 83.0107, description: "Varanasi's liveliest ghats, seat of the Ganga Aarti." },
  { id: "loc-new-market", name: "New Market", placeType: "market", lat: 22.5808, lng: 88.3639, description: "Kolkata's colonial-era market hall near Esplanade." },
  { id: "loc-howrah-bridge", name: "Howrah Bridge", placeType: "landmark", lat: 22.5852, lng: 88.3468, description: "Cantilever bridge over the Hooghly, opened 1943." },
  { id: "loc-mylapore", name: "Mylapore", placeType: "district", lat: 13.0827, lng: 80.2707, description: "Chennai's temple quarter, home of Kapaleeshwarar." },
  { id: "loc-commercial-street", name: "Commercial Street", placeType: "market", lat: 12.9759, lng: 77.6012, description: "Bengaluru's pedestrian shopping street near MG Road." },
  { id: "loc-brigade-road", name: "Brigade Road", placeType: "street", lat: 12.9719, lng: 77.5946, description: "Bengaluru's late-night food and retail strip." },
  { id: "loc-charminar", name: "Charminar", placeType: "landmark", lat: 17.3616, lng: 78.4747, description: "Four-minaret monument at the heart of old Hyderabad." },
  { id: "loc-golconda", name: "Golconda Fort", placeType: "landmark", lat: 17.3833, lng: 78.4011, description: "Qutb Shahi fortress on the Deccan plateau." },
  { id: "loc-shaniwar-wada", name: "Shaniwar Wada", placeType: "landmark", lat: 18.5204, lng: 73.8567, description: "18th-century Peshwa seat on the Mutha river, Pune." },
  { id: "loc-manek-chowk", name: "Manek Chowk", placeType: "landmark", lat: 23.0225, lng: 72.5714, description: "Ahmedabad's pol street of intricate wooden havelis." },
  { id: "loc-sabarmati", name: "Sabarmati Riverfront", placeType: "landmark", lat: 23.0258, lng: 72.5863, description: "Ahmedabad's riverside promenade near the Ashram." },
  { id: "loc-hazratganj", name: "Hazratganj", placeType: "market", lat: 26.8467, lng: 80.9462, description: "Lucknow's adda and shopping street of the nawabs." },
  { id: "loc-golden-temple", name: "Golden Temple", placeType: "landmark", lat: 31.6199, lng: 74.8764, description: "Harmandir Sahib, the golden shrine of the Sikhs." },
  { id: "loc-assagao", name: "Assagao", placeType: "village", lat: 15.5858, lng: 73.7719, description: "Goan village beneath Chapora fort, yoga and rice fields." },
  { id: "loc-fort-kochi", name: "Fort Kochi", placeType: "district", lat: 9.9658, lng: 76.2422, description: "Kerala's colonial quarter with Chinese fishing nets." },
  { id: "loc-dal-lake", name: "Dal Lake", placeType: "lake", lat: 34.1096, lng: 74.7778, description: "Srinagar's houseboat lake beneath the Zabarwan hills." },
  { id: "loc-meenakshi", name: "Meenakshi Amman Temple", placeType: "landmark", lat: 9.9195, lng: 78.1198, description: "Madurai's temple city of a thousand pillars." },
  { id: "loc-chowpatty", name: "Chowpatty Beach", placeType: "beach", lat: 18.942, lng: 72.824, description: "Girgaon's iconic beach and evening promenade." },
  { id: "loc-cst", name: "Chhatrapati Shivaji Terminus", placeType: "landmark", lat: 18.94, lng: 72.835, description: "UNESCO-listed Victorian Gothic station, 1888." },
  { id: "loc-dabbawala", name: "Dabbawala HQ", placeType: "landmark", lat: 18.9325, lng: 72.8305, description: "The tiffin delivery network's office near Churchgate." },

  // Niche additions — smaller, story-dense localities
  { id: "loc-khari-baoli", name: "Khari Baoli", placeType: "market", lat: 28.6508, lng: 77.2335, description: "Asia's largest wholesale spice market, a maze of godowns in old Delhi." },
  { id: "loc-bengali-market", name: "Bengali Market", placeType: "market", lat: 28.6358, lng: 77.2195, description: "Connaught Place's covered food court, canteen-style since the 1950s." },
  { id: "loc-majnu-ka-tila", name: "Majnu Ka Tila", placeType: "district", lat: 28.6509, lng: 77.2428, description: "Jamia Nagar's student quarter of bookshops and kebab stalls." },
  { id: "loc-godowlia", name: "Godowlia", placeType: "district", lat: 25.3037, lng: 83.0105, description: "Varanasi's cramped galis where silk weaving and paan live side by side." },
  { id: "loc-lahartara", name: "Lahartara", placeType: "village", lat: 25.308, lng: 83.016, description: "Varanasi's potters' colony across the river at Ramnagar." },
  { id: "loc-tiretti-bazaar", name: "Tiretti Bazaar", placeType: "market", lat: 22.5755, lng: 88.3625, description: "Kolkata's dawn Chinese breakfast market near New Market." },
  { id: "loc-college-street", name: "College Street", placeType: "street", lat: 22.578, lng: 88.361, description: "Kolkata's book-hunter's street of second-hand bookshops." },
  { id: "loc-sowcarpet", name: "Sowcarpet", placeType: "district", lat: 13.0705, lng: 80.245, description: "Chennai's wholesale textile and electronics bazaar district." },
  { id: "loc-parrys-georgetown", name: "Parry's & George Town", placeType: "district", lat: 13.086, lng: 80.283, description: "Chennai's colonial port quarter of warehouses and dockyards." },
  { id: "loc-kr-market", name: "KR Market", placeType: "market", lat: 12.9755, lng: 77.6095, description: "Bengaluru's flower and spice market under Victorian arches." },
  { id: "loc-russell-market", name: "Russell Market", placeType: "market", lat: 12.9705, lng: 77.596, description: "Art-deco market hall behind MG Road, fresh flowers daily." },
  { id: "loc-laad-bazaar", name: "Laad Bazaar", placeType: "market", lat: 17.361, lng: 78.474, description: "Hyderabad's bangle alley beside Charminar, glowing glass rows." },
  { id: "loc-abids", name: "Abids", placeType: "street", lat: 17.385, lng: 78.474, description: "Hyderabad's old shopping street and Irani cafe quarter." },
  { id: "loc-laxmi-road", name: "Laxmi Road", placeType: "street", lat: 18.516, lng: 73.858, description: "Pune's old retail spine between Shaniwar Wada and Deccan." },
  { id: "loc-ratan-pole", name: "Ratan Pole", placeType: "market", lat: 23.033, lng: 72.58, description: "Ahmedabad's dense wholesale textile market in the old city." },
  { id: "loc-aminabad", name: "Aminabad", placeType: "district", lat: 26.85, lng: 80.95, description: "Lucknow's kinari and perfume market quarter of the nawabs." },
  { id: "loc-hall-bazaar", name: "Hall Bazaar", placeType: "market", lat: 31.64, lng: 74.879, description: "Amritsar's covered bazaar of Phulkari and papad wadas." },
  { id: "loc-sarafa-bazaar", name: "Sarafa Bazaar", placeType: "street", lat: 31.634, lng: 74.876, description: "Amritsar's night food street that wakes after sunset." },
  { id: "loc-mapusa-bazaar", name: "Mapusa Market", placeType: "market", lat: 15.591, lng: 73.808, description: "Goa's largest Friday bazaar under the clock tower." },
  { id: "loc-mattancherry", name: "Mattancherry", placeType: "district", lat: 9.962, lng: 76.258, description: "Kochi's spice-trading quarter with Portuguese-era warehouses." },
  { id: "loc-polo-view", name: "Polo View", placeType: "street", lat: 34.072, lng: 74.805, description: "Srinagar's cafe-lined promenade along the Jhelum." },
  { id: "loc-lal-chowk", name: "Lal Chowk", placeType: "market", lat: 34.08, lng: 74.8, description: "Srinagar's downtown square, heart of the city since Dogra times." },
  { id: "loc-goripalayam", name: "Goripalayam", placeType: "street", lat: 9.928, lng: 78.119, description: "Madurai's wholesale flower market street feeding the temple." },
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
  // --- Pan-India stories (all synthetic demo content) ---
  {
    id: "story-chowpatty-1",
    contributorId: "contrib-vijay-mumbai",
    contributorName: "Vijay Deshmukh (synthetic demo)",
    locationId: "loc-chowpatty",
    title: "Chowpatty evenings in the seventies",
    languageCode: "en-IN",
    recordedAt: "1976",
    segments: [
      { text: "In the seventies Chowpatty was where all of Girgaon came to breathe after work.", start: 0, end: 6, speakerId: "0" },
      { text: "The bhelpuri stalls lined the wall and families sat on the concrete steps sharing one plate.", start: 6.3, end: 13, speakerId: "0" },
      { text: "My father played cards on the wet sand while my mother bought us garlands from the flower sellers.", start: 13.2, end: 21, speakerId: "0" },
      { text: "The sea smelled of salt and exhaust, but nobody wanted to leave until the lights came on.", start: 21.4, end: 28, speakerId: "0" },
    ],
  },
  {
    id: "story-cst-1",
    contributorId: "contrib-anita-pune",
    contributorName: "Anita Kulkarni (synthetic demo)",
    locationId: "loc-cst",
    title: "Saying goodbye at Victoria Terminus",
    languageCode: "en-IN",
    recordedAt: "1982",
    segments: [
      { text: "I still remember the first time I saw Victoria Terminus properly — I was twelve and we had come to see my uncle off to Delhi.", start: 0, end: 8, speakerId: "0" },
      { text: "The Gothic arches rose above the crowd and the whole station smelled of coal smoke and wedding sweets from the stalls.", start: 8.3, end: 16, speakerId: "0" },
      { text: "My uncle told me the building was older than anyone we knew, and that its lions had watched every goodbye since before the wars.", start: 16.2, end: 24, speakerId: "0" },
      { text: "Today the station is busier than ever, but when the evening light hits those stone facades it still feels like 1888.", start: 24.4, end: 32, speakerId: "0" },
    ],
  },
  {
    id: "story-chandni-1",
    contributorId: "contrib-rahul-old-delhi",
    contributorName: "Rahul Qureshi (synthetic demo)",
    locationId: "loc-chandni-chowk",
    title: "Chandni Chowk before the metro",
    languageCode: "hi-IN",
    recordedAt: "1994",
    segments: [
      { text: "चाँदनी चौक 1994 में हमेशा भीड़भाड़ और खुशबू से भरा रहता था।", start: 0, end: 6, speakerId: "0" },
      { text: "जウェलर्स का बाज़ार, पराठे वाले और घंटाघर — तीनों एक ही गली में मिलते थे।", start: 6.3, end: 14, speakerId: "0" },
      { text: "मेरे पिता यहाँ रोज़ पुराने क्लॉथ बाज़ार से कपड़ा लाते थे और कुछ-कुछ झगड़ा भी करते थे।", start: 14.2, end: 22, speakerId: "0" },
      { text: "आज मेट्रो आ गई है, लेकिन शाम के समय की चमक अभी भी वैसी ही है।", start: 22.4, end: 29, speakerId: "0" },
    ],
  },
  {
    id: "story-hawa-1",
    contributorId: "contrib-pushpa-jaipur",
    contributorName: "Pushpa Shekhawat (synthetic demo)",
    locationId: "loc-hawa-mahal",
    title: "Watching the palace from Johari Bazaar",
    languageCode: "hi-IN",
    recordedAt: "1965",
    segments: [
      { text: "मेरी नानी कहती थीं कि हवा महल की खिड़कियाँ राजपूत महिलाओं के लिए बनी थीं।", start: 0, end: 7, speakerId: "0" },
      { text: "वे घर के अंदर से बाज़ार देख सकती थीं, पर बाज़ार से अंदर नहीं देख सकती थीं।", start: 7.3, end: 15, speakerId: "0" },
      { text: "बचपन में हम जोहरी बाज़ार से गुज़रते और नानी बतातीं कि यह इमारत कितनी पुरानी है।", start: 15.2, end: 23, speakerId: "0" },
      { text: "आज भी शाम को जब풍 आती है तो महल की छाया वैसी ही लगती है।", start: 23.4, end: 30, speakerId: "0" },
    ],
  },
  {
    id: "story-dashashwamedh-1",
    contributorId: "contrib-brijesh-varanasi",
    contributorName: "Brijesh Pandey (synthetic demo)",
    locationId: "loc-dashashwamedh",
    title: "Ganga Aarti on the main ghat",
    languageCode: "hi-IN",
    recordedAt: "1989",
    segments: [
      { text: "दशाश्वमेध घाट पर शाम की आरती मेरे बचपन की सबसे पुरानी स्मृति है।", start: 0, end: 7, speakerId: "0" },
      { text: "घंटियों की आवाज़, मोमबत्तियों की रोशनी और गंगा का पानी — सब कुछ एक साथ चलता था।", start: 7.3, end: 15, speakerId: "0" },
      { text: "हम थोड़ा दूर बैठकर देखते थे, और पंडित जी की आवाज़ नदी तक पहुँचती थी।", start: 15.2, end: 22, speakerId: "0" },
      { text: "आज भी हर शाम वही आरती होती हैं, बस भीड़ ज़्यादा हो गई है।", start: 22.4, end: 30, speakerId: "0" },
    ],
  },
  {
    id: "story-new-market-1",
    contributorId: "contrib-biplab-kolkata",
    contributorName: "Biplab Roy (synthetic demo)",
    locationId: "loc-new-market",
    title: "New Market's colonial corridors",
    languageCode: "bn-IN",
    recordedAt: "1978",
    segments: [
      { text: "নিউ মার্কেট ছিল আমার শৈশবের সবচেয়ে প্রিয় কেনাকাটার জায়গা।", start: 0, end: 7, speakerId: "0" },
      { text: "লম্বা করিডোর জুড়ে ঘড়ির টাওয়ার আর চা-দোকানের গন্ধ সবসময় মনে পড়ে।", start: 7.3, end: 15, speakerId: "0" },
      { text: "আমার দাদি প্রতি শুক্রবার এখানে থেকে শাড়ি কিনতেন, আর সারাদিন আবার ঘুরে বেড়াতেন।", start: 15.2, end: 23, speakerId: "0" },
      { text: "আজও এসপ্ল্যানেড স্টেশন থেকে বের হলে সেই ঘড়ি টাওয়ার দেখা যায়, শুধু ভিড় আরও বেড়েছে।", start: 23.4, end: 31, speakerId: "0" },
    ],
  },
  {
    id: "story-mylapore-1",
    contributorId: "contrib-kavitha-chennai",
    contributorName: "Kavitha Raghavan (synthetic demo)",
    locationId: "loc-mylapore",
    title: "Temple streets of Mylapore",
    languageCode: "en-IN",
    recordedAt: "1991",
    segments: [
      { text: "My grandmother took me to Mylapore every Sunday — the temple streets were our whole social world.", start: 0, end: 7, speakerId: "0" },
      { text: "Kapaleeshwarar temple at dusk, the smell of filter coffee and fish curry from the street vendors — that was Sunday.", start: 7.3, end: 15, speakerId: "0" },
      { text: "We would walk the lanes near Luz Church and end at the beach, too tired to go home.", start: 15.2, end: 23, speakerId: "0" },
      { text: "The streets are busier now, but the evening aarti still sounds exactly the same.", start: 23.4, end: 31, speakerId: "0" },
    ],
  },
  {
    id: "story-charminar-1",
    contributorId: "contrib-sarfara-hyd",
    contributorName: "Sarfara Begum (synthetic demo)",
    locationId: "loc-charminar",
    title: "Charminar at dusk in the old city",
    languageCode: "en-IN",
    recordedAt: "1975",
    segments: [
      { text: "Charminar at dusk was the heartbeat of the old city — everyone measured their evening by its four minarets.", start: 0, end: 8, speakerId: "0" },
      { text: "The lanes around it sold pearls, pearls and more pearls, and the Irani cafes never emptied.", start: 8.3, end: 16, speakerId: "0" },
      { text: "My grandmother bought bangles there every Ramadan, arguing prices with the same shopkeeper for thirty years.", start: 16.2, end: 24, speakerId: "0" },
      { text: "The traffic is worse now, but when the lamps come on the monument still glows like it did in my childhood.", start: 24.4, end: 32, speakerId: "0" },
    ],
  },
  {
    id: "story-shaniwar-1",
    contributorId: "contrib-anand-pune",
    contributorName: "Anand Patil (synthetic demo)",
    locationId: "loc-shaniwar-wada",
    title: "The old Peshwa seat by the river",
    languageCode: "en-IN",
    recordedAt: "1973",
    segments: [
      { text: "Shaniwar Wada stood empty on the riverbank, but the city still spoke of it like a living relative.", start: 0, end: 8, speakerId: "0" },
      { text: "We would cycle past on Sunday mornings and imagine the dancers in the courtyards, the soldiers on the ramparts.", start: 8.3, end: 16, speakerId: "0" },
      { text: "My grandfather said the Peshwas ruled from here, and their decisions echoed through every lane of Pune.", start: 16.2, end: 24, speakerId: "0" },
      { text: "The lights now show its facade beautifully at night, but the silence inside is still the saddest room in the city.", start: 24.4, end: 32, speakerId: "0" },
    ],
  },
  {
    id: "story-manek-1",
    contributorId: "contrib-kiran-ahmedabad",
    contributorName: "Kiran Desai (synthetic demo)",
    locationId: "loc-manek-chowk",
    title: "Wooden havelis of the old city",
    languageCode: "en-IN",
    recordedAt: "1980",
    segments: [
      { text: "Manek Chowk was a maze of carved wooden balconies where every family had lived for generations.", start: 0, end: 8, speakerId: "0" },
      { text: "The pols were so narrow that neighbours knew each other's footsteps better than their names.", start: 8.3, end: 16, speakerId: "0" },
      { text: "My mother would point at a facade and tell me which merchant's family once traded spices there.", start: 16.2, end: 24, speakerId: "0" },
      { text: "Some havelis are gone now, but the carved doors still stand, remembering every monsoon and wedding.", start: 24.4, end: 32, speakerId: "0" },
    ],
  },
  {
    id: "story-hazratganj-1",
    contributorId: "contrib-zeba-lucknow",
    contributorName: "Zeba Siddiqui (synthetic demo)",
    locationId: "loc-hazratganj",
    title: "Adda on Hazratganj Road",
    languageCode: "hi-IN",
    recordedAt: "1987",
    segments: [
      { text: "हज़रतगंज 1987 में लखनऊ की सबसे जीवंत सड़क थी, जहाँ शाम को पूरे शहर का ‘अड्डा’ लगता था।", start: 0, end: 8, speakerId: "0" },
      { text: "किताबों की दुकानें, चाय की ठेलियाँ और नाइट क्लब — सब एक ही पंक्ति में थे।", start: 8.3, end: 16, speakerId: "0" },
      { text: "मेरे चाचा यहाँ रोज़ आते और दोस्तों के साथ घंटों साहित्य और राजनीति पर बहस करते थे।", start: 16.2, end: 24, speakerId: "0" },
      { text: "आज भी रात को यह सड़क जीवन से भरी रहती है, बस अब साइकिलों की जगह मोटरसाइकिलें हैं।", start: 24.4, end: 32, speakerId: "0" },
    ],
  },
  {
    id: "story-golden-1",
    contributorId: "contrib-jaspal-amritsar",
    contributorName: "Jaspal Singh (synthetic demo)",
    locationId: "loc-golden-temple",
    title: "The golden reflection in the sarovar",
    languageCode: "hi-IN",
    recordedAt: "1995",
    segments: [
      { text: "स्वर्ण मंदिर का प्रतिबिंब सरोवर में कभी नहीं भूल सकता।", start: 0, end: 7, speakerId: "0" },
      { text: "सुबह के प्रार्थना समय में पूरा सरोवर सुनहरा दिखता था, मानो सोना पानी पर तैर रहा हो।", start: 7.3, end: 15, speakerId: "0" },
      { text: "हमारी family रोज़ यहाँ आते थे, लंगर में बैठते और सब एक साथ खाते थे।", start: 15.2, end: 23, speakerId: "0" },
      { text: "आज भी जब मैं वहाँ जाता हूँ, वही शांति और सेवा की भावना महसूस होती है।", start: 23.4, end: 31, speakerId: "0" },
    ],
  },
  {
    id: "story-assagao-1",
    contributorId: "contrib-maria-goa",
    contributorName: "Maria D'Souza (synthetic demo)",
    locationId: "loc-assagao",
    title: "Village mornings under Chapora fort",
    languageCode: "en-IN",
    recordedAt: "2003",
    segments: [
      { text: "Assagao in 2003 was still a quiet village — rice fields, a few guesthouses, and the fort watching everything.", start: 0, end: 8, speakerId: "0" },
      { text: "We woke to roosters and the smell of fresh fish curry drifting from the Portuguese-era kitchens.", start: 8.3, end: 16, speakerId: "0" },
      { text: "The village church bells marked the hours, and everyone knew everyone by their first name.", start: 16.2, end: 24, speakerId: "0" },
      { text: "Yoga retreats have arrived since, but the old lanes still smell of frangipani and monsoon earth.", start: 24.4, end: 32, speakerId: "0" },
    ],
  },
  {
    id: "story-fort-kochi-1",
    contributorId: "contrib-joseph-kochi",
    contributorName: "Joseph Varghese (synthetic demo)",
    locationId: "loc-fort-kochi",
    title: "The nets at Fort Kochi",
    languageCode: "en-IN",
    recordedAt: "1958",
    segments: [
      { text: "Fort Kochi in the fifties was a fishing village that had accidentally become a port town.", start: 0, end: 8, speakerId: "0" },
      { text: "The Chinese fishing nets rose and fell like giant bamboo insects over the harbour every evening.", start: 8.3, end: 16, speakerId: "0" },
      { text: "My father was a boatman; he said the nets were older than the British and older than the Portuguese before them.", start: 16.2, end: 24, speakerId: "0" },
      { text: "Today tourists photograph the nets at sunset, but the fishermen still haul them in exactly the same rhythm.", start: 24.4, end: 32, speakerId: "0" },
    ],
  },
  {
    id: "story-dal-lake-1",
    contributorId: "contrib-farooq-srinagar",
    contributorName: "Farooq Mir (synthetic demo)",
    locationId: "loc-dal-lake",
    title: "Houseboats on Dal Lake",
    languageCode: "en-IN",
    recordedAt: "1971",
    segments: [
      { text: "Dal Lake in the early seventies was a floating village — every houseboat had its own vegetable garden on the roof.", start: 0, end: 8, speakerId: "0" },
      { text: "The shikaras moved like whispers between the willows, carrying vegetables to the market and children to school.", start: 8.3, end: 16, speakerId: "0" },
      { text: "My grandfather rowed tourists in summer and told them the lake was older than any map they had ever seen.", start: 16.2, end: 24, speakerId: "0" },
      { text: "The houseboats are fancier now, but at dawn the mist still rises off the water exactly as it did then.", start: 24.4, end: 32, speakerId: "0" },
    ],
  },
  {
    id: "story-meenakshi-1",
    contributorId: "contrib-divya-madurai",
    contributorName: "Divya Krishnan (synthetic demo)",
    locationId: "loc-meenakshi",
    title: "The thousand-pillar temple at dusk",
    languageCode: "en-IN",
    recordedAt: "1984",
    segments: [
      { text: "Madurai's Meenakshi temple was our family's pilgrimage every Pongal — the towers visible from every rooftop.", start: 0, end: 8, speakerId: "0" },
      { text: "Inside, a thousand carved pillars held stories older than our textbooks; we would find a new one each visit.", start: 8.3, end: 16, speakerId: "0" },
      { text: "After darshan we would eat filter coffee and murukku in the lanes, arguing about which gopuram was tallest.", start: 16.2, end: 24, speakerId: "0" },
      { text: "The temple is even more illuminated now, but the evening bells still sound exactly as they did in 1984.", start: 24.4, end: 32, speakerId: "0" },
    ],
  },
  {
    id: "story-commercial-1",
    contributorId: "contrib-rohit-bengaluru",
    contributorName: "Rohit Shetty (synthetic demo)",
    locationId: "loc-commercial-street",
    title: "Commercial Street in the nineties",
    languageCode: "en-IN",
    recordedAt: "1999",
    segments: [
      { text: "Commercial Street in 1999 was Bengaluru's only pedestrian market — you could walk the whole length without traffic.", start: 0, end: 8, speakerId: "0" },
      { text: "The flower sellers at both ends, the sandalwood stalls, and the cold coffee carts were the city's signature.", start: 8.3, end: 16, speakerId: "0" },
      { text: "College students gathered there every evening, arguing about cricket and planning weekend trips.", start: 16.2, end: 24, speakerId: "0" },
      { text: "The street is renovated now, but the flower sellers still set up at the same corners every morning.", start: 24.4, end: 32, speakerId: "0" },
    ],
  },
  {
    id: "story-golconda-1",
    contributorId: "contrib-meera-hyd",
    contributorName: "Meera Reddy (synthetic demo)",
    locationId: "loc-golconda",
    title: "Echoes at Golconda Fort",
    languageCode: "en-IN",
    recordedAt: "1990",
    segments: [
      { text: "Golconda Fort was our picnic spot — school trips, family outings, and later, date nights for every Hyderabad generation.", start: 0, end: 8, speakerId: "0" },
      { text: "The acoustics in the main hall could carry a whisper from one end to the other — our teachers used it to test us.", start: 8.3, end: 16, speakerId: "0" },
      { text: "From the top you could see the whole old city spread below, the Charminar like a small ornament in the distance.", start: 16.2, end: 24, speakerId: "0" },
      { text: "The fort has been restored beautifully, but the evening light on those granite walls still feels timeless.", start: 24.4, end: 32, speakerId: "0" },
    ],
  },
  {
    id: "story-dabbawala-1",
    contributorId: "contrib-suresh-mumbai",
    contributorName: "Suresh Patil (synthetic demo)",
    locationId: "loc-dabbawala",
    title: "The lunchbox network of Mumbai",
    languageCode: "en-IN",
    recordedAt: "2005",
    segments: [
      { text: "The dabbawala system amazed me — six sigma accuracy, no computers, just colour codes and bicycle chains.", start: 0, end: 8, speakerId: "0" },
      { text: "I once followed a tiffin box through three train changes and watched it arrive at my office exactly at noon.", start: 8.3, end: 16, speakerId: "0" },
      { text: "The HQ near Churchgate is just a small office, but it coordinates thousands of tiffins daily.", start: 16.2, end: 24, speakerId: "0" },
      { text: "When I see the dabbawalas on the streets now, I still wonder how they remember every code.", start: 24.4, end: 32, speakerId: "0" },
    ],
  },
  {
    id: "story-howrah-1",
    contributorId: "contrib-soumya-kolkata",
    contributorName: "Soumya Banerjee (synthetic demo)",
    locationId: "loc-howrah-bridge",
    title: "The bridge that feeds a million dreams",
    languageCode: "en-IN",
    recordedAt: "1952",
    segments: [
      { text: "Howrah Bridge opened when I was a child, and my father took me to see it from the Maidan.", start: 0, end: 8, speakerId: "0" },
      { text: "It was the longest cantilever bridge in the world, and every train to Howrah Station crossed it.", start: 8.3, end: 16, speakerId: "0" },
      { text: "We would watch the river below and count the boats carrying coal and jute to the mills.", start: 16.2, end: 24, speakerId: "0" },
      { text: "The bridge is older now, but at dusk its lights still reflect on the Hooghly like they did then.", start: 24.4, end: 32, speakerId: "0" },
    ],
  },
  {
    id: "story-sabarmati-1",
    contributorId: "contrib-hetal-ahmedabad",
    contributorName: "Hetal Shah (synthetic demo)",
    locationId: "loc-sabarmati",
    title: "Riverfront mornings in Ahmedabad",
    languageCode: "en-IN",
    recordedAt: "2015",
    segments: [
      { text: "The Sabarmati riverfront transformed Ahmedabad — where there was once a dirty bank, now families walk at sunrise.", start: 0, end: 8, speakerId: "0" },
      { text: "The Gandhi Ashram nearby reminds us that this river witnessed the freedom struggle.", start: 8.3, end: 16, speakerId: "0" },
      { text: "I take my daughter cycling here on weekends; she loves the street performers near the footbridge.", start: 16.2, end: 24, speakerId: "0" },
      { text: "At dusk the lights along the river create a path that looks like it leads straight to the Ashram.", start: 24.4, end: 32, speakerId: "0" },
    ],
  },
  {
    id: "story-sarafa-1",
    contributorId: "contrib-harpreet-amritsar",
    contributorName: "Harpreet Gill (synthetic demo)",
    locationId: "loc-sarafa-bazaar",
    title: "Sarafa Bazaar after sunset",
    languageCode: "en-IN",
    recordedAt: "1998",
    segments: [
      { text: "Sarafa Bazaar looks ordinary by day, but after sunset it transforms — carts, griddles and rows of glowing shops.", start: 0, end: 8, speakerId: "0" },
      { text: "My father came here every evening after work; there was always a long line for kachori, kulcha and lassi.", start: 8.4, end: 16, speakerId: "0" },
      { text: "The sweet shops and the sizzle of the griddles made a smell I still remember today.", start: 16.2, end: 24, speakerId: "0" },
      { text: "I still take my children there — eating on the ground in the cool evening air is the real pleasure.", start: 24.4, end: 32, speakerId: "0" },
    ],
  },
  {
    id: "story-khari-baoli-1",
    contributorId: "contrib-vikram-old-delhi",
    contributorName: "Vikram Malhotra (synthetic demo)",
    locationId: "loc-khari-baoli",
    title: "Inside Khari Baoli's godowns",
    languageCode: "en-IN",
    recordedAt: "1988",
    segments: [
      { text: "Khari Baoli was not a market you visited; it was a world you got lost inside.", start: 0, end: 6, speakerId: "0" },
      { text: "The alleys were so narrow that two porters could barely pass, and every doorway opened onto sacks of cardamom, dried chillies and turmeric.", start: 6.3, end: 15, speakerId: "0" },
      { text: "My uncle supplied spices to restaurants; he could smell a grade of pepper just by walking past a godown.", start: 15.4, end: 23, speakerId: "0" },
      { text: "By evening the whole lane smelled like a kitchen that never stopped cooking — that smell is still my oldest memory of old Delhi.", start: 23.5, end: 31, speakerId: "0" },
    ],
  },
  {
    id: "story-tiretti-1",
    contributorId: "contrib-biswajit-kolkata",
    contributorName: "Biswajit Dey (synthetic demo)",
    locationId: "loc-tiretti-bazaar",
    title: "Dawn at Tiretti Bazaar",
    languageCode: "en-IN",
    recordedAt: "1992",
    segments: [
      { text: "Tiretti Bazaar wakes at five in the morning — steam and smoke before the queues even form.", start: 0, end: 7, speakerId: "0" },
      { text: "Chinese snacks, steamers and rolls — Hyderabadi cooks have run this breakfast street for decades.", start: 7.4, end: 15, speakerId: "0" },
      { text: "My grandfather came here every dawn; a cup of cheap tea and a steamed bun started his day.", start: 15.3, end: 23, speakerId: "0" },
      { text: "Pulling up at six still gives me the same comfort — the bazaar has not changed its rhythm in thirty years.", start: 23.5, end: 31, speakerId: "0" },
    ],
  },
  {
    id: "story-laad-1",
    contributorId: "contrib-saira-hyderabad",
    contributorName: "Saira Khan (synthetic demo)",
    locationId: "loc-laad-bazaar",
    title: "Glass bangles in Laad Bazaar",
    languageCode: "en-IN",
    recordedAt: "1979",
    segments: [
      { text: "Laad Bazaar is different — right beside Charminar, rows of glass shops glowing like a jewelry rainbow.", start: 0, end: 8, speakerId: "0" },
      { text: "My mother brought me here for bangles; every shop had a different sound when the glass pieces knocked together.", start: 8.4, end: 16, speakerId: "0" },
      { text: "Size measuring, bargaining, and the clinking of bangles — that was the music of that lane.", start: 16.3, end: 24, speakerId: "0" },
      { text: "Even today I take my daughters there — the same bangles, the same crowd, the same feeling of stepping into another time.", start: 24.5, end: 32, speakerId: "0" },
    ],
  },
  {
    id: "story-polo-view-1",
    contributorId: "contrib-farooq-srinagar",
    contributorName: "Farooq Bhat (synthetic demo)",
    locationId: "loc-polo-view",
    title: "Polo View evenings on the Jhelum",
    languageCode: "en-IN",
    recordedAt: "2005",
    segments: [
      { text: "Evening at Polo View has its own rhythm — the sound of the Jhelum, the smell of kahwa, and people everywhere.", start: 0, end: 8, speakerId: "0" },
      { text: "People from our neighborhood used to sit here every evening; the tea shops and snacks were all on this street.", start: 8.4, end: 16, speakerId: "0" },
      { text: "Children play by the river while the shikaras glide past — the wind off the water carries everything with it.", start: 16.3, end: 24, speakerId: "0" },
      { text: "Polo View has not changed much — the same cafes, the same evening crowd, the same feeling that the city exhales here.", start: 24.5, end: 32, speakerId: "0" },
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
