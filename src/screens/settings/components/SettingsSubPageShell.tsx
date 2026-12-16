import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { useUnistyles } from 'react-native-unistyles';
import { SpatialNavigationScrollView } from 'react-tv-space-navigation';
import { CheckCircle } from 'phosphor-react-native';
import { TVScreen, TVMouseScrollArea } from '@/components';
import { SettingsHeader } from './SettingsHeader';
import { styles } from '../settings.styles';

export function useSettingsFeedback(durationMs = 3000) {
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const showFeedback = useCallback(
    (msg: string) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      setFeedbackMessage(msg);
      timerRef.current = setTimeout(() => {
        setFeedbackMessage(null);
        timerRef.current = null;
      }, durationMs);
    },
    [durationMs],
  );

  return { feedbackMessage, showFeedback };
}

export interface SettingsSubPageShellProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  feedbackMessage?: string | null;
  rightAction?: React.ReactNode;
  children: React.ReactNode;
}

export const SettingsSubPageShell: React.FC<SettingsSubPageShellProps> = ({
  title,
  subtitle,
  onBack,
  feedbackMessage,
  rightAction,
  children,
}) => {
  const router = useRouter();
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const handleBack = useCallback(() => {
    if (onBack) {
      onBack();
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/settings' as any);
    }
  }, [onBack, router]);

  return (
    <TVScreen onBack={handleBack} style={styles.subPageContainer}>
      {feedbackMessage ? (
        <View pointerEvents="none" style={styles.feedbackBanner}>
          <CheckCircle size={20} color={theme.colors.success} weight="fill" />
          <Text style={styles.feedbackText}>{feedbackMessage}</Text>
        </View>
      ) : null}

      <SettingsHeader
        title={title}
        subtitle={subtitle}
        onBack={handleBack}
        rightAction={rightAction}
      />

      <TVMouseScrollArea fillContainer>
        {(scrollRef) => (
          <SpatialNavigationScrollView
            ref={scrollRef as any}
            offsetFromStart={120}
            contentContainerStyle={styles.subPageScrollContent}
          >
            {children}
          </SpatialNavigationScrollView>
        )}
      </TVMouseScrollArea>
    </TVScreen>
  );
};
