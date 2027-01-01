// Titles that share a director, producer or lead actor with the current one.
const SKIP_GENRES = [99, 10763, 10764, 10767]; // documentary, news, reality, talk
const DIRECTOR_JOBS = ["Director", "Series Director", "Creator"];
const PRODUCER_JOBS = ["Producer", "Executive Producer"];
const WEIGHT = { Director: 3, Producer: 2, Actor: 1 };

const unique = (list) => [...new Map(list.map((p) => [p.id, p])).values()];

const getKeyPeople = async ({ details, mediaType, credits, fetch }) => {
  let crew = credits.crew || [];

  // TV /credits often misses directors and producers; aggregate_credits has them.
  if (mediaType === "tv") {
    try {
      const all = await fetch(`/tv/${details.id}/aggregate_credits`);
      const jobs = (all.crew || []).flatMap((p) =>
        (p.jobs || []).map((j) => ({
          id: p.id,
          name: p.name,
          job: j.job,
          episodes: j.episode_count,
        })),
      );
      crew = [...crew, ...jobs.sort((a, b) => b.episodes - a.episodes)];
    } catch {
      /* keep the normal credits */
    }
  }

  const byJob = (job) => crew.filter((p) => p.job === job);
  const slim = ({ id, name }) => ({ id, name });

  return {
    Director: unique([
      ...(details.created_by || []),
      ...byJob("Series Director"),
      ...byJob("Director"),
    ])
      .slice(0, 2)
      .map(slim),
    Producer: unique([...byJob("Producer"), ...byJob("Executive Producer")])
      .slice(0, 2)
      .map(slim),
    Actor: (credits.cast || []).slice(0, 3).map(slim),
  };
};

const matchesRole = (role, credit) => {
  if (role === "Director") return DIRECTOR_JOBS.includes(credit.job);
  if (role === "Producer") return PRODUCER_JOBS.includes(credit.job);
  // Real parts only: no "Self" appearances or tiny cameos.
  if (/\b(self|himself|herself)\b/i.test(credit.character || "")) return false;
  if (credit.media_type === "movie") return (credit.order ?? 99) < 10;
  return (credit.episode_count ?? 0) >= 3;
};

const getRelatedByPeople = async ({ details, mediaType, credits, fetch }) => {
  const people = await getKeyPeople({ details, mediaType, credits, fetch });
  const genres = new Set((details.genres || []).map((g) => g.id));
  const found = new Map();

  const jobs = Object.entries(people).flatMap(([role, list]) =>
    list.map((person) => ({ role, person })),
  );

  const results = await Promise.all(
    jobs.map(async ({ role, person }) => {
      try {
        const data = await fetch(`/person/${person.id}/combined_credits`);
        return { role, person, list: role === "Actor" ? data.cast : data.crew };
      } catch {
        return { role, person, list: [] };
      }
    }),
  );

  results.forEach(({ role, person, list }) => {
    (list || []).forEach((credit) => {
      const format = credit.media_type;
      if (!["movie", "tv"].includes(format)) return;
      if (format === mediaType && credit.id === details.id) return;
      if (!credit.poster_path || credit.adult) return;
      if ((credit.vote_count || 0) < 20) return;
      if ((credit.genre_ids || []).some((g) => SKIP_GENRES.includes(g))) return;
      if (!matchesRole(role, credit)) return;

      const isAnime =
        credit.original_language === "ja" &&
        (credit.genre_ids || []).includes(16);
      const key = `${format}-${credit.id}`;
      const entry = found.get(key) || {
        item: { ...credit, format, media_type: isAnime ? "anime" : format },
        people: new Set(),
        score: (credit.genre_ids || []).filter((g) => genres.has(g)).length,
        reason: `${role}: ${person.name}`,
      };
      // Count each person once, even with several jobs on one title.
      if (!entry.people.has(person.id)) {
        entry.people.add(person.id);
        entry.score += WEIGHT[role];
      }
      found.set(key, entry);
    });
  });

  const ranked = [...found.values()].sort(
    (a, b) =>
      b.score - a.score ||
      (b.item.popularity || 0) - (a.item.popularity || 0),
  );

  // Best movie, show and anime first (when they exist), then the best of the rest.
  const picked = new Set(
    ["movie", "tv", "anime"]
      .map((kind) => ranked.find((e) => e.item.media_type === kind))
      .filter(Boolean),
  );
  for (const entry of ranked) {
    if (picked.size >= 5) break;
    picked.add(entry);
  }

  return {
    keyPeople: Object.fromEntries(
      Object.entries(people).map(([role, list]) => [
        role,
        list.map((p) => p.name),
      ]),
    ),
    results: ranked
      .filter((e) => picked.has(e))
      .map((e) => ({ ...e.item, reason: e.reason })),
  };
};

module.exports = { getRelatedByPeople };
