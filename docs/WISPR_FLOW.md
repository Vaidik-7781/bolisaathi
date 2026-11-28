# Using BoliSaathi with Wispr Flow

Wispr Flow turns speech into text in any app. In **Wispr Flow** mode, the clerk dictates the boli with Flow into BoliSaathi's text box. BoliSaathi takes it 1.5 seconds after Flow stops typing, then reads it back like any other boli.

## Set up

1. Install Wispr Flow on the clerk's laptop (Mac/Windows) or Android phone, and sign in.
2. Open BoliSaathi and choose **Wispr Flow** above the speak button.
3. Click **Word list for Wispr Flow**. It downloads `bolisaathi-wispr-dictionary.txt`, which has:
   - mandi words (*dheri, boli, quintal, bori, hammali, arhtiya*)
   - Hindi number words
   - all 15 crops in their spoken forms
   - the mandi names
   - every buyer and farmer already in this ledger
4. In Wispr Flow, open **Dictionary** and add those words, especially the buyers' and farmers' names. Flow then spells them the way the ledger does, so the names match without fuzzy guessing.
5. Optional: make Flow **snippets** for phrases the clerk says all day, for example a buyer's full firm name.

## Keep it current

Tap **Word list for Wispr Flow** after each day. The button shows how many new buyers and farmers have appeared since your last download. It downloads the full list and copies just the new names, ready to paste into Flow's Dictionary.

## Beyond the boli

In Wispr Flow mode, everything the clerk says works through Flow, not just the boli:
- voice commands ("Ramesh ka payment ho gaya, UPI se, ref 4521", "aaj ka hisaab band karo", "bhasha Tamil karo")
- payment references and complaint resolutions, which are free-text fields made for dictation

## Measuring it

- **The impact panel** in the ledger splits results by way of speaking (phone mic, Wispr Flow, server speech): median seconds to a sealed parchi, and fixes per lot.
- **`/fieldtest`** runs the same prompts with the browser mic and with Wispr Flow and reports, for each: whole bolis right, fields right, names right, rates right. `npm run fieldtest:report` puts that comparison in docs/FIELD_TEST.md.

## In the yard

- Hold the Flow key (or the Android Flow bubble), speak the whole boli in any language mix, and let go.
- On Android, the Flow bubble needs a normal, **empty** text box. BoliSaathi clears it after each boli.
- Download the word list again every few days: it grows with the ledger.

## Wispr Flow API (server side)

With an approved organisation key (`WISPR_API_KEY`), the **Indian speech** mode can send recordings to the Wispr API instead of Sarvam. The request follows Wispr's published shape (base64 16 kHz WAV, language list, dictionary context with the same mandi words), but it has **not been run against a live account**. Check the field names against your account's documentation before relying on it.
