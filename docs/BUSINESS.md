# Who adopts BoliSaathi, and why

This page answers the questions a judge or a mandi board will ask: who uses it, who pays, what it costs, what it depends on, and how it launches. Figures marked *(assumption)* are planning numbers to be confirmed in the first field trial; everything else comes from the data in this repo or from public sources named here.

## Users

| User | What they do with it | What they get |
|---|---|---|
| **Clerk (munshi)** | Speaks each boli; marks payments by voice | No writing from memory; mistakes caught at read-back; the day report and J-form are produced for him |
| **Commission agent (arhtiya)** | Owns the ledger; pays farmers; prints J-forms | Fewer disputes, a buyer-confirmed record, payment deadlines tracked, a day report for the board |
| **Farmer** | Receives the parchi link; hears it in their language; complains by voice | Knows the rate, weight, buyer and net amount before leaving the yard; can prove it later |
| **Buyer (trader)** | Scans the QR and accepts the lot | A record they agreed to, protection against a mis-written rate or weight |
| **Mandi board / secretary** | Signs or receives the day seal; reads the day report | Sale records that can't be quietly rewritten; late payments visible |

## How many

- **Yards.** The Agmarknet market directory extract in this repo lists **4,401 active entries, 3,078 of them principal, sub or regulated yards**. The price snapshot alone has trades from **1,325 markets in 26 states and UTs** in one week.
- **Farmers.** India has about **146 million operational holdings** (Agriculture Census 2015-16). Every one that sells in a regulated yard gets a parchi.
- **Lots.** A mid-size grain yard in peak season handles **300 to 1,000 lots a day** *(assumption, to confirm on the field visit)*. That is 300 to 1,000 slips today written from memory.
- **Coverage gap.** e-NAM links over 1,300 mandis for online trading, but most produce in those yards is still sold by open cry. BoliSaathi works on the open-cry floor, inside and outside e-NAM mandis.

## Who pays

1. **Pilot (free).** One mandi, a handful of commission agents, through a farmer producer organisation or an agricultural university's extension team. Goal: measured before-and-after numbers.
2. **Commission agents (subscription).** A per-firm monthly fee during the season *(price to be set after the pilot)*. They gain the most directly: fewer disputes, and less time on J-forms, payment tracking and day-end reconciliation.
3. **State agricultural marketing boards (licence).** Boards license agents and already set payment rules (Madhya Pradesh: same-day payment, 1% a day late fee, licence treated as cancelled after five days). A board that wants auditable sale records can license BoliSaathi per mandi and require the day seal, the way e-payment to farmers was required.
4. **FPOs** selling on behalf of members use the farmer-side features (`/kisan` price advice, verifying parchis) to check every sale.

### Why would a commission agent use it?

This is the hardest question, because some people gain from an unclear parchi. The answer has four parts:

- **The clerk's mistakes cost the agent.** A wrong rate or weight is the agent's loss or the agent's dispute. Read-back catches mistakes before the buyer leaves.
- **Buyer acceptance protects the agent.** A buyer who accepted a lot on their own phone can't later claim a different rate.
- **State rules already penalise late payment.** The payments view shows each lot's legal deadline, which keeps the agent compliant.
- **Transparency attracts farmers.** Farmers choose their agent. One who hands over a sealed parchi in the farmer's language wins sellers.

Where an agent still prefers opacity, the board route (licence condition) is the lever. That is why the day seal is designed for a mandi secretary's signature.

## What it costs to run

| Item | Cost |
|---|---|
| Clerk's device | A phone or laptop the agent already has. Chrome on Android is enough |
| Speech | On-device browser speech: no per-use cost. Wispr Flow: the clerk's own Flow plan. Server speech (Sarvam / Wispr API) is optional: about 10 seconds of audio per boli, so a 300-lot day is about 50 minutes of audio *(check the provider's current price)* |
| Read-back voice | The phone's own voices. Sarvam text-to-speech only where the phone has none, cached per sentence |
| Server | One Node process with built-in SQLite and no other services. A small VPS or a free container tier runs a mandi |
| Prices | data.gov.in Agmarknet API: free key |

## Dependencies, and what happens if one gets costly or stops

| Dependency | If it gets costly or stops working |
|---|---|
| Browser speech recognition (Chrome) | Switch to Wispr Flow mode or server speech; or type or use the number pad. Read-back still protects every number |
| Wispr Flow app / API | Phone mic and server speech still work. The Flow word list is a plain text file |
| Sarvam speech and voice | Optional. Without it: phone voices for read-back, browser recogniser for input |
| data.gov.in price feed | Bundled real snapshot (dated on screen), or import an Agmarknet CSV by hand |
| Gemini AI check | Optional. The on-device parser does the work; Gemini only double-checks |
| Hosting | Runs anywhere Docker or Node 22 runs, including a laptop at the yard. SQLite file backup plus a verified restore |
| The phone network | The app opens offline, and confirmed lots queue on the phone and seal on sync |

## Launch plan

| When | Where | What we measure |
|---|---|---|
| Dec 2026 | Field test, 5+ speakers, quiet and noisy (`/fieldtest`) | Real speech accuracy, browser mic vs Wispr Flow |
| Rabi season 2027 (wheat, chana) | 1 grain yard in Madhya Pradesh, 3–5 commission agents | Speak-to-parchi time, mistakes caught, complaints per 100 lots, payments on time, buyer acceptance, against the agents' previous season |
| Kharif season 2027 (soybean, onion) | 5 yards across MP and Maharashtra | The same, plus Marathi read-back and Lasalgaon onion lots |
| 2028 | One state marketing board | Day seal as a licence condition; records exported to the board's system or e-NAM |

## Success looks like

- **Speak to sealed parchi:** under 15 seconds, median.
- **The farmer's copy:** in their hands within 1 minute.
- **Disputes:** half of the previous season's rate per 100 lots.
- **Payments:** 95% on time by the state's rule.
- **Buyer acceptance:** 80% of lots accepted by the buyer on their own phone.

All of these are computed live in the app's impact panel and the day report, counting only spoken lots (sample and demo lots are left out).
