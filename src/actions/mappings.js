"use server";
import { redis } from "@/lib/rediscache";
import { AnimeInfoAnilist } from "@/lib/Anilistfunctions";
import { findSimilarTitles } from "@/lib/stringSimilarity";

async function loadConsumetAnime() {
  try {
    const mod = await import("@consumet/extensions");
    return mod?.ANIME || mod?.default?.ANIME || null;
  } catch (err) {
    return null;
  }
}

export async function getMappings(anilistId) {
  const data = await getInfo(anilistId);
  if (!data) return null;

  const ANIME = await loadConsumetAnime();
  if (!ANIME) {
    return { gogoanime: {}, zoro: {}, id: data?.id, malId: data?.idMal, title: data?.title?.romaji };
  }

  const gogores = await mapGogo(ANIME, data?.title);
  const zorores = await mapZoro(ANIME, data?.title);
  return { gogoanime: gogores, zoro: zorores, id: data?.id, malId: data?.idMal, title: data?.title?.romaji };
}

async function getInfo(id) {
  try {
    let cachedData;
    if (redis) {
      cachedData = await redis.get(`info:${id}`);
      if (!cachedData || !JSON.parse(cachedData) || JSON.parse(cachedData)?.length === 0) {
        await redis.del(`info:${id}`);
        cachedData = null;
      }
    }
    if (cachedData) {
      return JSON.parse(cachedData);
    }
    const data = await AnimeInfoAnilist(id);
    const cacheTime = data?.status === "FINISHED" ? 60 * 60 * 24 * 45 : 60 * 60 * 3;
    if (redis && data) {
      await redis.set(`info:${id}`, JSON.stringify(data), "EX", cacheTime);
    }
    return data;
  } catch (error) {
    console.error("Error fetching info: ", error);
    return null;
  }
}

async function mapGogo(ANIME, title) {
  try {
    if (!ANIME?.Gogoanime) return {};
    const gogo = new ANIME.Gogoanime();
    const eng = await gogo.search(title?.english || title?.userPreferred);
    const rom = await gogo.search(title?.romaji);
    const combined = [...(eng?.results || []), ...(rom?.results || [])];
    const uniqueResults = Array.from(new Set(combined.map((item) => JSON.stringify(item)))).map((item) =>
      JSON.parse(item)
    );
    const gogomap = findSimilarTitles(title?.romaji || title?.english || title?.userPreferred, uniqueResults);
    const gogoanime = {};
    gogomap?.forEach((obj) => {
      const match = obj.title.replace(/\(TV\)/g, "").match(/\(([^)0-9]+)\)/);
      if (match && (match[1].toLowerCase() === "uncensored" || match[1].toLowerCase() === "dub")) {
        const key = match[1].replace(/\s+/g, "-").toLowerCase();
        if (!gogoanime[key]) gogoanime[key] = obj.id;
      } else if (!gogoanime.sub) {
        gogoanime.sub = obj.id;
      }
    });
    return gogoanime;
  } catch {
    return {};
  }
}

async function mapZoro(ANIME, title) {
  try {
    if (!ANIME?.Zoro) return {};
    const hianime = new ANIME.Zoro();
    const eng = await hianime.search(title?.english || title?.romaji || title?.userPreferred);
    const zoromap = findSimilarTitles(title?.english, eng?.results);
    const zoromaprom = findSimilarTitles(title?.romaji, eng?.results);
    const uniqueCombined = [...zoromap, ...zoromaprom].reduce((acc, current) => {
      if (!acc.find((item) => item.id === current.id)) acc.push(current);
      return acc;
    }, []);
    uniqueCombined.sort((a, b) => b.similarity - a.similarity);

    const zoro = {};
    uniqueCombined.forEach((obj) => {
      const match = obj.title.replace(/\(TV\)/g, "").match(/\(([^)0-9]+)\)/);
      if (match && (match[1].toLowerCase() === "uncensored" || match[1].toLowerCase() === "dub")) {
        const key = match[1].replace(/\s+/g, "-").toLowerCase();
        if (!zoro[key]) zoro[key] = obj.id;
      } else if (!zoro.sub) {
        zoro.sub = obj.id;
      }
    });
    return zoro;
  } catch {
    return {};
  }
}