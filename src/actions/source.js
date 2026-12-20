"use server";

export async function getGogoSources(id) {
  try {
    const consumetApi = process.env.CONSUMET_API || process.env.NEXT_PUBLIC_CONSUMET_API;
    if (consumetApi) {
      const res = await fetch(`${consumetApi.replace(/\/$/, "")}/anime/gogoanime/watch/${encodeURIComponent(id)}`);
      if (res.ok) {
        const data = await res.json();
        if (data?.sources?.length > 0) return data;
      }
    }

    const mod = await import("@consumet/extensions").catch(() => null);
    const ANIME = mod?.ANIME || mod?.default?.ANIME;
    if (ANIME?.Gogoanime) {
      const gogo = new ANIME.Gogoanime();
      const data = await gogo.fetchEpisodeSources(id);
      if (data?.sources?.length > 0) return data;
    }

    return { sources: [], error: "NO_STREAM_API" };
  } catch (error) {
    console.warn("Gogo source unavailable:", error?.message || error);
    return { sources: [], error: "NO_STREAM_API" };
  }
}

export async function getZoroSources(id, provider, episodeid, epnum, subtype) {
  try {
    const API = process.env.ZORO_API || process.env.ZORO_URI;
    if (API) {
      const base = API.replace(/\/$/, "");
      const res = await fetch(
        `${base}/anime/episode-srcs?id=${encodeURIComponent(episodeid)}&server=vidstreaming&category=${encodeURIComponent(subtype || "sub")}`
      );
      if (res.ok) {
        const data = await res.json();
        if (data?.sources?.length > 0) return data;
      }
    }

    return { sources: [], error: "NO_STREAM_API" };
  } catch (error) {
    console.warn("Zoro source unavailable:", error?.message || error);
    return { sources: [], error: "NO_STREAM_API" };
  }
}

export async function getAnimeSources(id, provider, epid, epnum, subtype) {
  try {
    if (!epid) {
      return { sources: [], error: "NO_STREAM_API" };
    }
    if (provider === "gogoanime") {
      return await getGogoSources(epid);
    }
    return await getZoroSources(id, provider || "zoro", epid, epnum, subtype || "sub");
  } catch (error) {
    console.warn("Error loading anime sources:", error?.message || error);
    return { sources: [], error: "NO_STREAM_API" };
  }
}
