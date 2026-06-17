#!/usr/bin/env python3
"""Find local businesses without a website using the Google Places API.

Usage:
    export GOOGLE_PLACES_API_KEY=your_key_here
    python lead_finder.py --query "plumbers" --city "Austin, TX" --output leads.csv
"""
import argparse
import csv
import os
import sys
import time

import requests

TEXT_SEARCH_URL = "https://maps.googleapis.com/maps/api/place/textsearch/json"
DETAILS_URL = "https://maps.googleapis.com/maps/api/place/details/json"
DETAIL_FIELDS = "name,formatted_phone_number,formatted_address,rating,user_ratings_total,website,url"


def search_places(api_key, query, city, max_results):
    results = []
    params = {"query": f"{query} in {city}", "key": api_key}

    while True:
        resp = requests.get(TEXT_SEARCH_URL, params=params, timeout=15)
        resp.raise_for_status()
        data = resp.json()

        if data.get("status") not in ("OK", "ZERO_RESULTS"):
            raise RuntimeError(f"Places API error: {data.get('status')} - {data.get('error_message', '')}")

        results.extend(data.get("results", []))

        next_token = data.get("next_page_token")
        if not next_token or len(results) >= max_results:
            break

        # Google requires a short delay before a next_page_token becomes valid.
        time.sleep(2)
        params = {"pagetoken": next_token, "key": api_key}

    return results[:max_results]


def get_place_details(api_key, place_id):
    params = {"place_id": place_id, "fields": DETAIL_FIELDS, "key": api_key}
    resp = requests.get(DETAILS_URL, params=params, timeout=15)
    resp.raise_for_status()
    data = resp.json()

    if data.get("status") != "OK":
        return None

    return data.get("result", {})


def find_leads(api_key, query, city, max_results):
    leads = []
    places = search_places(api_key, query, city, max_results)

    for place in places:
        details = get_place_details(api_key, place["place_id"])
        if details is None:
            continue

        if details.get("website"):
            continue  # has a website, not a lead

        leads.append({
            "name": details.get("name", ""),
            "phone": details.get("formatted_phone_number", ""),
            "address": details.get("formatted_address", ""),
            "rating": details.get("rating", ""),
            "reviews": details.get("user_ratings_total", ""),
            "google_maps_url": details.get("url", ""),
        })

    return leads


def write_csv(leads, output_path):
    fieldnames = ["name", "phone", "address", "rating", "reviews", "google_maps_url"]
    with open(output_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(leads)


def main():
    parser = argparse.ArgumentParser(description="Find local business leads without a website.")
    parser.add_argument("--query", required=True, help='Business type/keyword, e.g. "plumbers"')
    parser.add_argument("--city", required=True, help='City/area, e.g. "Austin, TX"')
    parser.add_argument("--output", default="leads.csv", help="Output CSV path (default: leads.csv)")
    parser.add_argument("--max-results", type=int, default=60, help="Max businesses to scan (default: 60)")
    args = parser.parse_args()

    api_key = os.environ.get("GOOGLE_PLACES_API_KEY")
    if not api_key:
        print("Error: set the GOOGLE_PLACES_API_KEY environment variable.", file=sys.stderr)
        sys.exit(1)

    print(f"Searching for '{args.query}' in '{args.city}'...")
    leads = find_leads(api_key, args.query, args.city, args.max_results)

    write_csv(leads, args.output)
    print(f"Found {len(leads)} businesses without a website. Saved to {args.output}")


if __name__ == "__main__":
    main()
