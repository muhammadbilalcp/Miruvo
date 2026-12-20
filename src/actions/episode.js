"use server";
import { CombineEpisodeMeta } from "@/utils/EpisodeFunctions";
import { redis } from "@/lib/rediscache";
import { getMappings } from "./mappings";

async function loadConsumetAnime() {
  try {
    const mod = await import("@consumet/extensions");
    return mod?.ANIME || mod?.default?.ANIME || null;
  } catch (err) {
    console.warn("Consumet unavailable in this runtime:", err?.message || err);
    return null;
  }
}

export async function fetchGogoEpisodes(id) {
  try {
    const ANIME = await loadConsumetAnime();
    if (!ANIME?.Gogoanime) return [];
    const gogo = new ANIME.Gogoanime();
    const data = await gogo.fetchAnimeInfo(id);
    return data?.episodes || [];
  } catch (error) {
    console.error("Error fetching gogoanime:", error.message);
    return [];
  }
}

export async function fetchZoroEpisodes(id) {
  try {
    const ANIME = await loadConsumetAnime();
    if (!ANIME?.Zoro) return [];
    const zoro = new ANIME.Zoro();
    const data = await zoro.fetchAnimeInfo(id);
    return data?.episodes || [];
  } catch (error) {
    console.error("Error fetching zoro:", error.message);
    return [];
  }
}

async function fetchEpisodeMeta(id) {
  try {
    if (!id) return [];
    const res = await fetch(`https://api.ani.zip/mappings?anilist_id=${id}`);
    if (!res.ok) return [];
    const data = await res.json();
    if (!data?.episodes || typeof data.episodes !== "object") return [];

    return Object.entries(data.episodes)
      .filter(([key, ep]) => /^\d+$/.test(key) || Number.isInteger(ep?.episodeNumber))
      .map(([key, ep]) => {
        const number = Number(ep?.episodeNumber || ep?.episode || key);
        return {
          ...ep,
          number,
          episode: number,
        };
      })
      .filter((ep) => Number.isFinite(ep.number) && ep.number > 0)
      .sort((a, b) => a.number - b.number);
  } catch (error) {
    console.error("Error fetching and processing meta:", error.message);
    return [];
  }
}

function buildFallbackProviderEpisodes(id, cover) {
  if (!Array.isArray(cover) || cover.length === 0) return [];
  const episodes = cover.map((ep) => {
    const num = ep.number;
    let title = `Episode ${num}`;
    if (typeof ep?.title === "object" && ep.title !== null) {
      title = ep.title.en || ep.title["x-jat"] || ep.title.ja || title;
    } else if (typeof ep?.title === "string" && ep.title.trim()) {
      title = ep.title;
    }
    const img = ep?.img || ep?.image || null;
    return {
      id: `${id}-ep-${num}`,
      episodeId: `${id}-ep-${num}`,
      number: num,
      title,
      description: ep?.overview || ep?.summary || ep?.description || "",
      img,
      image: img,
      isFiller: false,
    };
  });

  return [
    {
      episodes,
      providerId: "zoro",
      consumet: false,
      metadataOnly: true,
    },
  ];
}

const fetchAndCacheData = async (id, meta, cacheTime, refresh) => {
  let mappings = null;
  let subEpisodes = [];
  let dubEpisodes = [];
  const allepisodes = [];

  if (id) {
    mappings = await getMappings(id);
  }

  if (mappings) {
    if (mappings.gogoanime && Object.keys(mappings.gogoanime).length >= 1) {
      const subId = mappings.gogoanime.uncensored || mappings.gogoanime.sub || mappings.gogoanime.tv;
      if (subId) {
        subEpisodes = await fetchGogoEpisodes(subId);
      }
      if (mappings.gogoanime.dub) {
        dubEpisodes = await fetchGogoEpisodes(mappings.gogoanime.dub);
      }
      if (subEpisodes?.length > 0 || dubEpisodes?.length > 0) {
        allepisodes.push({
          episodes: { sub: subEpisodes, dub: dubEpisodes },
          providerId: "gogoanime",
          consumet: true,
        });
      }
    }

    if (mappings?.zoro && Object.keys(mappings.zoro).length >= 1) {
      let zoroSubs = [];
      const zoroId = mappings.zoro.uncensored || mappings.zoro.sub || mappings.zoro.tv;
      if (zoroId) {
        zoroSubs = await fetchZoroEpisodes(zoroId);
      }
      if (zoroSubs?.length > 0) {
        allepisodes.push({
          episodes: zoroSubs.map((episode) => ({
            ...episode,
            id: transformEpisodeId(episode.id),
          })),
          providerId: "zoro",
        });
      }
    }
  }

  const shouldFetchMeta = refresh || !meta;
  const cover = shouldFetchMeta ? await fetchEpisodeMeta(id) : JSON.parse(meta);

  let finalEpisodes = allepisodes;
  if (finalEpisodes.length === 0 && cover?.length > 0) {
    finalEpisodes = buildFallbackProviderEpisodes(id, cover);
  }

  if (redis) {
    if (cover?.length > 0) {
      await redis.setex(`meta:${id}`, cacheTime, JSON.stringify(cover));
    }
    if (finalEpisodes.length > 0) {
      await redis.setex(`episode:${id}`, cacheTime, JSON.stringify(finalEpisodes));
    }
  }

  if (cover?.length > 0 && finalEpisodes.length > 0 && !finalEpisodes[0]?.metadataOnly) {
    return CombineEpisodeMeta(finalEpisodes, cover);
  }
  return finalEpisodes;
};

export const getEpisodes = async (id, status, refresh = false) => {
  const cacheTime = status ? 60 * 60 * 3 : 60 * 60 * 24 * 45;
  let meta = null;
  let cached = null;

  if (redis) {
    try {
      meta = await redis.get(`meta:${id}`);
      if (meta && JSON.parse(meta)?.length === 0) {
        await redis.del(`meta:${id}`);
        meta = null;
      }
      cached = await redis.get(`episode:${id}`);
      if (cached && JSON.parse(cached)?.length === 0) {
        await redis.del(`episode:${id}`);
        cached = null;
      }
      if (refresh) {
        const refreshed = await fetchAndCacheData(id, meta, cacheTime, true);
        if (refreshed?.length > 0) return refreshed;
      }
    } catch (error) {
      console.error("Error checking Redis cache:", error.message);
    }
  }

  if (cached) {
    try {
      let cachedData = JSON.parse(cached);
      if (meta && !cachedData?.[0]?.metadataOnly) {
        cachedData = await CombineEpisodeMeta(cachedData, JSON.parse(meta));
      }
      return cachedData;
    } catch (error) {
      console.error("Error parsing cached data:", error.message);
    }
  }

  return fetchAndCacheData(id, meta, cacheTime, true);
};

function transformEpisodeId(episodeId) {
  const regex = /^([^$]*)\$episode\$([^$]*)/;
  const match = String(episodeId || "").match(regex);
  if (match && match[1] && match[2]) {
    return `${match[1]}?ep=${match[2]}`;
  }
  return episodeId;
}