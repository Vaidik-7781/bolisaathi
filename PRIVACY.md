# Privacy

What BoliSaathi stores, where speech goes, and who can see what.

## Stored on the server (`data/`, SQLite)

- **Each lot:**
  - the sale terms (lot, farmer name, crop, weight, rate, buyer)
  - deductions and payment status
  - the clerk's name (from their PIN)
  - the transcript of what was said
  - the time it was sold and received
  - the seal
  - simple timings (seconds from speaking to confirming, number of corrections)
- **Complaints** raised by farmers or buyers, with their text.
- **Day seals.**
- **Not stored:**
  - no audio, ever: recordings sent for server speech are transcribed and dropped
  - no phone numbers, addresses or ID numbers

## Speech

- **Phone mic mode:** the browser's speech recognition (Chrome/Edge) sends audio to the browser maker's speech service. This is how the browser works, and BoliSaathi doesn't receive the audio.
- **Indian speech mode:** audio goes to the BoliSaathi server, then to Sarvam or the Wispr API (whichever key is set), and only the text comes back.
- **Read-back:** spoken by the phone. If the phone has no voice for the language and `SARVAM_API_KEY` is set, the text of the sentence is sent to Sarvam to be spoken.
- **Wispr Flow mode:** the Wispr Flow app handles audio under Wispr's own terms. BoliSaathi only sees the typed text.

## Who can see what

| Who | Sees |
|---|---|
| Commission agent and clerks (PIN) | The whole ledger, complaints and exports |
| A farmer with their parchi link or seal code | That one lot only: terms, deductions, payment status |
| The buyer with their private QR link | That one lot, and can accept or dispute it once |
| Anyone with a seal code | Whether that parchi is genuine, and its terms |

Links use random IDs. The buyer link adds a separate secret token. Codes can't be listed or searched.

## On the clerk's phone

Settings (mandi, language, firm name), lots waiting to sync, and field-test results stay in the browser's storage until sent or cleared. The PIN is kept only for the browser session.

## Retention

Nothing is deleted automatically: the ledger is the commission agent's business record. "Reset sample data" (turned off on public servers) wipes everything.
