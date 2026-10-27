import React from "react";
import { View, Text } from "react-native";
import { useUnistyles } from "react-native-unistyles";
import { SpatialNavigationView } from "react-tv-space-navigation";
import { MagnifyingGlass } from "phosphor-react-native";
import { TVFocusable } from "@/components";
import { styles } from "../settings.styles";
import type { SearchMode } from "@/services";

export const searchModeSteps: {
  mode: SearchMode;
  title: string;
  subLabel: string;
}[] = [
  { mode: "auto", title: "AUTOMATICA", subLabel: "TEMPO REALE" },
  { mode: "manual", title: "MANUALE", subLabel: "TASTO CERCA" },
];

export const searchMinCharsSteps: {
  chars: number;
  title: string;
  subLabel: string;
}[] = [
  { chars: 1, title: "1", subLabel: "LETTERA" },
  { chars: 2, title: "2", subLabel: "LETTERE" },
  { chars: 3, title: "3", subLabel: "CONSIGLIATO" },
  { chars: 4, title: "4", subLabel: "LETTERE" },
  { chars: 5, title: "5", subLabel: "LETTERE" },
];

export const searchDebounceSteps: {
  ms: number;
  title: string;
  subLabel: string;
}[] = [
  { ms: 250, title: "250 MS", subLabel: "ISTANTANEO" },
  { ms: 500, title: "500 MS", subLabel: "VELOCE" },
  { ms: 750, title: "750 MS", subLabel: "BILANCIATO" },
  { ms: 1000, title: "1000 MS", subLabel: "STANDARD" },
  { ms: 1250, title: "1250 MS", subLabel: "RELAX" },
  { ms: 1500, title: "1500 MS", subLabel: "TV LENTE" },
];

export interface SearchSectionProps {
  searchMode?: SearchMode;
  searchMinChars?: number;
  searchDebounceMs?: number;
  onSelectSearchMode: (mode: SearchMode) => void;
  onSelectSearchMinChars: (chars: number) => void;
  onSelectSearchDebounce: (ms: number) => void;
}

export const SearchSection: React.FC<SearchSectionProps> = ({
  searchMode = "auto",
  searchMinChars = 3,
  searchDebounceMs = 800,
  onSelectSearchMode,
  onSelectSearchMinChars,
  onSelectSearchDebounce,
}) => {
  const { theme } = useUnistyles();

  const selectedModeIndex = searchMode === "manual" ? 1 : 0;

  const selectedMinCharsIndex = Math.max(
    0,
    searchMinCharsSteps.findIndex((s) => s.chars === searchMinChars),
  );

  let selectedDebounceIndex = searchDebounceSteps.findIndex(
    (s) => s.ms === searchDebounceMs,
  );
  if (selectedDebounceIndex === -1) {
    selectedDebounceIndex = searchDebounceSteps.reduce((closest, curr, idx) => {
      return Math.abs(curr.ms - searchDebounceMs) <
        Math.abs(searchDebounceSteps[closest].ms - searchDebounceMs)
        ? idx
        : closest;
    }, 2);
  }

  return (
    <SpatialNavigationView direction="vertical" style={styles.cardSection}>
      <View style={styles.cardHeader}>
        <View style={styles.iconCircle}>
          <MagnifyingGlass
            size={22}
            color={theme.colors.primary}
            weight="duotone"
          />
        </View>
        <View style={styles.headerTexts}>
          <Text style={styles.sectionTitle}>RICERCA</Text>
          <Text style={styles.sectionSubtitle}>
            CONFIGURA MODALITÀ E TEMPI DI RICERCA
          </Text>
        </View>
      </View>

      {/* RIGA 1: Slider Modalità (Automatica / Manuale) */}
      <View style={styles.sliderSectionBlock}>
        <Text style={styles.sliderRowTitle}>Modalità di Ricerca</Text>
        <View style={styles.stepperContainer}>
          <View
            style={[
              styles.stepperTrackBackground,
              { left: "25%", right: "25%" },
            ]}
          >
            <View
              style={[
                styles.stepperTrackFill,
                { width: `${selectedModeIndex * 100}%` },
              ]}
            />
          </View>

          <SpatialNavigationView
            direction="horizontal"
            style={styles.stepperRow}
          >
            {searchModeSteps.map((item, idx) => {
              const isSelected = searchMode === item.mode;
              const isPassed = idx <= selectedModeIndex;
              return (
                <TVFocusable
                  key={item.mode}
                  onSelect={() => onSelectSearchMode(item.mode)}
                  style={styles.stepperItemFocusable}
                  focusedStyle={styles.noOuterBorderFocused}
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
                        {isSelected && (
                          <View style={styles.stepperIndicatorDot} />
                        )}
                      </View>
                      <Text
                        style={[
                          styles.stepperTitle,
                          isSelected && styles.stepperTitleSelected,
                          isFocused && styles.textFocused,
                        ]}
                      >
                        {item.title}
                      </Text>
                      <Text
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
            })}
          </SpatialNavigationView>
        </View>
      </View>

      {/* RIGA 2: Slider Minimo Caratteri da 1 a 5 (solo se Automatica) */}
      {searchMode === "auto" && (
        <View style={styles.sliderSectionBlock}>
          <Text style={styles.sliderRowTitle}>
            {`Numero Minimo di Lettere: ${searchMinChars}`}
          </Text>
          <View style={styles.stepperContainer}>
            <View
              style={[
                styles.stepperTrackBackground,
                { left: "10%", right: "10%" },
              ]}
            >
              <View
                style={[
                  styles.stepperTrackFill,
                  {
                    width: `${(selectedMinCharsIndex / (searchMinCharsSteps.length - 1)) * 100}%`,
                  },
                ]}
              />
            </View>

            <SpatialNavigationView
              direction="horizontal"
              style={styles.stepperRow}
            >
              {searchMinCharsSteps.map((item, idx) => {
                const isSelected = searchMinChars === item.chars;
                const isPassed = idx <= selectedMinCharsIndex;
                return (
                  <TVFocusable
                    key={String(item.chars)}
                    onSelect={() => onSelectSearchMinChars(item.chars)}
                    style={styles.stepperItemFocusable}
                    focusedStyle={styles.noOuterBorderFocused}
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
                          {isSelected && (
                            <View style={styles.stepperIndicatorDot} />
                          )}
                        </View>
                        <Text
                          style={[
                            styles.stepperTitle,
                            isSelected && styles.stepperTitleSelected,
                            isFocused && styles.textFocused,
                          ]}
                        >
                          {item.title}
                        </Text>
                        <Text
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
              })}
            </SpatialNavigationView>
          </View>
        </View>
      )}

      {/* RIGA 3: Slider Debounce da 250ms a 1500ms (scaglioni da 250ms, solo se Automatica) */}
      {searchMode === "auto" && (
        <View style={styles.sliderSectionBlock}>
          <Text style={styles.sliderRowTitle}>
            {`Ritardo Digitazione: ${searchDebounceMs} ms`}
          </Text>
          <View style={styles.stepperContainer}>
            <View
              style={[
                styles.stepperTrackBackground,
                { left: "8.33%", right: "8.33%" },
              ]}
            >
              <View
                style={[
                  styles.stepperTrackFill,
                  {
                    width: `${(selectedDebounceIndex / (searchDebounceSteps.length - 1)) * 100}%`,
                  },
                ]}
              />
            </View>

            <SpatialNavigationView
              direction="horizontal"
              style={styles.stepperRow}
            >
              {searchDebounceSteps.map((item, idx) => {
                const isSelected = searchDebounceMs === item.ms;
                const isPassed = idx <= selectedDebounceIndex;
                return (
                  <TVFocusable
                    key={String(item.ms)}
                    onSelect={() => onSelectSearchDebounce(item.ms)}
                    style={styles.stepperItemFocusable}
                    focusedStyle={styles.noOuterBorderFocused}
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
                          {isSelected && (
                            <View style={styles.stepperIndicatorDot} />
                          )}
                        </View>
                        <Text
                          style={[
                            styles.stepperTitle,
                            isSelected && styles.stepperTitleSelected,
                            isFocused && styles.textFocused,
                          ]}
                        >
                          {item.title}
                        </Text>
                        <Text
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
              })}
            </SpatialNavigationView>
          </View>
        </View>
      )}
    </SpatialNavigationView>
  );
};
