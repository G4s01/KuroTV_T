import { useCallback, useEffect, useRef, useState } from 'react';
import { buildYouTubeTrailerSearchUrl, openTrailerExternal } from './helpers';

const TRAILER_NOTICE_DURATION_MS = 4000;

interface ExternalNoticeState {
  url: string;
  message: string;
}

/**
 * Coordinates external link launching (Trailer, MyAnimeList, AniList) on Android TV
 * and displays a transient non-blocking notice if no YouTube app or browser can handle HTTP(S) intents.
 */
export function useDetailTrailer(
  rawTrailerUrl?: string | null,
  fallbackTitle?: string | null,
) {
  const directTrailerUrl = rawTrailerUrl?.trim() || null;
  const trailerUrl =
    directTrailerUrl ||
    (fallbackTitle?.trim() ? buildYouTubeTrailerSearchUrl(fallbackTitle.trim()) : null);
  const [noticeState, setNoticeState] = useState<ExternalNoticeState | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }
    };
  }, [trailerUrl]);

  const trailerNotice = noticeState ? noticeState.message : null;

  const openExternalWithNotice = useCallback(
    async (
      targetUrl: string | null | undefined,
      unavailableMessage = 'Nessuna app YouTube o browser disponibile per aprire il link.',
    ) => {
      const normalized = targetUrl?.trim();
      if (!normalized) return;
      setNoticeState(null);
      const result = await openTrailerExternal(normalized);
      if (!result.ok) {
        setNoticeState({
          url: normalized,
          message: unavailableMessage,
        });
        if (noticeTimerRef.current) {
          clearTimeout(noticeTimerRef.current);
        }
        noticeTimerRef.current = setTimeout(() => {
          setNoticeState(null);
          noticeTimerRef.current = null;
        }, TRAILER_NOTICE_DURATION_MS);
      }
    },
    [],
  );

  const handleOpenTrailer = useCallback(async () => {
    await openExternalWithNotice(
      trailerUrl,
      'Nessuna app YouTube o browser disponibile per aprire il trailer.',
    );
  }, [openExternalWithNotice, trailerUrl]);

  return {
    trailerUrl,
    trailerNotice,
    handleOpenTrailer,
    openExternalWithNotice,
  };
}
