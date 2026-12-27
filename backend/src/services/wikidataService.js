// Awards from Wikidata (free, no API key).
const ENDPOINT = "https://query.wikidata.org/sparql";

async function fetchAwards(wikidataId) {
  if (!/^Q\d+$/.test(wikidataId || "")) return { wins: [], nominations: [] };

  // P166 = award received, P1411 = nominated for, P585 = date
  const query = `
    SELECT DISTINCT ?kind ?awardLabel ?year WHERE {
      { wd:${wikidataId} p:P166 ?s . ?s ps:P166 ?award . BIND("win" AS ?kind) }
      UNION
      { wd:${wikidataId} p:P1411 ?s . ?s ps:P1411 ?award . BIND("nom" AS ?kind) }
      OPTIONAL { ?s pq:P585 ?date . BIND(YEAR(?date) AS ?year) }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    }`;

  const res = await fetch(`${ENDPOINT}?format=json&query=${encodeURIComponent(query)}`, {
    headers: {
      Accept: "application/sparql-results+json",
      "User-Agent": "WatchHub/1.0 (https://github.com/Anshsh713/WatchHub)",
    },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`Wikidata error ${res.status}`);

  const rows = (await res.json()).results.bindings.map((row) => ({
    kind: row.kind.value,
    name: row.awardLabel.value,
    year: row.year ? Number(row.year.value) : null,
  }));
  const pick = (kind) =>
    rows
      .filter((r) => r.kind === kind)
      .map(({ name, year }) => ({ name, year }))
      // Oscars first, then newest
      .sort(
        (a, b) =>
          b.name.startsWith("Academy Award") - a.name.startsWith("Academy Award") ||
          (b.year || 0) - (a.year || 0),
      );

  return { wins: pick("win"), nominations: pick("nom") };
}

module.exports = { fetchAwards };
