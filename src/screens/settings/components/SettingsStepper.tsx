import React from 'react';
import { View, Text, type StyleProp, type ViewStyle } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { SpatialNavigationView } from 'react-tv-space-navigation';
import { TVFocusable } from '@/components';
import { styles } from '../settings.styles';

export interface SettingsStepperItem<T extends string | number = string | number> {
  value: T;
  title: string;
  subLabel: string;
  accessibilityLabel?: string;
}

export interface SettingsStepperProps<T extends string | number = string | number> {
  steps: readonly SettingsStepperItem<T>[];
  selectedIndex: number;
  onSelect: (step: SettingsStepperItem<T>, index: number) => void;
  autoFocusFirst?: boolean;
  wrapInSpatialRow?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  keyPrefix?: string;
}

export function SettingsStepper<T extends string | number = string | number>({
  steps,
  selectedIndex,
  onSelect,
  autoFocusFirst = false,
  wrapInSpatialRow = true,
  containerStyle,
  keyPrefix = 'step',
}: SettingsStepperProps<T>): React.ReactElement {
  const { rt } = useUnistyles();
  void rt.themeName;

  const rowContent = steps.map((item, idx) => {
    const isSelected = idx === selectedIndex;
    const isPassed = idx <= selectedIndex;
    return (
      <TVFocusable
        key={`${keyPrefix}-${String(item.value)}`}
        autoFocus={Boolean(autoFocusFirst && idx === 0)}
        onSelect={() => onSelect(item, idx)}
        style={styles.stepperItemFocusable}
        focusedStyle={styles.noOuterBorderFocused}
        accessibilityLabel={item.accessibilityLabel ?? `${item.title} ${item.subLabel}`}
      >
        {({ isFocused }) => (
          <View
            style={[
              styles.stepperItemInner,
              isSelected && styles.stepperItemInnerSelected,
              isFocused && styles.buttonInnerFocused,
            ]}
          >
            <View
              style={[
                styles.stepperIndicator,
                isPassed && styles.stepperIndicatorPassed,
                isSelected && styles.stepperIndicatorSelected,
                isFocused && styles.stepperIndicatorFocused,
              ]}
            >
              {isSelected && <View style={styles.stepperIndicatorDot} />}
            </View>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={[
                styles.stepperTitle,
                isSelected && styles.stepperTitleSelected,
                isFocused && styles.textFocused,
              ]}
            >
              {item.title}
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={[
                styles.stepperSubLabel,
                isSelected && styles.stepperSubLabelSelected,
                isFocused && styles.textFocused,
              ]}
            >
              {item.subLabel}
            </Text>
          </View>
        )}
      </TVFocusable>
    );
  });

  return (
    <View style={[styles.stepperContainer, containerStyle]}>
      <View pointerEvents="none" style={styles.stepperTrackLayer}>
        {steps.map((item, idx) => (
          <View
            key={`${keyPrefix}-track-${String(item.value)}`}
            style={styles.stepperTrackSlot}
          >
            {idx < steps.length - 1 ? (
              <View style={styles.stepperTrackBackground}>
                {idx < selectedIndex ? (
                  <View style={[styles.stepperTrackFill, styles.stepperTrackFillFull]} />
                ) : null}
              </View>
            ) : null}
          </View>
        ))}
      </View>

      {wrapInSpatialRow ? (
        <SpatialNavigationView direction="horizontal" style={styles.stepperRow}>
          {rowContent}
        </SpatialNavigationView>
      ) : (
        <View style={styles.stepperRow}>{rowContent}</View>
      )}
    </View>
  );
}
