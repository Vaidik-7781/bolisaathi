# Data sources

BoliSaathi ships with real Government of India market data, so the prototype shows real prices with no setup. Everything bundled is in `server/seed/` and was built with `scripts/build-seed.js` from a data pack assembled on 27 Nov 2026.

These are **unofficial extracts** of Government of India data. They are not endorsed by the Government of India.

| File | What it holds | Origin | Licence |
|---|---|---|---|
| `prices-latest.json` | 2,921 mandi price rows (min, max, modal, ₹/quintal) for BoliSaathi's 15 crops across 28 states/UTs. Rows dated 20–26 Nov 2026; 8 outlier rows dropped | Agmarknet daily prices via data.gov.in resource `9ef84268-d588-465a-a308-a864a43d0070`, as mirrored by github.com/vivekg7/mandi (data branch, commit 02dc466) | Government Open Data Licence – India (GODL) |
| `prices-history.json` | Modal prices 12–26 Nov 2026 (14–16 and 22–24 Nov missing), used for 2-week trends | Same as above | GODL |
| `msp.json` | Minimum support prices by marketing year for 9 crops | UPAG extract via github.com/herrrickshaw/india-mandi-arrivals; kharif 2026-27 from [PIB, 13 May 2026](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2260618&reg=48&lang=2) (`scripts/msp-additions.json`); rabi 2027-28 from DD News. Source per row inside the file | GODL (presumed by publisher) and official releases |
| `markets.json` | 4,401 active entries in a market-directory extract: name, state, district, category. Only 3,078 are principal, sub or regulated yards; the rest are "other" (913), farmer-consumer (341) and private (69) markets. Addresses, emails and phone numbers removed | github.com/herrrickshaw/india-mandi-arrivals | GODL (presumed by publisher) |

## Known limits

- Prices are a **snapshot**, up to 7 days old per row. Every screen shows the price date. For daily prices, set `DATA_GOV_IN_API_KEY` (free at data.gov.in).
- The snapshot was not cross-checked against the official API.
- MSP: the app picks the running season (rabi from April, kharif from October). If a season's MSP isn't in the file yet, it shows the latest one and says so.
- Mandi coordinates are town-level and exist only for BoliSaathi's 48 curated mandis. Other markets get a distance only through their district (shown with `~`).
- 2-week trends come from a handful of data points. Large swings (over 40%) are shown on screen but not spoken.

## Not used from the pack

- Commodity translations: the pack flags known errors (for example Gujarati "wheat"). BoliSaathi uses its own reviewed crop names.
- UP monthly prices and arrivals, Gorakhpur and all-India daily samples: useful for seasonal analysis later, not needed for the current features.
- Maharashtra mandi coordinates from a third-party repo: incomplete, duplicated and of unclear licence.

## Rebuilding

```bash
node scripts/build-seed.js /path/to/mandi_data_pack
```

## State rules (`public/js/data.js`, `STATE_RULES`)

Payment deadlines and who pays commission, from the texts linked in the app:

| State | Payment | Farmer commission | Sources |
|---|---|---|---|
| Madhya Pradesh | Same day (late: 1%/day up to 5 days) | 0 | [Mandi Board](https://mpmandiboard.in/index.php/board/board-rules-regulations) |
| Punjab | Immediately after weighment (Rule 24(11)) | 0 (buyer pays, Rule 24A) | [Rules](https://indiankanoon.org/doc/18793870/) |
| Maharashtra | Same day (Rule 20(1)) | 0 (s.31(2), confirm) | [Rule 20](https://indiankanoon.org/doc/153548957/), [s.31](https://indiankanoon.org/doc/108065462/) |
| Uttar Pradesh | "Prompt"; app reminder at 24 h | 0 (s.10(2)) | [Act](https://indiankanoon.org/doc/155098737/) |
| Haryana | App reminder at 24 h (72 h after J-form was for 2024 procurement only) | Not verified | [Tribune](https://www.tribuneindia.com/news/haryana/pay-farmers-within-72-hours-of-issuance-of-j-form-haryana-chief-secretary-610781) |
| Others | App reminder at 24 h | Not verified | — |

This is a reading of the texts, not legal advice; amendments may apply.

## Crops

15 crops: wheat, paddy, soybean, onion, potato, tomato, mustard, chana, maize, cotton, tur, groundnut, bajra, moong and garlic. Bajra, moong and garlic were added after a held-out test showed common MP and Rajasthan bolis being missed. Their prices come from the same Agmarknet extract. MSP covers bajra (kharif 2026-27, ₹2,900, All India Radio) and moong (latest in the data: 2025-26). Garlic has no MSP.
