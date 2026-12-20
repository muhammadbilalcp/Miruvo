"use server";
import { redis } from "@/lib/rediscache";

export async function getRecentEpisodes() {
  try {
    let cached = null;
    if (redis) {
      cached = await redis.get("recent_anilist");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    }

    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        query: `
          query {
            Page(page: 1, perPage: 30) {
              airingSchedules(notYetAired: false, sort: TIME_DESC) {
                episode
                media {
                  id
                  title {
                    romaji
                    english
                    userPreferred
                  }
                  status
                  format
                  episodes
                  isAdult
                  coverImage {
                    extraLarge
                    large
                    color
                  }
                }
              }
            }
          }
        `,
      }),
      next: { revalidate: 300 },
    });

    if (!res.ok) return [];
    const json = await res.json();
    const schedules = json?.data?.Page?.airingSchedules || [];
    const seen = new Set();
    const mappedData = [];

    for (const entry of schedules) {
      const media = entry?.media;
      if (!media || media.isAdult || seen.has(media.id)) continue;
      seen.add(media.id);
      mappedData.push({
        id: media.id,
        latestEpisode: "",
        title: media.title,
        status: media.status,
        format: media.format,
        totalEpisodes: media.episodes,
        currentEpisode: entry.episode,
        coverImage: media.coverImage,
      });
      if (mappedData.length >= 20) break;
    }

    if (redis && mappedData.length > 0) {
      await redis.set("recent_anilist", JSON.stringify(mappedData), "EX", 60 * 15);
    }

    return mappedData;
  } catch (error) {
    console.error("Error fetching Recent Episodes:", error);
    return [];
  }
}

export const GET = async () => {
  const data = await getRecentEpisodes();
  if (data && data.length > 0) {
    return data;
  }
  return { message: "Recent Episodes not found" };
};