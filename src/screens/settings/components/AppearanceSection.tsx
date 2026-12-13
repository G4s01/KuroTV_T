import React from "react";
import { View, Text, TextInput } from "react-native";
import { useUnistyles } from "react-native-unistyles";
import { SpatialNavigationView } from "react-tv-space-navigation";
import {
  Wrench,
  ArrowCounterClockwise,
  PencilSimple,
  PaintBrush,
  Desktop,
  SquaresFour,
  TextAa,
  CornersOut,
  CornersIn,
  Lightning,
  Sun,
  Moon,
} from "phosphor-react-native";
import { TVFocusable, SunMoon, OledIcon, PikachuIcon, OrchidIcon, RainbowIcon, CustomIcon } from "@/components";
import { ColorCustomizerModal } from "../color-customizer-modal";
import { styles } from "../settings.styles";
import type { ColorKey } from "@/theme";

export const colorRoles: {
  key: ColorKey;
  label: string;
  description: string;
  icon: React.ComponentType<any>;
}[] = [
  {
    key: "primary",
    label: "ACCENTO",
    description: "Accenti e indicatori",
    icon: PaintBrush,
  },
  {
    key: "background",
    label: "SFONDO",
    description: "Sfondo interfaccia",
    icon: Desktop,
  },
  {
    key: "card",
    label: "SCHEDE",
    description: "Superfici e riquadri",
    icon: SquaresFour,
  },
  {
    key: "text",
    label: "TESTO",
    description: "Testi e intestazioni",
    icon: TextAa,
  },
  {
    key: "focusRing",
    label: "BORDO FOCUS",
    description: "Anello evidenziazione",
    icon: CornersOut,
  },
  {
    key: "focusCard",
    label: "SCHEDA FOCUS",
    description: "Sfondo evidenziato",
    icon: CornersIn,
  },
];

export interface AppearanceSectionProps {
  isPikachuActive: boolean;
  pikachuMode?: "dark" | "light";
  isOrchidActive?: boolean;
  orchidMode?: "dark" | "light";
  isRainbowActive?: boolean;
  rainbowMode?: "dark" | "light";
  currentMode: "oled" | "light";
  isOledActive?: boolean;
  isLightActive?: boolean;
  isCustomActive?: boolean;
  isCustomizing: boolean;
  handleToggleDefaultTheme: () => void;
  handleSelectLightTheme?: () => void;
  handleTogglePikachuTheme: () => void;
  handleToggleOrchidTheme?: () => void;
  handleToggleRainbowTheme?: () => void;
  handleSelectCustomTheme?: () => void;
  handleToggleWrench?: () => void;
  setIsCustomizing: React.Dispatch<React.SetStateAction<boolean>>;
  selectedRoleKey: ColorKey;
  setSelectedRoleKey: (key: ColorKey) => void;
  getRoleColor: (key: ColorKey) => string;
  onOpenColorModal: (key: ColorKey, label: string, currentColor: string) => void;
  hexInputValue: string;
  hexInputRef: React.RefObject<any>;
  handleHexTextChange: (text: string) => void;
  handleHexSubmit: () => void;
  handleResetCurrentThemeDefaults: () => void;
  setCustomHexInput: (val: string | null) => void;
  editingColor: {
    key: ColorKey;
    label: string;
    currentColor: string;
  } | null;
  handleSaveCustomColor: (key: ColorKey, hex: string) => void;
  handleResetRoleColor: (key: ColorKey) => void;
  handleCloseColorModal: () => void;
}

export const AppearanceSection: React.FC<AppearanceSectionProps> = ({
  isPikachuActive,
  pikachuMode,
  isOrchidActive = false,
  orchidMode = "dark",
  isRainbowActive = false,
  rainbowMode = "dark",
  currentMode,
  isOledActive = false,
  isLightActive = false,
  isCustomActive = false,
  isCustomizing,
  handleToggleDefaultTheme,
  handleSelectLightTheme,
  handleTogglePikachuTheme,
  handleToggleOrchidTheme,
  handleToggleRainbowTheme,
  handleSelectCustomTheme,
  handleToggleWrench,
  setIsCustomizing,
  selectedRoleKey,
  setSelectedRoleKey,
  getRoleColor,
  onOpenColorModal,
  hexInputValue,
  hexInputRef,
  handleHexTextChange,
  handleHexSubmit,
  handleResetCurrentThemeDefaults,
  setCustomHexInput,
  editingColor,
  handleSaveCustomColor,
  handleResetRoleColor,
  handleCloseColorModal,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const isDefaultActive = !isCustomActive && !isPikachuActive && !isOrchidActive && !isRainbowActive;

  return (
    <SpatialNavigationView direction="vertical" style={styles.cardSection}>
      <View style={styles.cardHeader}>
        <SunMoon size={20} color={theme.colors.primary} />
        <View style={styles.headerTexts}>
          <Text style={styles.sectionTitle}>ASPETTO</Text>
          <Text style={styles.sectionSubtitle}>
            {isCustomActive
              ? "TEMA PERSONALIZZATO ATTIVO • COLORI DEFINITI DALL'UTENTE"
              : isRainbowActive
                ? rainbowMode === "light"
                  ? "NEON RAINBOW CHIARO ATTIVO • TONALITÀ NEON VIBRANTI"
                  : "NEON RAINBOW ATTIVO • LUCI AL NEON SU NERO ASSOLUTO"
                : isOrchidActive
                  ? orchidMode === "light"
                    ? "ICY ORCHID ATTIVO • TONALITÀ FRESCHE E LUMINOSE"
                    : "CYBER ORCHID ATTIVO • VIOLA ELETTRICO SU NERO ASSOLUTO"
                  : isPikachuActive
                    ? pikachuMode === "light"
                      ? "PIKACHU CHIARO ATTIVO • TEMA AD ALTO CONTRASTO"
                      : "PIKACHU SCURO ATTIVO • ACCENTI ELETTRICI SU NERO ASSOLUTO"
                    : isLightActive
                      ? "PURE WHITE ATTIVO • LUMINOSITÀ OTTIMIZZATA PER AMBIENTI CHIARI"
                      : "OLED BLACK ATTIVO • NERO ASSOLUTO PER DISPLAY OLED DA SALOTTO"}
          </Text>
        </View>
      </View>

      {/* Theme Icons: Default (OLED/Light), Pikachu, Orchid, Custom + Wrench (Linked) */}
      <SpatialNavigationView direction="horizontal" style={styles.themeToggleRow}>
        <TVFocusable
          autoFocus
          onSelect={handleToggleDefaultTheme}
          accessibilityLabel="TEMA DEFAULT"
          style={[
            styles.themeButton,
            styles.invertThemeButton,
            isDefaultActive && styles.themeButtonActive,
            isDefaultActive && styles.invertThemeButtonActive,
          ]}
          focusedStyle={styles.noOuterBorderFocused}
        >
          {({ isFocused }) => (
            <View
              style={[
                styles.themeButtonInner,
                styles.invertThemeButtonInner,
                isDefaultActive && styles.themeButtonInnerActive,
                isDefaultActive && styles.invertThemeButtonInnerActive,
                isFocused && styles.buttonInnerFocused,
              ]}
            >
              <OledIcon
                size={28}
                color={
                  isFocused
                    ? theme.colors.focusRing
                    : isDefaultActive
                      ? theme.colors.primary
                      : theme.colors.textSecondary
                }
              />
              {isDefaultActive ? (
                <View style={styles.themeCardModeBadge}>
                  {isLightActive ? (
                    <Sun size={9} weight="fill" color={theme.colors.textOnPrimary} />
                  ) : (
                    <Moon size={9} weight="fill" color={theme.colors.textOnPrimary} />
                  )}
                </View>
              ) : null}
            </View>
          )}
        </TVFocusable>

        <TVFocusable
          onSelect={handleTogglePikachuTheme}
          accessibilityLabel="TEMA PIKACHU"
          style={[
            styles.themeButton,
            styles.pikachuButton,
            isPikachuActive && styles.themeButtonActive,
            isPikachuActive && styles.pikachuButtonActive,
          ]}
          focusedStyle={styles.noOuterBorderFocused}
        >
          {({ isFocused }) => (
            <View
              style={[
                styles.themeButtonInner,
                styles.pikachuButtonInner,
                isPikachuActive && styles.themeButtonInnerActive,
                isPikachuActive && styles.pikachuButtonInnerActive,
                isFocused && styles.buttonInnerFocused,
              ]}
            >
              <View style={{ display: 'none' }} accessibilityLabel="TEMA PIKACHU">
                <Lightning size={20} />
              </View>
              <PikachuIcon
                size={28}
                color={
                  isFocused
                    ? theme.colors.focusRing
                    : isPikachuActive
                      ? theme.colors.primary
                      : theme.colors.textSecondary
                }
              />
              {isPikachuActive ? (
                <View style={styles.themeCardModeBadge}>
                  {pikachuMode === "light" ? (
                    <Sun size={9} weight="fill" color={theme.colors.textOnPrimary} />
                  ) : (
                    <Moon size={9} weight="fill" color={theme.colors.textOnPrimary} />
                  )}
                </View>
              ) : null}
            </View>
          )}
        </TVFocusable>

        <TVFocusable
          onSelect={handleToggleOrchidTheme || (() => {})}
          accessibilityLabel="TEMA ORCHIDEA"
          style={[
            styles.themeButton,
            styles.orchidButton,
            isOrchidActive && styles.themeButtonActive,
            isOrchidActive && styles.orchidButtonActive,
          ]}
          focusedStyle={styles.noOuterBorderFocused}
        >
          {({ isFocused }) => (
            <View
              style={[
                styles.themeButtonInner,
                styles.orchidButtonInner,
                isOrchidActive && styles.themeButtonInnerActive,
                isOrchidActive && styles.orchidButtonInnerActive,
                isFocused && styles.buttonInnerFocused,
              ]}
            >
              <OrchidIcon
                size={28}
                color={
                  isFocused
                    ? theme.colors.focusRing
                    : isOrchidActive
                      ? theme.colors.primary
                      : theme.colors.textSecondary
                }
              />
              {isOrchidActive ? (
                <View style={styles.themeCardModeBadge}>
                  {orchidMode === "light" ? (
                    <Sun size={9} weight="fill" color={theme.colors.textOnPrimary} />
                  ) : (
                    <Moon size={9} weight="fill" color={theme.colors.textOnPrimary} />
                  )}
                </View>
              ) : null}
            </View>
          )}
        </TVFocusable>

        <TVFocusable
          onSelect={handleToggleRainbowTheme || (() => {})}
          accessibilityLabel="TEMA RAINBOW"
          style={[
            styles.themeButton,
            styles.rainbowButton,
            isRainbowActive && styles.themeButtonActive,
            isRainbowActive && styles.rainbowButtonActive,
          ]}
          focusedStyle={styles.noOuterBorderFocused}
        >
          {({ isFocused }) => (
            <View
              style={[
                styles.themeButtonInner,
                styles.rainbowButtonInner,
                isRainbowActive && styles.themeButtonInnerActive,
                isRainbowActive && styles.rainbowButtonInnerActive,
                isFocused && styles.buttonInnerFocused,
              ]}
            >
              <RainbowIcon
                size={28}
                color={
                  isFocused
                    ? theme.colors.focusRing
                    : isRainbowActive
                      ? theme.colors.primary
                      : theme.colors.textSecondary
                }
              />
              {isRainbowActive ? (
                <View style={styles.themeCardModeBadge}>
                  {rainbowMode === "light" ? (
                    <Sun size={9} weight="fill" color={theme.colors.textOnPrimary} />
                  ) : (
                    <Moon size={9} weight="fill" color={theme.colors.textOnPrimary} />
                  )}
                </View>
              ) : null}
            </View>
          )}
        </TVFocusable>

        <SpatialNavigationView direction="horizontal" style={styles.customThemeCellWrapper}>
          <TVFocusable
            onSelect={handleSelectCustomTheme || (() => {})}
            accessibilityLabel="TEMA PERSONALIZZATO"
            style={[
              styles.customSelectButton,
              isCustomActive && styles.customSelectButtonActive,
            ]}
            focusedStyle={styles.noOuterBorderFocused}
          >
            {({ isFocused }) => (
              <View
                style={[
                  styles.customSelectButtonInner,
                  isCustomActive && styles.customSelectButtonInnerActive,
                  isFocused && styles.buttonInnerFocused,
                ]}
              >
                <CustomIcon
                  size={24}
                  color={
                    isFocused
                      ? theme.colors.focusRing
                      : isCustomActive
                        ? theme.colors.primary
                        : theme.colors.textSecondary
                  }
                />
              </View>
            )}
          </TVFocusable>

          <TVFocusable
            onSelect={
              handleToggleWrench ||
              (() => {
                if (handleSelectCustomTheme) handleSelectCustomTheme();
                setCustomHexInput(null);
                setIsCustomizing((prev) => !prev);
              })
            }
            accessibilityLabel="MODIFICA COLORI TEMA PERSONALIZZATO"
            style={[
              styles.wrenchButton,
              isCustomizing && styles.wrenchButtonActive,
            ]}
            focusedStyle={styles.noOuterBorderFocused}
          >
            {({ isFocused }) => (
              <View
                style={[
                  styles.wrenchButtonInner,
                  isCustomizing && styles.wrenchButtonInnerActive,
                  isFocused && styles.buttonInnerFocused,
                ]}
              >
                <Wrench
                  size={18}
                  weight={isCustomizing ? "fill" : "regular"}
                  color={
                    isCustomizing
                      ? theme.colors.primary
                      : isFocused
                        ? theme.colors.text
                        : theme.colors.textSecondary
                  }
                />
              </View>
            )}
          </TVFocusable>
        </SpatialNavigationView>
      </SpatialNavigationView>

      {/* Customization Row (When Wrench is open and Custom Theme is active) */}
      {isCustomActive && isCustomizing && (
        <SpatialNavigationView
          direction="vertical"
          style={styles.customSectionContainer}
        >
          <View style={styles.customSectionHeader}>
            <Text style={styles.customSectionTitle}>
              PERSONALIZZAZIONE COLORI • TEMA PERSONALIZZATO
            </Text>
            <Text style={styles.customSectionSubtitle}>
              PREMI UN COLORE PER APRIRE LA PALETTE O MODIFICA IL VALORE
              HEX SOTTOSTANTE
            </Text>
          </View>

          {/* Horizontal Row of Current Theme Colors */}
          <SpatialNavigationView direction="horizontal" style={styles.rolesRow}>
            {colorRoles.map((role) => {
              const currentColor = getRoleColor(role.key);
              const isSelected = selectedRoleKey === role.key;
              const RoleIcon = role.icon;
              return (
                <TVFocusable
                  key={role.key}
                  onFocus={() => {
                    setSelectedRoleKey(role.key);
                    setCustomHexInput(null);
                  }}
                  onSelect={() =>
                    onOpenColorModal(role.key, role.label, currentColor)
                  }
                  style={[styles.roleCard, isSelected && styles.roleCardActive]}
                  focusedStyle={styles.noOuterBorderFocused}
                >
                  {({ isFocused }) => (
                    <View
                      style={[
                        styles.roleCardInner,
                        isSelected && styles.roleCardInnerActive,
                        isFocused && styles.roleCardInnerFocused,
                      ]}
                    >
                      <View style={styles.roleCardTop}>
                        <View style={styles.roleIconWrapper}>
                          <RoleIcon
                            size={15}
                            weight="bold"
                            color={
                              isFocused
                                ? theme.colors.focusRing
                                : currentColor
                            }
                          />
                        </View>
                        <View
                          style={[
                            styles.roleColorSwatch,
                            { backgroundColor: currentColor },
                          ]}
                        />
                        <Text numberOfLines={1} style={styles.roleCardHex}>
                          {currentColor}
                        </Text>
                      </View>
                      <View style={styles.roleCardBottom}>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.roleCardLabel,
                            isFocused && styles.textFocused,
                          ]}
                        >
                          {role.label}
                        </Text>
                        <Text numberOfLines={1} style={styles.roleCardDesc}>
                          {role.description}
                        </Text>
                      </View>
                    </View>
                  )}
                </TVFocusable>
              );
            })}
          </SpatialNavigationView>

          {/* Sub-row: Hex Input Box & Restore Single Theme Defaults Button */}
          <SpatialNavigationView direction="horizontal" style={styles.hexActionsRow}>
            <TVFocusable
              onSelect={() => {
                hexInputRef.current?.focus();
              }}
              style={styles.hexInputContainer}
              focusedStyle={styles.noOuterBorderFocused}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    styles.hexInputInner,
                    isFocused && styles.buttonInnerFocused,
                  ]}
                >
                  <View
                    style={[
                      styles.hexRoleDot,
                      { backgroundColor: getRoleColor(selectedRoleKey) },
                    ]}
                  />
                  <Text style={styles.hexInputLabel}>
                    HEX [
                    {colorRoles.find((r) => r.key === selectedRoleKey)?.label ||
                      "COLORE"}
                    ]:
                  </Text>
                  <TextInput
                    ref={hexInputRef}
                    value={hexInputValue}
                    onChangeText={handleHexTextChange}
                    onSubmitEditing={handleHexSubmit}
                    maxLength={7}
                    autoCapitalize="characters"
                    placeholder="#RRGGBB"
                    placeholderTextColor={theme.colors.textMuted}
                    style={[
                      styles.hexTextInput,
                      isFocused && styles.hexTextInputFocused,
                    ]}
                  />
                  <PencilSimple
                    size={18}
                    color={
                      isFocused ? theme.colors.primary : theme.colors.textMuted
                    }
                  />
                </View>
              )}
            </TVFocusable>

            <TVFocusable
              onSelect={handleResetCurrentThemeDefaults}
              style={styles.resetThemeButton}
              focusedStyle={styles.noOuterBorderFocused}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    styles.resetThemeButtonInner,
                    isFocused && styles.buttonInnerFocused,
                  ]}
                >
                  <ArrowCounterClockwise
                    size={18}
                    color={
                      isFocused ? theme.colors.text : theme.colors.textSecondary
                    }
                  />
                  <Text
                    style={[
                      styles.resetThemeButtonText,
                      isFocused && styles.textFocused,
                    ]}
                  >
                    RIPRISTINA DEFAULT
                  </Text>
                </View>
              )}
            </TVFocusable>
          </SpatialNavigationView>
        </SpatialNavigationView>
      )}

      <ColorCustomizerModal
        visible={editingColor !== null}
        colorKey={editingColor?.key ?? null}
        colorLabel={editingColor?.label ?? ""}
        currentColor={editingColor?.currentColor ?? ""}
        onSave={handleSaveCustomColor}
        onResetRole={handleResetRoleColor}
        onClose={handleCloseColorModal}
      />
    </SpatialNavigationView>
  );
};

