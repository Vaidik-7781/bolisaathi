# What to test on your own machine before submitting

**Automated:** `npm ci`, then:
- `npm run lint`
- `npm test` (53 tests)
- `npm run eval`
- `CHROME_PATH=<your Chrome> npm run test:browser` (includes an accessibility audit)

CI runs all of these plus a Docker build on every push.

## 1. Docker (must pass)
- [ ] `docker compose up --build` finishes, and http://localhost:3000 shows the clerk screen.
- [ ] `curl localhost:3000/healthz` prints `ok`; `curl localhost:3000/api/status` shows `"store":"sqlite"`.
- [ ] On a fresh clone in another folder, `docker compose up --build` works with no `.env`.

## 2. The core flow by voice (Chrome)
- [ ] Hold the green talk button and say: "Dheri chaudah, Ramesh Yadav, atharah quintal gehu, chhattis sau pachaas final, Balaji Traders". The read-back plays.
- [ ] Say "Nahi, rate chhattis sau saath". Only the rate changes.
- [ ] Say "Haan". The parchi turns पक्की (confirmed) and shows its seal code.
- [ ] Say a boli with "20 bori" and no weight. It asks the kilos per bag. Answer "pachaas kilo" and the weight becomes 10 quintal.
- [ ] Say a low bid ("pachchis sau" for wheat). You hear the modal-price and MSP warnings.

## 3. Buyer and farmer (two phones)
- [ ] Open **Farmer's copy** after sealing and scan the buyer QR with another phone. Tap **Accept**.
- [ ] The farmer's link now shows "खरीदार ने माना", and `/verify` says **Genuine**.
- [ ] **Print J-form** opens a filled sale bill. Add your firm name and licence number in Setup first.
- [ ] In the ledger, **Close the day** shows a day seal, and the day report prints it with signature lines.

## 3b. The rest of the day, by voice
- [ ] Say "Ramesh Yadav ka payment ho gaya, UPI se, ref 4521". The lot is marked paid with ref 4521.
- [ ] Raise a complaint from a farmer link, then say "Ramesh ki shikayat suljha di, kaante par dobara tola". It is resolved with your sentence as the note.
- [ ] Say "Ramesh ka J-form chhapo". The sale bill opens.
- [ ] Say "Aaj ka hisaab band karo". You hear the day seal.
- [ ] Say "Bhasha Tamil karo". The screen and the read-back switch to Tamil.
- [ ] On the farmer's copy, tap **Send by SMS**. Your SMS app opens with the parchi text in the farmer's language.
- [ ] In the ledger, tap **Download full backup**. Then stop the server and run `node scripts/restore.js <file> --replace`.

## 4. Phone (Android, Chrome)
- [ ] Open `/check` on the phone. Test the mic for Hindi plus your demo languages, and note which have a voice.
- [ ] Switch the read-back language to Tamil or Malayalam. The whole clerk screen changes language, with no English left unless "Also show English" is ticked in Setup.
- [ ] Turn on airplane mode after one visit. The app still opens, and a typed boli is queued and sent when you're back online.

## 5. Wispr Flow
- [ ] Choose **Wispr Flow**, download the word list, and add the names to Flow's Dictionary.
- [ ] Dictate a boli with Flow into the box. It is taken after 1.5 s.
- [ ] In `/fieldtest`, read the same 5 prompts once with **Browser mic** and once with **Wispr Flow**. The comparison table fills in.

## 6. Real accuracy (the strongest evidence you can add)
- [ ] Open `/fieldtest` on 2–3 Android phones. Get 5 or more people to read 8–10 prompts each: some quiet, some with mandi-auction noise playing from another phone.
- [ ] Download each phone's JSON and run `npm run fieldtest:report results/*.json`. Put the headline from `docs/FIELD_TEST.md` in the deck.

## 7. Public deployment (see DEPLOY.md)
- [ ] With `AGENT_PIN` set, the app asks for the PIN, and `/api/lots` without it returns 401.
- [ ] Five wrong PINs give "Too many wrong PINs" for 15 minutes.
- [ ] With `ALLOW_RESET=false`, the ledger has no reset button, and `POST /api/reset` returns 403.
