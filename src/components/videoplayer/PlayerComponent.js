"use client";
import React, { useEffect, useState } from "react";
import { getAnimeSources } from "@/actions/source";
import PlayerEpisodeList from "./PlayerEpisodeList";
import Player from "./VidstackPlayer/player";
import { Spinner } from "@vidstack/react";
import { toast } from "sonner";
import { useTitle, useNowPlaying, useDataInfo } from "../../lib/store";
import { useStore } from "zustand";
import { useFirebaseAuth } from "@/components/auth/FirebaseAuthProvider";

function PlayerComponent({ id, epId, provider, epNum, subdub, data, session, savedep }) {
  const animetitle = useStore(useTitle, (state) => state.animetitle);
  const { user: firebaseUser } = useFirebaseAuth();
  const [episodeData, setepisodeData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [groupedEp, setGroupedEp] = useState(null);
  const [src, setSrc] = useState(null);
  const [subtitles, setSubtitles] = useState([]);
  const [thumbnails, setThumbnails] = useState([]);
  const [skiptimes, setSkipTimes] = useState([]);
  const [error, setError] = useState(false);
  const [errorType, setErrorType] = useState(null);
  const [showTrailer, setShowTrailer] = useState(false);

  const trailerId = data?.trailer?.id;

  useEffect(() => {
    useDataInfo.setState({ dataInfo: data });
    let cancelled = false;

    const fetchSources = async () => {
      setError(false);
      setErrorType(null);
      setShowTrailer(false);
      setSrc(null);
      setLoading(true);

      try {
        const response = await getAnimeSources(id, provider, epId, epNum, subdub);
        if (cancelled) return;

        const sourcesList = response?.sources || [];
        const pickedSource =
          sourcesList.find((i) => i.quality === "default" || i.quality === "auto")?.url ||
          sourcesList.find((i) => i.quality === "1080p")?.url ||
          sourcesList.find((i) => i.type === "hls")?.url ||
          sourcesList[0]?.url ||
          null;

        if (!pickedSource) {
          setError(true);
          setErrorType(response?.error || "NO_STREAM_API");
          useNowPlaying.setState({
            nowPlaying: {
              download: null,
              skiptimes: [],
              epId: epId || null,
              provider: provider || null,
              epNum: epNum || null,
              subtype: subdub || null,
            },
          });
          setLoading(false);
          return;
        }

        setSrc(pickedSource);
        const download = response?.download;

        const subtitlesArray = response?.tracks || response?.subtitles || [];
        const reFormSubtitles = subtitlesArray.map((i) => ({
          src: i?.file || i?.url,
          label: i?.label || i?.lang,
          kind: i?.kind || (i?.lang === "Thumbnails" ? "thumbnails" : "subtitles"),
          default: i?.default || i?.lang === "English",
        }));

        setSubtitles(reFormSubtitles.filter((s) => s.kind !== "thumbnails" && s.src));
        setThumbnails(reFormSubtitles.filter((s) => s.kind === "thumbnails" && s.src));

        let skiptime = [];
        if (data?.idMal && epNum) {
          try {
            const skipResponse = await fetch(
              `https://api.aniskip.com/v2/skip-times/${data.idMal}/${parseInt(epNum, 10)}?types[]=ed&types[]=mixed-ed&types[]=mixed-op&types[]=op&types[]=recap&episodeLength=`
            );
            if (skipResponse.ok) {
              const skipData = await skipResponse.json();
              const op = skipData?.results?.find((item) => item.skipType === "op") || null;
              const ed = skipData?.results?.find((item) => item.skipType === "ed") || null;
              const episodeLength = skipData?.results?.find((item) => item.episodeLength)?.episodeLength || 0;

              if (op?.interval) {
                skiptime.push({
                  startTime: op.interval.startTime ?? 0,
                  endTime: op.interval.endTime ?? 0,
                  text: "Opening",
                });
              }
              if (ed?.interval) {
                skiptime.push({
                  startTime: ed.interval.startTime ?? 0,
                  endTime: ed.interval.endTime ?? 0,
                  text: "Ending",
                });
              } else if (op?.interval?.endTime) {
                skiptime.push({
                  startTime: op.interval.endTime,
                  endTime: episodeLength,
                  text: "",
                });
              }
            }
          } catch {
            // Skip-times are optional; never block playback if unavailable
          }
        }

        if (cancelled) return;

        useNowPlaying.setState({
          nowPlaying: {
            download: download || null,
            skiptimes: skiptime,
            epId: epId || null,
            provider: provider || null,
            epNum: epNum || null,
            subtype: subdub || null,
          },
        });
        setSkipTimes(skiptime);
        setLoading(false);
      } catch (err) {
        if (cancelled) return;
        console.error("Error fetching sources:", err);
        toast.error("Failed to load episode stream.");
        setError(true);
        setErrorType("NO_STREAM_API");
        setLoading(false);
      }
    };

    fetchSources();
    return () => {
      cancelled = true;
    };
  }, [id, provider, epId, epNum, subdub, data]);

  useEffect(() => {
    if (episodeData) {
      const previousep = episodeData?.find((i) => i.number === parseInt(epNum, 10) - 1);
      const nextep = episodeData?.find((i) => i.number === parseInt(epNum, 10) + 1);
      const currentep = episodeData?.find((i) => i.number === parseInt(epNum, 10));
      setGroupedEp({ previousep, currentep, nextep });
    }
  }, [episodeData, epId, provider, epNum, subdub]);

  return (
    <div className="xl:w-[99%]">
      <div>
        <div className="mb-2">
          {!loading && !error && src ? (
            <div className="h-full w-full aspect-video overflow-hidden">
              <Player
                dataInfo={data}
                id={id}
                groupedEp={groupedEp}
                session={session}
                savedep={savedep}
                src={src}
                subtitles={subtitles}
                thumbnails={thumbnails}
                skiptimes={skiptimes}
              />
            </div>
          ) : !loading && showTrailer && trailerId ? (
            <div className="relative w-full aspect-video overflow-hidden rounded-[8px] border border-white/10 bg-black">
              <iframe
                title={`${data?.title?.english || data?.title?.romaji || "Anime"} Trailer`}
                className="w-full h-full"
                src={`https://www.youtube.com/embed/${trailerId}?autoplay=1&rel=0`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : (
            <div className="h-full w-full rounded-[8px] relative flex items-center justify-center aspect-video border border-solid border-white border-opacity-10 bg-[#0d0d10]">
              {!loading && error ? (
                <div className="text-sm sm:text-base px-6 py-6 flex flex-col items-center text-center max-w-lg gap-3">
                  <p className="text-lg sm:text-xl font-semibold text-white">
                    {errorType === "NO_STREAM_API"
                      ? "Streaming server not connected"
                      : "Failed to load episode"}
                  </p>
                  <p className="text-zinc-400 text-sm leading-relaxed">
                    {firebaseUser ? (
                      <>
                        You&apos;re signed in as{" "}
                        <span className="text-white font-medium">
                          {firebaseUser.displayName || firebaseUser.email}
                        </span>
                        —your account is unlocked.{" "}
                      </>
                    ) : null}
                    The original built-in video providers from the imported repo (
                    <code className="text-zinc-300">anify.eltik.cc</code> and Gogoanime) are offline, so full
                    episode video requires setting <code className="text-zinc-300">ZORO_API</code> (or{" "}
                    <code className="text-zinc-300">CONSUMET_API</code>) in your deployment environment variables.
                  </p>
                  {trailerId && (
                    <button
                      type="button"
                      onClick={() => setShowTrailer(true)}
                      className="mt-1 px-4 py-2 rounded-lg bg-[#CA1313] hover:bg-[#b01010] text-white text-sm font-semibold transition-colors"
                    >
                      Watch Official Trailer
                    </button>
                  )}
                </div>
              ) : (
                <div className="pointer-events-none absolute inset-0 z-50 flex h-full w-full items-center justify-center">
                  <Spinner.Root className="text-white animate-spin opacity-100" size={84}>
                    <Spinner.Track className="opacity-25" width={8} />
                    <Spinner.TrackFill className="opacity-75" width={8} />
                  </Spinner.Root>
                </div>
              )}
            </div>
          )}
        </div>
        <div className="my-[9px] mx-2 sm:mx-1 px-1 lg:px-0">
          <h2 className="text-[20px]">{data?.title?.[animetitle] || data?.title?.romaji}</h2>
          <h2 className="text-[16px] text-[#ffffffb2]">{` EPISODE ${epNum || 1} `}</h2>
        </div>
      </div>
      <div className="w-[98%] mx-auto lg:w-full">
        <PlayerEpisodeList
          id={id}
          data={data}
          setwatchepdata={setepisodeData}
          onprovider={provider || "zoro"}
          epnum={epNum || 1}
        />
      </div>
    </div>
  );
}

export default PlayerComponent;
