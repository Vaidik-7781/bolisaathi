# BoliSaathi · बोलीसाथी

[![CI](https://github.com/Vaidik-7781/bolisaathi/actions/workflows/ci.yml/badge.svg)](https://github.com/Vaidik-7781/bolisaathi/actions/workflows/ci.yml)

**The kachchi parchi is a paper form. BoliSaathi replaces it with speech.**

In India's mandis, a farmer's harvest is sold in an open-cry auction (*boli*) that lasts under a minute. The clerk (*munshi*) writes the result on a paper slip from memory, often after the group has moved to the next heap. Mistakes in rate, weight or buyer turn into disputes and late payments, and the farmer often can't read the slip.

With BoliSaathi the clerk holds one button and says what he already shouts. Everyone at the heap hears it read back. Once both the clerk and the buyer agree, the farmer gets a sealed parchi in their own language.

Built for **Scaler × Wispr Flow: India Runs on Voice** (theme: livelihoods and small business).

---

## For judges: two minutes, no keys

1. Run `docker compose up --build`, then open **http://localhost:3000** in Chrome or Edge.
2. Setup opens in your browser's language. Keep Indore, pick a read-back language, and tap **Start the auction**. To see what a Hindi-speaking clerk sees, with an English translation underneath, pick **हिंदी** and tick **Also show English**.
3. Tap **Play demo boli** (top right). In about 35 seconds it runs three bolis, including one where the clerk corrects the rate. Each is read back and sealed, then a payment is marked by voice and the farmer asks "where should I sell 40 quintal soybean?".
4. Open **Farmer's copy** and tap **Listen** (the farmer hears the parchi). Then open the seal link: `/verify` says **Genuine**.
5. Look through **Ledger**, **Prices** and **Payments**.
6. Now try it yourself: hold the green button (or the Space bar) and say *"Dheri chaudah, Ramesh Yadav, atharah quintal gehu, chhattis sau pachaas final, Balaji Traders"*, then *"haan"*. With no microphone, type the same line into the box.

## The one flow

```
 Clerk speaks         BoliSaathi                    Everyone hears            Both sides agree             Farmer gets
 ────────────         ──────────                    ──────────────            ────────────────             ───────────
 "Dheri chaudah,  →   lot 14, Ramesh Yadav,     →   "रेट 3,650 रुपये:     →   clerk: "haan" → sealed   →   parchi link (WhatsApp),
  Ramesh Yadav,       18 qtl wheat, ₹3,650,          तीन, छह, पांच, शून्य.     buyer scans a QR and          read aloud in his language,
  atharah quintal     Balaji Traders                 सही है?"                  accepts on his own phone     QR to check it at /verify
  gehu, chhattis      + today's Agmarknet modal      "Nahi, rate 3,660"
  sau pachaas         price and the MSP              → fixes only the rate
  final, Balaji
  Traders"
```

1. **Speak:** the clerk holds the button and says the boli in any order, in any of 13 languages. Input can come from the phone mic, an Indian speech API, or Wispr Flow.
2. **Understand:** Hindi number words (*chhattis sau pachaas* = 3,650), split numbers ("36 50"), kilos and quintals, and misheard names matched to known farmers and buyers. Bags (*bori*) trigger a question about the bag weight; it is never assumed.
3. **Read back:** the rate is read digit by digit, so a wrong number is caught before anyone agrees.
4. **Protect:** a warning if the bid is more than 10% below today's real modal price, or below the MSP.
5. **Seal:** on "haan", the parchi is sealed into an HMAC-SHA256 hash chain and gets a code and QR. The clerk who entered it is recorded from their PIN.
6. **Agree:** the buyer scans a QR on the clerk's screen and accepts (or disputes) the lot from their own phone. The acceptance is signed against the seal.
7. **Deliver:** the farmer's copy opens on any smartphone, reads itself aloud in 13 languages, and shows when payment is legally due in that state.

**One screen, one language.** Every screen (clerk, farmer, buyer) is entirely in the language chosen, down to dates, payment buttons and the example boli, which is written in that script and checked by a test to parse correctly. Names stay as spoken. For visitors and officials, one setting, *Also show English*, adds the English translation, the impact panel and the technical status. The farmer's parchi opens with a large **Listen** button, because many farmers would rather hear it than read it.

The same voice engine runs the rest of the clerk's day:

| Say | What happens |
|---|---|
| "Ramesh ka payment ho gaya, UPI se, ref 4521" | Marks his lots paid, with the reference |
| "Kiska payment baaki hai?" | Lists dues against the state's deadline |
| "Ramesh ki shikayat suljha di, kaante par dobara tola" | Resolves his complaint, keeping the sentence as the note |
| "Ramesh ka J-form chhapo" | Opens his sale bill for printing |
| "Aaj ka hisaab band karo" | Closes the day and reads out the day seal |
| "Bhasha Tamil karo" | Switches the screen and read-back language |
| "Pyaz ka bhav kya hai?" / "40 quintal soyabean kahan bechun?" | Today's prices / where to sell after transport (also for farmers at `/kisan`) |

Farmers raise complaints by voice on their own parchi.

**Positioning.**
- Voice *price lookup* already exists, for example the government's Bharat-VISTAAR helpline.
- **e-NAM** links over 1,300 mandis for online trading, but most produce is still sold by open cry on the yard floor.
- BoliSaathi records that open-cry trade: the deal, the deductions and the payment. Its sealed records could later feed e-NAM or a state mandi board's system.

## Who adopts it, and why

- **Who uses it:**
  - The clerk speaks.
  - The commission agent owns the ledger and gets fewer disputes, buyer-confirmed records and payment deadlines tracked.
  - The farmer and the buyer each get their own copy.
  - The mandi board gets day seals it can sign.
- **Who pays:** a free pilot first, then a per-firm subscription for commission agents, and a per-mandi licence for state marketing boards. A board can make the day seal a licence condition, the same way e-payment to farmers was required.
- **What it costs:** almost nothing to run. Speech runs on the phone, the server is one Node process with SQLite, and every paid service is optional with a fallback.
- **The full plan:** users and how many, the agent's incentive, the cost of every dependency and what happens if one stops, and the launch by crop season: [docs/BUSINESS.md](docs/BUSINESS.md).

## Run it

```bash
docker compose up --build
```

Open **http://localhost:3000** in Chrome or Edge and allow the microphone. **No API keys are needed.** Click **Play demo boli** to watch the flow.

| Page | What it is |
|---|---|
| `/` | The clerk's screen (13 languages): ledger, prices, payments |
| `/parchi/:id` | The farmer's copy: read aloud, seal QR, complaint by voice |
| `/kharidar/:id` | The buyer's private link: accept or dispute the lot |
| `/verify` | Check any parchi by its seal code |
| `/jform/:id` | Printable sale bill (J-form layout in Punjab and Haryana) |
| `/report` | Day report with the day seal and a signature line |
| `/kisan` | Farmer page: "where should I sell?" by voice |
| `/check` | Which languages this phone can hear and speak |
| `/fieldtest` | Measure real accuracy with real speakers (see below) |

Without Docker: Node 22.5+, `npm start`. There are no runtime dependencies; storage is Node's built-in SQLite.

Port 3000 already in use? Run on another port: `HOST_PORT=3100 docker compose up` (in PowerShell: `$env:HOST_PORT=3100; docker compose up`), then open http://localhost:3100. If a first attempt failed on the port, run `docker compose down` before trying again; otherwise Docker can restart the old container without its port.

## Accuracy, honestly

| Measure | Result | What it means |
|---|---|---|
| **Held-out sentences** (written after the parser was last changed, scored once) | **95.0%** of sentences fully right, **99.2%** of fields | The fair number for text understanding |
| First blind score, before fixes | 60.0% of sentences, 92.1% of fields | What the parser got on its first unseen set. Those misses (split numbers, surnames like "Das", loose name matching, missing crops) were fixed, and the set joined the regression suite |
| Regression suite (240 sentences, 13 languages) | 98.3% / 99.7% | Stops old bugs coming back. Not an accuracy claim, since it was written by the parser's authors |
| **Real speech in a real yard** | *Not measured yet* | Use `/fieldtest` on Android phones with 5+ speakers (browser mic and Wispr Flow), then `npm run fieldtest:report results/*.json` |

All of these measure understanding of recogniser text. The safety net for recognition errors is the read-back: every rate and weight is spoken back and can be corrected before sealing. Details: [docs/EVAL.md](docs/EVAL.md).

## Trust: what the seal does and doesn't do

- **Sealing:** each confirmed lot is sealed with HMAC-SHA256 over its terms, the time received and the clerk, plus the previous lot's seal. Editing, deleting or reordering a lot breaks the chain.
- **No silent repairs:** lots without a seal are never sealed after the fact, so stripping a seal to hide an edit shows up as "not sealed".
- **The operator:** whoever runs the server holds the key and could re-seal a rewritten ledger. Two things expose that:
  - Every farmer holds their own lot's code, which commits to every lot before it.
  - The **day seal** (one code that closes each day) is printed on the day report for a witness signature, and can be sent out by webhook (`ANCHOR_WEBHOOK_URL`). If history is rewritten, codes people already hold stop matching.
- **Buyer acceptance** is signed against the lot's seal, so it can't be moved to another lot.
- **Phone clocks:** the server trusts a phone's clock only within the last 24 hours (enough for an offline queue). Otherwise it uses the time the lot was received.

## When things go wrong

| Situation | What happens |
|---|---|
| Correction ("Nahi, rate 3,660") | Changes only that field and reads back only the change |
| Missing field, or bags with no weight | Asks for exactly that, e.g. "20 बोरी. एक बोरी कितने किलो की है?" |
| Similar-sounding numbers (*unchaas / unsath*, *eighteen / eighty*) | "वजन 49 या 59?" with two big buttons |
| Implausible rate (242 for wheat) | "रेट 242 सुना. क्या मतलब 2,420 है?" |
| Bid far below modal price or below MSP | Spoken warning before agreement. Never blocks the sale |
| Noise, or a too-short recording | Asks again; after two failures a large number pad opens |
| Phone has no voice for Odia, Punjabi… | With `SARVAM_API_KEY`, the server speaks the read-back. Without it, Hindi or English is spoken |
| No network | The app still opens, and confirmed lots queue on the phone and seal when they sync. Speech recognition needs the network, so the clerk types or uses the number pad until then |
| Buyer disagrees | They dispute from their link; it appears in the agent's complaints |
| Wrong PIN guesses | 5 wrong tries lock that address for 15 minutes; a flood from many addresses locks out everyone except recently signed-in clerks |

## Voice input: three ways in

| Mode | When to use | Needs |
|---|---|---|
| **Phone mic** | Default. Chrome/Edge speech recognition (audio goes to the browser's speech service) | Nothing |
| **Indian speech** | Languages or noise the browser struggles with. Records 16 kHz WAV and sends it to the server | `SARVAM_API_KEY` and/or `WISPR_API_KEY` |
| **Wispr Flow** | The clerk dictates with the Wispr Flow app; BoliSaathi takes the text 1.5 s after Flow stops typing. Voice commands, payment references and complaint resolutions all work by Flow dictation too | The Wispr Flow app ([docs/WISPR_FLOW.md](docs/WISPR_FLOW.md)) |

**How Wispr Flow is used:**
- **Word list:** a one-tap list for Flow's Dictionary (this mandi's crops, number words, and every buyer and farmer in the ledger). The button shows how many new names have appeared since the last download, and copies just those.
- **Impact panel:** splits results by way of speaking (phone mic, Wispr Flow, server speech).
- **Field test:** `/fieldtest` runs the same prompts with the browser mic and with Flow, and reports names, rates and whole bolis right for each.

The Wispr Flow *API* needs organisation approval. The server code follows its published request shape but has not been run against a live account. The same is true of Sarvam text-to-speech. Both are optional and switched off without keys.

## Real data ([DATA_SOURCES.md](DATA_SOURCES.md))

- **Prices:** 2,921 Agmarknet rows for 15 crops, dated 20–26 Nov 2026, via data.gov.in, plus 2-week trends. Set `DATA_GOV_IN_API_KEY` for daily live prices; otherwise every screen shows the snapshot's date.
- **MSP:** by marketing season, including the kharif 2026-27 MSPs from PIB (13 May 2026). Where a season's MSP isn't in the data yet, the latest is shown and labelled.
- **Markets:** 4,401 active entries in an Agmarknet market-directory extract (3,078 of them principal, sub or regulated yards). There are also 48 curated yards with exact Agmarknet names and town-level locations.
- **State rules:** payment deadlines and who pays commission for MP, Punjab, Maharashtra, UP and Haryana, each with its legal source linked in the app. Farmer commission defaults to 0.

## Configuration ([.env.example](.env.example))

| Variable | Adds | Without it |
|---|---|---|
| `AGENT_PIN`, `CLERK_PINS` | PIN lock; per-clerk PINs record who entered each lot | Open (fine on localhost) |
| `TRUST_PROXY` | Correct per-visitor limits behind Render/Railway (set `1`) | Uses the socket address |
| `ALLOW_RESET=false` | Turns off "Reset sample data" | Reset allowed |
| `SEAL_SECRET` | Fixed sealing key | Random key kept in the data volume |
| `ANCHOR_WEBHOOK_URL` | Sends each day seal out of the server | Day seal printed on the report |
| `DATA_GOV_IN_API_KEY` | Daily live Agmarknet prices | Bundled real snapshot (dated) |
| `SARVAM_API_KEY` / `WISPR_API_KEY` | Server speech-to-text; Sarvam also speaks read-backs | Phone mic and Wispr Flow mode |
| `GEMINI_API_KEY` | AI double-check of each boli | On-device parser |

**Public deployment:** set a 6+ digit PIN, `ALLOW_RESET=false`, `SEAL_SECRET` and `TRUST_PROXY=1`. See [DEPLOY.md](DEPLOY.md).

## Engineering

- **Tests:**
  - `npm test` runs 53 tests: parser in 13 languages, voice commands, CSV import, MSP seasons, where-to-sell maths, seal tampering and re-seal attempts, day seals, buyer signatures, backup restore, PIN lockout, proxy addresses, translations, demo lots kept out of impact, and the full API end to end.
  - `npm run test:browser` drives Chrome from boli to sealed parchi, buyer acceptance, farmer page and verify. It also asks for the bag weight, and runs an **accessibility audit** (axe-core, WCAG 2 A/AA) on every page and app state at desktop and phone size.
- **CI:** lint, tests, the accuracy floor (90% of fields on both sets), the browser test, and a Docker build with a smoke test.
- **Security:**
  - Constant-time PIN checks with lockout.
  - Strict Content-Security-Policy (no inline scripts), `X-Frame-Options: DENY`, `nosniff`.
  - Rate limits on every route.
  - Body size limits, a path-traversal guard, and a CSV formula-injection guard.
  - Each farmer sees only their own parchi (unguessable link or seal code); the buyer link uses a separate secret token.
- **Backup:** **Download full backup** (ledger, complaints, day seals). `node scripts/restore.js backup.json` restores it only if every seal verifies with this server's key.
- **Privacy:** [PRIVACY.md](PRIVACY.md).

```
server/index.js        HTTP server and API (Node standard library only)
server/store.js        Lots, buyer acceptance, complaints, day seals, impact, CSV
server/db.js           SQLite (node:sqlite) storage, JSON fallback, one-time migration
server/seal.js         Hash-chain sealing, buyer-acceptance signatures
server/security.js     Clerk PINs, lockout, client address, rate limits, headers
server/stt.js          Server speech: Sarvam / Wispr speech-to-text, Sarvam text-to-speech
server/prices.js       Live feed, CSV import, snapshot, trends, MSP, where-to-sell
public/js/app.js       Wiring: input modes, demo, events, setup
public/js/flow.js      The voice flow (state machine), voice commands, saving
public/js/core.js      Shared state (typed with JSDoc), helpers, prices for the fair-price check
public/js/views/       One file per screen: pit (speaking), copy, bahi, bhav, bhugtan
public/js/parser.js    Numbers, keywords and names in 13 languages and scripts
public/js/ui-text.js   Clerk screen text, 13 languages in one table
public/js/lang.js      Everything BoliSaathi says aloud, 13 languages
public/js/api.js       Server calls with PIN handling
public/sw.js           Offline service worker
scripts/eval.js        Held-out and regression accuracy → docs/EVAL.md
scripts/fieldtest-report.js  Real-speech results → docs/FIELD_TEST.md
```

## Known limits

- **Not yet tested with a real clerk in a real yard.** The field-test page exists so that the first trial produces numbers.
- **Translations:** every screen (clerk, farmer, buyer, verify, day report, J-form, `/kisan`) is in 13 languages, but they were written without native-speaker review. They are kept in two tables (`ui-text.js` for the screens, `lang.js` for spoken sentences) so a reviewer can fix them in one place.
- **Feature phones:** for a farmer without a smartphone, the clerk's screen shows the parchi as a short SMS in the farmer's language (with its seal code). **Send by SMS** opens the clerk's own SMS app with it filled in. No SMS gateway is used, so nothing is sent automatically. A missed-call voice line is the next step.
- **Legal status:** rules are a reading of the linked state texts, not legal advice. The J-form printout follows the layout but does not replace the statutory form.
- **Transport cost** comes from what the farmer knows: the vehicle's fare per km ÷ its load. The starting values (₹40/km, 40 quintal) are placeholders to change.

Fonts: Plus Jakarta Sans and Mukta (SIL Open Font License, licence texts in public/fonts). QR codes: qrcode-generator (MIT, vendored). Code: MIT licence.
