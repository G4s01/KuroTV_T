import React, { useState, useRef, useEffect } from "react";
import { View, Text, TextInput } from "react-native";
import { useUnistyles } from "react-native-unistyles";
import { SpatialNavigationView } from "react-tv-space-navigation";
import { Globe, PencilSimple, CheckCircle } from "phosphor-react-native";
import { TVFocusable } from "@/components";
import { styles } from "../settings.styles";

export const defaultTldList = ['ac', 'so', 'tv'];

export interface MirrorSectionProps {
  tld: string;
  customDomain?: string;
  onSelectTld: (tld: string) => void;
  onSelectCustomDomain: () => void;
  onSaveCustomDomain: (cleanDomain: string) => void;
  onRemoveCustomDomain: () => void;
  showFeedback: (msg: string) => void;
  sourceNotice?: string | null;
}

export const MirrorSection: React.FC<MirrorSectionProps> = ({
  tld,
  customDomain,
  onSelectTld,
  onSelectCustomDomain,
  onSaveCustomDomain,
  onRemoveCustomDomain,
  showFeedback,
  sourceNotice,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;
  const [isEditing, setIsEditing] = useState(false);
  const [customDomainInput, setCustomDomainInput] = useState<string>(
    customDomain || "",
  );
  const customDomainInputRef = useRef<any>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCustomDomainInput(customDomain || "");
  }, [customDomain]);

  useEffect(() => {
    if (isEditing) {
      const timer = setTimeout(() => {
        customDomainInputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isEditing]);

  const isCustomActive = !defaultTldList.includes(tld);

  const defaultMirrors = [
    { tld: "ac", label: "ANIMEWORLD.AC", url: "https://www.animeworld.ac/" },
    { tld: "so", label: "ANIMEWORLD.SO", url: "https://www.animeworld.so/" },
    { tld: "tv", label: "ANIMEWORLD.TV", url: "https://www.animeworld.tv/" },
  ];

  const handleSelectCustomDomain = () => {
    if (customDomain) {
      onSelectCustomDomain();
    } else {
      setIsEditing(true);
    }
  };

  const handleSaveCustomDomain = () => {
    const clean = customDomainInput
      .trim()
      .replace(/^https?:\/\//i, "")
      .split("/")[0]
      .trim()
      .toLowerCase();

    if (!clean) {
      setCustomDomainInput("");
      onRemoveCustomDomain();
      showFeedback("DOMINIO PERSONALIZZATO RIMOSSO");
    } else {
      onSaveCustomDomain(clean);
      showFeedback(`DOMINIO IMPOSTATO: ${clean.toUpperCase()}`);
    }
    setIsEditing(false);
  };

  return (
    <SpatialNavigationView direction="vertical" style={styles.groupSubSection}>
      <View style={styles.cardHeader}>
        <Globe size={20} color={theme.colors.primary} weight="duotone" />
        <View style={styles.headerTexts}>
          <Text style={styles.sectionTitle}>MIRROR</Text>
          <Text style={styles.sectionSubtitle}>
            SELEZIONA O INSERISCI MIRROR
          </Text>
        </View>
      </View>

      <SpatialNavigationView direction="horizontal" style={styles.row}>
        {defaultMirrors.map((item) => {
          const isSelected = !isCustomActive && tld === item.tld;
          return (
            <TVFocusable
              key={item.tld}
              onSelect={() => onSelectTld(item.tld)}
              style={styles.pillButton}
              focusedStyle={styles.noOuterBorderFocused}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    styles.pillButtonInner,
                    isSelected && styles.pillButtonInnerActive,
                    isFocused && styles.buttonInnerFocused,
                  ]}
                >
                  <View style={styles.pillContent}>
                    {isSelected && <View style={styles.activeDot} />}
                    <Text
                      style={[
                        styles.pillLabel,
                        isSelected && styles.pillLabelActive,
                        isFocused && styles.textFocused,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </View>
                </View>
              )}
            </TVFocusable>
          );
        })}

        {/* 4th Option: Custom Domain with Stylistically Integrated Edit Icon */}
        <View style={styles.customSegmentedWrapper}>
          <TVFocusable
            onSelect={handleSelectCustomDomain}
            style={styles.customPillSelect}
            focusedStyle={styles.noOuterBorderFocused}
          >
            {({ isFocused }) => (
              <View
                style={[
                  styles.customPillSelectInner,
                  isCustomActive && styles.customPillActive,
                  isFocused && styles.buttonInnerFocused,
                ]}
              >
                <View style={styles.pillContent}>
                  {isCustomActive && <View style={styles.activeDot} />}
                  <Text
                    numberOfLines={1}
                    ellipsizeMode="middle"
                    style={[
                      styles.pillLabel,
                      isCustomActive && styles.pillLabelActive,
                      isFocused && styles.textFocused,
                    ]}
                  >
                    {customDomain ? customDomain.toUpperCase() : "CUSTOM"}
                  </Text>
                </View>
              </View>
            )}
          </TVFocusable>

          <TVFocusable
            onSelect={() => {
              setIsEditing(true);
            }}
            style={styles.customPillEdit}
            focusedStyle={styles.noOuterBorderFocused}
          >
            {({ isFocused }) => (
              <View
                style={[
                  styles.customPillEditInner,
                  isCustomActive && styles.customPillActive,
                  isFocused && styles.buttonInnerFocused,
                ]}
              >
                <View style={styles.customEditContent}>
                  <PencilSimple
                    size={15}
                    weight={isFocused ? "bold" : "regular"}
                    color={
                      isFocused
                        ? theme.colors.focusRing
                        : isCustomActive
                          ? theme.colors.primary
                          : theme.colors.textMuted
                    }
                  />
                </View>
              </View>
            )}
          </TVFocusable>
        </View>
      </SpatialNavigationView>

      {/* Custom Domain Input (visualizzato solo durante la digitazione con tastiera TV) */}
      {isEditing && (
        <View style={styles.customDomainRow}>
          <View style={styles.customDomainInputInner}>
            <Globe
              size={18}
              color={theme.colors.primary}
            />
            <Text style={styles.customDomainInputLabel}>DOMINIO CUSTOM:</Text>
            <TextInput
              ref={customDomainInputRef}
              value={customDomainInput}
              onChangeText={setCustomDomainInput}
              onSubmitEditing={handleSaveCustomDomain}
              onBlur={() => setIsEditing(false)}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              returnKeyType="done"
              placeholder="es. animeworld.it"
              placeholderTextColor={theme.colors.textMuted}
              style={styles.customDomainTextInput}
            />
          </View>
        </View>
      )}

      {sourceNotice ? (
        <View style={styles.kuroSyncNoticeBox}>
          <CheckCircle size={16} color={theme.colors.primary} weight="fill" />
          <Text style={styles.kuroSyncNoticeText}>{sourceNotice}</Text>
        </View>
      ) : null}
    </SpatialNavigationView>
  );
};
