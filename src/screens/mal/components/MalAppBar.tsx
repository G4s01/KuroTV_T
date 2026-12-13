import React from 'react';
import { Text, View } from 'react-native';
import { ArrowsClockwise, CloudArrowUp, Gear } from 'phosphor-react-native';
import { SpatialNavigationView } from 'react-tv-space-navigation';
import { useUnistyles } from 'react-native-unistyles';
import { MalIcon, TVBadge, TVButton } from '@/components';
import { formatMalSyncTime } from '../helpers';
import { malStyles } from '../mal.styles';

interface MalAppBarProps {
  username?: string | null;
  profileName?: string | null;
  lastSyncAt?: number | null;
  pendingCount: number;
  isRefreshing: boolean;
  isSyncing: boolean;
  onSyncPress: () => void;
  onRefreshPress: () => void;
  onSettingsPress: () => void;
}

export const MalAppBar: React.FC<MalAppBarProps> = ({
  username,
  profileName,
  lastSyncAt,
  pendingCount,
  isRefreshing,
  isSyncing,
  onSyncPress,
  onRefreshPress,
  onSettingsPress,
}) => {
  const { theme } = useUnistyles();

  const identityLabel = username ? `@${username.toUpperCase()}` : 'ACCOUNT CONNESSO';
  const scopeLabel = profileName ? ` • ${profileName.toUpperCase()}` : '';
  const syncTimeLabel = ` • AGGIORNATO: ${formatMalSyncTime(lastSyncAt)}`;

  return (
    <View style={malStyles.appBar}>
      <View style={malStyles.appBarLeft}>
        <View style={malStyles.appBarIconBadge}>
          <MalIcon size={28} />
        </View>
        <View style={malStyles.appBarTitleBlock}>
          <View style={malStyles.appBarTitleRow}>
            <Text style={malStyles.appBarTitle} numberOfLines={1}>
              MYANIMELIST
            </Text>
            {pendingCount > 0 && (
              <TVBadge label={`CODA: ${pendingCount}`} variant="warning" size="sm" />
            )}
          </View>
          <Text style={malStyles.appBarSubtitle} numberOfLines={1}>
            {`${identityLabel}${scopeLabel}${syncTimeLabel}`}
          </Text>
        </View>
      </View>

      <SpatialNavigationView direction="horizontal" style={malStyles.appBarActionsRow}>
        <TVButton
          variant="primary"
          size="sm"
          label={
            isSyncing
              ? 'CALCOLO...'
              : pendingCount > 0
                ? `SINCRONIZZA (${pendingCount})`
                : 'SINCRONIZZA'
          }
          icon={
            <CloudArrowUp
              size={16}
              color={theme.colors.textOnPrimary}
              weight="bold"
            />
          }
          disabled={isSyncing}
          onSelect={onSyncPress}
        />
        <TVButton
          variant="secondary"
          size="sm"
          label={isRefreshing ? 'AGGIORNO...' : 'AGGIORNA'}
          icon={
            <ArrowsClockwise
              size={16}
              color={theme.colors.text}
              weight="bold"
            />
          }
          disabled={isRefreshing}
          onSelect={onRefreshPress}
        />
        <TVButton
          variant="secondary"
          size="sm"
          label="IMPOSTAZIONI"
          icon={<Gear size={16} color={theme.colors.text} weight="bold" />}
          onSelect={onSettingsPress}
        />
      </SpatialNavigationView>
    </View>
  );
};
