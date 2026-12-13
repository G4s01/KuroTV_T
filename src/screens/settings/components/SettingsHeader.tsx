import React, { useCallback } from 'react';
import { View, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { useUnistyles } from 'react-native-unistyles';
import { SpatialNavigationView } from 'react-tv-space-navigation';
import { ArrowLeft } from 'phosphor-react-native';
import { TVFocusable } from '@/components';
import { styles } from '../settings.styles';

export interface SettingsHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightAction?: React.ReactNode;
}

export const SettingsHeader: React.FC<SettingsHeaderProps> = React.memo(
  function SettingsHeader({ title, subtitle, onBack, rightAction }) {
    const router = useRouter();
    const { theme, rt } = useUnistyles();
    void rt.themeName;

    const handleBack = useCallback(() => {
      if (onBack) {
        onBack();
      } else if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/settings' as any);
      }
    }, [onBack, router]);

    return (
      <SpatialNavigationView direction="horizontal" style={styles.subPageHeader}>
        <TVFocusable
          onSelect={handleBack}
          style={styles.subPageBackBtn}
          focusedStyle={styles.noOuterBorderFocused}
          accessibilityLabel="TORNA INDIETRO"
        >
          {({ isFocused }) => (
            <View
              style={[
                styles.subPageBackBtnInner,
                isFocused && styles.buttonInnerFocused,
              ]}
            >
              <ArrowLeft
                size={20}
                weight="bold"
                color={isFocused ? theme.colors.focusRing : theme.colors.text}
              />
            </View>
          )}
        </TVFocusable>

        <View style={styles.subPageTitleBox}>
          <Text style={styles.subPageTitle} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.subPageSubtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        {rightAction ? <View style={styles.subPageRightAction}>{rightAction}</View> : null}
      </SpatialNavigationView>
    );
  },
);
