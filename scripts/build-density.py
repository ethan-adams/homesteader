#!/usr/bin/env python3
"""Rebuild the population density (Privacy) values from Census files.

Density is 2020 population divided by land area in square miles, per county.

Sources (downloaded once into .cache/census/, which git ignores):
  - 2020 population for the 50 states and DC: the April 1, 2020 estimates
    base (ESTIMATESBASE2020) from the Census Bureau's Vintage 2021 county file.
  - 2020 population for Puerto Rico: the 2020 Census redistricting file
    (P1 total population). The county estimates file has no Puerto Rico.
  - Land area: the 2020 Gazetteer county file (ALAND_SQMI).

The map's boundaries use 2010 county codes, so a few 2020 codes are mapped
back to them (see RENAMED, SPLIT and MERGED below). Every key that still
doesn't join is printed.

Run from the repo root (Python 3.9+, standard library only):
    python3 scripts/build-density.py
It rewrites the population_density values in src/lib/data/realCountyData.ts.
"""

import csv
import io
import json
import re
import sys
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache" / "census"
DATA_FILE = ROOT / "src" / "lib" / "data" / "realCountyData.ts"
GEOJSON = ROOT / "public" / "geojson-counties-fips.json"

POP_URL = "https://www2.census.gov/programs-surveys/popest/datasets/2020-2021/counties/totals/co-est2021-alldata.csv"
PR_URL = "https://www2.census.gov/programs-surveys/decennial/2020/data/01-Redistricting_File--PL_94-171/Puerto_Rico/pr2020.pl.zip"
GAZ_URL = "https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2020_Gazetteer/2020_Gaz_counties_national.zip"

# 2020 code -> the 2010 code the map still uses (same area, new name and code).
RENAMED = {
    "46102": "46113",  # Oglala Lakota County, SD (was Shannon County, 2015)
    "02158": "02270",  # Kusilvak Census Area, AK (was Wade Hampton, 2015)
}
# 2010 code -> the 2020 codes it split into (2019). Population and land add up.
SPLIT = {
    "02261": ["02063", "02066"],  # Valdez-Cordova -> Chugach + Copper River, AK
}
# 2010 code that no longer exists -> the 2020 county that absorbed it. The
# map keeps both shapes, so both get the merged county's density.
MERGED = {
    "51515": "51019",  # Bedford city joined Bedford County, VA (2013)
}


def fetch(url: str) -> bytes:
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / url.rsplit("/", 1)[-1]
    if not path.exists():
        print(f"downloading {url}")
        req = urllib.request.Request(url, headers={"User-Agent": "homesteader-data-build"})
        with urllib.request.urlopen(req, timeout=120) as resp:
            path.write_bytes(resp.read())
    return path.read_bytes()


def load_population() -> dict:
    pop = {}
    text = fetch(POP_URL).decode("latin-1")
    for row in csv.DictReader(io.StringIO(text)):
        if row["SUMLEV"] == "050":
            pop[row["STATE"] + row["COUNTY"]] = int(row["ESTIMATESBASE2020"])

    # Puerto Rico: county-level (SUMLEV 050) rows from the redistricting file.
    with zipfile.ZipFile(io.BytesIO(fetch(PR_URL))) as z:
        geo = z.read("prgeo2020.pl").decode("latin-1").splitlines()
        seg = z.read("pr000012020.pl").decode("latin-1").splitlines()
    total_by_logrec = {}
    for line in seg:
        f = line.split("|")
        total_by_logrec[f[4]] = int(f[5])  # LOGRECNO, P0010001
    for line in geo:
        f = line.split("|")
        sumlev, geocomp, logrec, state, county = f[2], f[4], f[7], f[12], f[14]
        if sumlev == "050" and geocomp == "00":
            pop[state + county] = total_by_logrec[logrec]
    return pop


def load_land_area() -> dict:
    with zipfile.ZipFile(io.BytesIO(fetch(GAZ_URL))) as z:
        text = z.read("2020_Gaz_counties_national.txt").decode("latin-1")
    reader = csv.DictReader(io.StringIO(text), delimiter="\t")
    reader.fieldnames = [name.strip() for name in reader.fieldnames]
    return {row["GEOID"]: float(row["ALAND_SQMI"]) for row in reader}


def main() -> int:
    pop = load_population()
    land = load_land_area()
    source_keys = set(pop) & set(land)
    for key in sorted(set(pop) ^ set(land)):
        print(f"warning: {key} is in only one Census file, skipped")

    geo = json.loads(GEOJSON.read_text())
    map_keys = {f["properties"]["STATE"] + f["properties"]["COUNTY"] for f in geo["features"]}

    density = {}
    used = set()
    for key in map_keys:
        if key in SPLIT:
            parts = SPLIT[key]
            if all(p in source_keys for p in parts):
                density[key] = sum(pop[p] for p in parts) / sum(land[p] for p in parts)
                used.update(parts)
        elif key in MERGED:
            src = MERGED[key]
            if src in source_keys:
                density[key] = pop[src] / land[src]
        elif key in source_keys:
            density[key] = pop[key] / land[key]
            used.add(key)
    for new, old in RENAMED.items():
        if old in map_keys and new in source_keys:
            density[old] = pop[new] / land[new]
            used.add(new)

    unmatched_map = sorted(map_keys - set(density))
    unused_source = sorted(source_keys - used)
    direct = len([k for k in density if k in source_keys])
    print("\nmatch report")
    print(f"  map counties:              {len(map_keys)}")
    print(f"  Census counties:           {len(source_keys)}")
    print(f"  joined on the same code:   {direct}")
    print(f"  joined through a mapping:  {len(density) - direct}"
          f"  ({', '.join(sorted(k for k in density if k not in source_keys))})")
    print(f"  map counties with no data: {len(unmatched_map)}  {unmatched_map}")
    print(f"  Census counties not used:  {len(unused_source)}  {unused_source}")
    print(f"  match rate:                {len(density) / len(map_keys):.2%}")

    for key, name in [("36061", "New York County, NY"), ("06037", "Los Angeles County, CA"),
                      ("02290", "Yukon-Koyukuk, AK"), ("01001", "Autauga County, AL")]:
        if key in density:
            print(f"  check {name}: {density[key]:,.2f} people per sq mi")

    source = DATA_FILE.read_text()
    replaced = 0

    def swap(match: re.Match) -> str:
        nonlocal replaced
        key = match.group(2)
        if key not in density:
            return match.group(0)
        replaced += 1
        return f"{match.group(1)}{round(density[key], 2)}"

    pattern = re.compile(r'("fipsCode": "(\d{5})"[^}]*?"population_density": )[\d.]+')
    updated = pattern.sub(swap, source)
    DATA_FILE.write_text(updated)
    print(f"\nupdated population_density for {replaced} counties in {DATA_FILE.relative_to(ROOT)}")
    return 0 if not unmatched_map else 1


if __name__ == "__main__":
    sys.exit(main())
