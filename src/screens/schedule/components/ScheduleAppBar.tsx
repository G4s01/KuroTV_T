import React from "react";
import { View, Text, ActivityIndicator } from "react-native";
import { useUnistyles } from "react-native-unistyles";
import { SpatialNavigationView } from "react-tv-space-navigation";
import { ArrowLeft, ArrowsClockwise, Calendar } from "phosphor-react-native";
import { TVFocusable } from "@/components";
import { scheduleStyles as styles } from "../schedule.styles";

export interface ScheduleAppBarProps {
  weekLabel?: string;
  isRefetching: boolean;
  onBack: () => void;
  onRefresh: () => void;
}

export const ScheduleAppBar: React.FC<ScheduleAppBarProps> = ({
  weekLabel,
  isRefetching,
  onBack,
  onRefresh,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  return (
    <View style={styles.appBar}>
      <View style={styles.appBarInner}>
        <SpatialNavigationView direction="horizontal" style={styles.appBarRow}>
          <TVFocusable
            onSelect={onBack}
            style={styles.backBtnFocusable}
            focusedStyle={styles.noOuterBorderFocused}
            accessibilityLabel="TORNA INDIETRO"
          >
            {({ isFocused }) => (
              <View
                style={[styles.iconCircle, isFocused && styles.iconCircleFocused]}
              >
                <ArrowLeft
                  size={18}
                  color={theme.colors.text}
                  weight="bold"
                />
              </View>
            )}
          </TVFocusable>

          <View style={styles.headerTitleBlock}>
            <View style={styles.titleRow}>
              <Calendar size={16} color={theme.colors.primary} weight="fill" />
              <Text style={styles.appBarTitle} numberOfLines={1}>
                PALINSESTO
              </Text>
            </View>
            {weekLabel ? (
              <Text
                style={styles.weekSubtitle}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {weekLabel}
              </Text>
            ) : null}
          </View>

          <TVFocusable
            onSelect={onRefresh}
            style={styles.refreshBtnFocusable}
            focusedStyle={styles.noOuterBorderFocused}
            accessibilityLabel="AGGIORNA PALINSESTO"
          >
            {({ isFocused }) => (
              <View
                style={[
                  styles.refreshBtnInner,
                  isFocused && styles.refreshBtnInnerFocused,
                ]}
              >
                {isRefetching ? (
                  <ActivityIndicator size="small" color={theme.colors.primary} />
                ) : (
                  <ArrowsClockwise
                    size={15}
                    color={
                      isFocused
                        ? theme.colors.primary
                        : theme.colors.textSecondary
                    }
                    weight="bold"
                  />
                )}
                <Text
                  style={[
                    styles.refreshBtnText,
                    isFocused && styles.refreshBtnTextFocused,
                  ]}
                  numberOfLines={1}
                >
                  {isRefetching ? "AGGIORNO" : "AGGIORNA"}
                </Text>
              </View>
            )}
          </TVFocusable>
        </SpatialNavigationView>
      </View>
    </View>
  );
};
