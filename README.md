# Local Business Lead Finder

Finds local businesses in a given city that don't have a website listed on
Google Maps, and exports their contact info to a CSV for cold outreach.

Uses the official [Google Places API](https://developers.google.com/maps/documentation/places/web-service/overview)
(Text Search + Place Details) — no scraping involved.

## Setup

1. Create a Google Cloud project and enable the **Places API**:
   https://console.cloud.google.com/google/maps-apis/credentials
2. Copy `.env.example` to `.env` and add your API key, or export it directly:
   ```bash
   export GOOGLE_PLACES_API_KEY=your_key_here
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

## Usage

```bash
python lead_finder.py --query "plumbers" --city "Austin, TX" --output leads.csv
```

Options:
- `--query` — business type/keyword (e.g. `"coffee shops"`)
- `--city` — city or area to search (e.g. `"Denver, CO"`)
- `--output` — output CSV path (default: `leads.csv`)
- `--max-results` — max businesses to scan (default: 60)

Output CSV columns: `name, phone, address, rating, reviews, google_maps_url`.

## Notes

- Places API has a free monthly usage credit; check current pricing at
  https://mapsplatform.google.com/pricing/ before running large searches.
- A business is flagged as a lead if Google Places has no `website` field
  on record for it. This can include businesses whose only web presence
  is a social media page, since Places typically doesn't list those as
  a "website" either.
