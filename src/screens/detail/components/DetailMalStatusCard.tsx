import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { BookmarkSimple, CheckCircle, Play } from 'phosphor-react-native';
import { MalIcon } from '@/components';
import {
  AppStorage,
  MalAuthService,
  MalClient,
  addMalDataListener,
  findEntryInMalListCache,
  type MalAnimeListEntry,
} from '@/services';
import { formatMalStatusCardLabel, isTrackedMalStatus } from '../helpers';
import { styles } from '../detail.styles';

export { formatMalStatusCardLabel, isTrackedMalStatus };

export interface DetailMalStatusCardProps {
  malId?: number | null;
}

/**
 * Displays the user's current MyAnimeList status card below the synopsis
 * when MAL is connected and the anime belongs to a tracked list.
 * Renders nothing otherwise.
 */
export const DetailMalStatusCard: React.FC<DetailMalStatusCardProps> = React.memo(
  function DetailMalStatusCard({ malId }) {
    const { theme, rt } = useUnistyles();
    void rt.themeName;

    const hasValidMalId =
      typeof malId === 'number' && Number.isFinite(malId) && malId > 0;

    const [isConnected, setIsConnected] = useState(() =>
      MalAuthService.isConnected(),
    );
    const [entry, setEntry] = useState<MalAnimeListEntry | null>(() => {
      if (!hasValidMalId || !MalAuthService.isConnected()) return null;
      const cached = findEntryInMalListCache(malId);
      return cached && isTrackedMalStatus(cached.status) ? cached : null;
    });

    useEffect(() => {
      const syncLocalState = () => {
        const connected = MalAuthService.isConnected();
        setIsConnected(connected);
        if (connected && hasValidMalId) {
          const cached = findEntryInMalListCache(malId);
          setEntry(cached && isTrackedMalStatus(cached.status) ? cached : null);
        } else {
          setEntry(null);
        }
      };

      syncLocalState();
      const unsubAuth = MalAuthService.addAuthListener(syncLocalState);
      const unsubData = addMalDataListener(syncLocalState);
      const unsubStorage = AppStorage.addStorageListener(syncLocalState);

      return () => {
        unsubAuth();
        unsubData();
        unsubStorage();
      };
    }, [hasValidMalId, malId]);

    useEffect(() => {
      if (!isConnected || !hasValidMalId) return;
      let cancelled = false;

      MalClient.getAnimeUserStatus(malId)
        .then((res) => {
          if (cancelled) return;
          if (res.listEntry && isTrackedMalStatus(res.listEntry.status)) {
            setEntry(res.listEntry);
          } else {
            setEntry(null);
          }
        })
        .catch(() => {});

      return () => {
        cancelled = true;
      };
    }, [isConnected, hasValidMalId, malId]);

    const label = isConnected ? formatMalStatusCardLabel(entry) : null;
    if (!hasValidMalId || !isConnected || !entry || !label) {
      return null;
    }

    return (
      <View
        style={styles.malStatusCard}
        accessibilityRole="text"
        accessibilityLabel={label}
      >
        <View style={styles.malStatusLeft}>
          <MalIcon size={18} />
          <Text style={styles.malStatusText} numberOfLines={1}>
            {label}
          </Text>
        </View>

        {entry.status === 'completed' ? (
          <CheckCircle size={16} color={theme.colors.primary} weight="fill" />
        ) : entry.status === 'watching' ? (
          <Play size={14} color={theme.colors.primary} weight="fill" />
        ) : (
          <BookmarkSimple size={15} color={theme.colors.primary} weight="fill" />
        )}
      </View>
    );
  },
);
