import React, { useEffect } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { FastForward, SkipForward } from 'phosphor-react-native';
import type { AniSkipType } from '@/types';
import { styles } from '../player.styles';
import { getSkipLabel, getAutoSkipToast } from '../helpers';

export { getSkipLabel, getAutoSkipToast };

export interface PlayerSkipPromptProps {
  visible: boolean;
  skipType?: AniSkipType | null;
  variant?: 'skip' | 'next';
  osdVisible: boolean;
  onPress?: () => void;
}


export const PlayerSkipPrompt: React.FC<PlayerSkipPromptProps> = ({
  visible,
  skipType,
  variant = 'skip',
  osdVisible,
  onPress,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const lastSkipTypeRef = React.useRef(skipType);
  const lastVariantRef = React.useRef(variant);
  const [prevSkipType, setPrevSkipType] = React.useState<AniSkipType | null | undefined>(skipType);
  const [lastNonEmptySkipType, setLastNonEmptySkipType] = React.useState<AniSkipType | null | undefined>(skipType);
  const [lastNonEmptyVariant, setLastNonEmptyVariant] = React.useState<'skip' | 'next'>(variant);

  if (skipType !== prevSkipType) {
    setPrevSkipType(skipType);
    if (skipType) {
      setLastNonEmptySkipType(skipType);
    }
  }

  if (visible && variant !== lastNonEmptyVariant) {
    setLastNonEmptyVariant(variant);
  }

  useEffect(() => {
    if (skipType) {
      lastSkipTypeRef.current = skipType;
    }
  }, [skipType]);

  useEffect(() => {
    if (visible) {
      lastVariantRef.current = variant;
    }
  }, [visible, variant]);

  const displaySkipType = skipType || lastNonEmptySkipType;
  const displayVariant = visible ? variant : lastNonEmptyVariant;

  const opacity = useSharedValue(0);
  const translateX = useSharedValue(40);
  const bottom = useSharedValue(44);

  useEffect(() => {
    if (visible) {
      opacity.value = withTiming(1, {
        duration: 250,
        easing: Easing.out(Easing.cubic),
      });
      translateX.value = withTiming(0, {
        duration: 250,
        easing: Easing.out(Easing.cubic),
      });
    } else {
      opacity.value = withTiming(0, {
        duration: 200,
        easing: Easing.in(Easing.cubic),
      });
      translateX.value = withTiming(40, {
        duration: 200,
        easing: Easing.in(Easing.cubic),
      });
    }
  }, [visible, opacity, translateX]);

  useEffect(() => {
    bottom.value = withTiming(osdVisible ? 140 : 44, {
      duration: 200,
      easing: Easing.out(Easing.cubic),
    });
  }, [osdVisible, bottom]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: translateX.value }],
    bottom: bottom.value,
  }));

  return (
    <Animated.View
      style={[styles.skipPromptContainer, animatedStyle]}
      pointerEvents={visible ? 'auto' : 'none'}
    >
      <Pressable
        onPress={onPress}
        focusable={false}
        style={({ pressed }) => [
          styles.skipPromptPill,
          pressed && styles.skipPromptPillPressed,
        ]}
      >
        <View style={styles.skipPromptIconCircle}>
          {displayVariant === 'next' ? (
            <SkipForward size={13} color={theme.colors.background} weight="fill" />
          ) : (
            <FastForward size={13} color={theme.colors.background} weight="fill" />
          )}
        </View>
        <Text style={styles.skipPromptText}>
          {getSkipLabel(displaySkipType, displayVariant)}
        </Text>
      </Pressable>
    </Animated.View>
  );
};
