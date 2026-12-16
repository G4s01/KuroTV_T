import React from 'react';
import { View, Text, Modal } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Image } from 'expo-image';
import { SpatialNavigationRoot } from 'react-tv-space-navigation';
import { X } from 'phosphor-react-native';
import { isSecondaryMouseClick } from '@/services';
import { TVFocusable } from '@/components';
import { styles } from '../detail.styles';

export interface DetailCoverModalProps {
  visible: boolean;
  coverUrl: string | null;
  title: string;
  onClose: () => void;
}

export const DetailCoverModal: React.FC<DetailCoverModalProps> = ({
  visible,
  coverUrl,
  title,
  onClose,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  if (!visible || !coverUrl) return null;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
    >
      <SpatialNavigationRoot isActive={visible}>
        <View
          style={styles.coverModalBackdrop}
          onClick={(event: any) => {
            if (isSecondaryMouseClick(event)) {
              event?.stopPropagation?.();
              onClose();
            }
          }}
        >
          <View style={styles.coverModalHeader}>
            <Text numberOfLines={1} style={styles.coverModalTitle}>
              {title}
            </Text>
            <TVFocusable
              autoFocus
              onSelect={onClose}
              style={styles.coverModalCloseButton}
              focusedStyle={styles.coverModalCloseButtonFocused}
              accessibilityLabel="Chiudi copertina a tutto schermo"
            >
              {({ isFocused }) => (
                <View style={styles.coverModalCloseInner}>
                  <X
                    size={20}
                    color={isFocused ? theme.colors.focusRing : theme.colors.text}
                    weight="bold"
                  />
                  <Text
                    style={[
                      styles.coverModalCloseText,
                      isFocused && styles.coverModalCloseTextFocused,
                    ]}
                  >
                    Chiudi
                  </Text>
                </View>
              )}
            </TVFocusable>
          </View>

          <TVFocusable
            onSelect={onClose}
            style={styles.coverModalImageWrapper}
            focusedStyle={styles.noOuterBorderFocused}
            accessibilityLabel="Tocca o premi per chiudere"
          >
            <Image
              source={{ uri: coverUrl }}
              style={styles.coverModalImage}
              contentFit="contain"
              cachePolicy="disk"
            />
          </TVFocusable>

          <View style={styles.coverModalFooter}>
            <Text style={styles.coverModalHint}>
              PREMI OK O INDIETRO PER CHIUDERE
            </Text>
          </View>
        </View>
      </SpatialNavigationRoot>
    </Modal>
  );
};
