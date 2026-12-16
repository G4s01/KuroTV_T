import React from 'react';
import { View, Text, Modal } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { SpatialNavigationRoot, SpatialNavigationView } from 'react-tv-space-navigation';
import { WarningCircle, X, Check } from 'phosphor-react-native';
import { isSecondaryMouseClick } from '@/services';
import { TVButton } from './tv-button';

export interface TVConfirmModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: 'primary' | 'danger';
  icon?: React.ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}

export const TVConfirmModal: React.FC<TVConfirmModalProps> = ({
  visible,
  title,
  message,
  confirmLabel = 'Conferma',
  cancelLabel = 'Annulla',
  confirmVariant = 'danger',
  icon,
  onConfirm,
  onCancel,
}) => {
  const { theme } = useUnistyles();

  if (!visible) return null;

  const isDanger = confirmVariant === 'danger';
  const accentColor = isDanger ? theme.colors.error : theme.colors.primary;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onCancel}
    >
      <SpatialNavigationRoot isActive={visible}>
        <View
          style={styles.backdrop}
          onClick={(event: any) => {
            if (isSecondaryMouseClick(event)) {
              event?.stopPropagation?.();
              onCancel();
            }
          }}
        >
          <View style={styles.card}>
            <View
              style={[
                styles.iconCircle,
                isDanger && styles.iconCircleDanger,
              ]}
            >
              {icon || (
                <WarningCircle size={26} color={accentColor} weight="bold" />
              )}
            </View>

            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{message}</Text>

            <SpatialNavigationView direction="horizontal" style={styles.actionsRow}>
              <TVButton
                autoFocus
                variant="secondary"
                size="md"
                label={cancelLabel}
                icon={<X size={16} color={theme.colors.textSecondary} weight="bold" />}
                onSelect={onCancel}
                style={styles.actionBtn}
              />
              <TVButton
                variant={confirmVariant}
                size="md"
                label={confirmLabel}
                icon={
                  <Check
                    size={16}
                    color={isDanger ? theme.colors.error : theme.colors.text}
                    weight="bold"
                  />
                }
                onSelect={onConfirm}
                style={styles.actionBtn}
              />
            </SpatialNavigationView>
          </View>
        </View>
      </SpatialNavigationRoot>
    </Modal>
  );
};

const styles = StyleSheet.create((theme) => ({
  backdrop: {
    flex: 1,
    backgroundColor: theme.colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.xl,
  },
  card: {
    width: '90%',
    maxWidth: 440,
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.lg,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 12,
  },
  iconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: theme.colors.surfaceGlass,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
  },
  iconCircleDanger: {
    borderColor: theme.colors.error,
  },
  title: {
    fontFamily: theme.typography.fontFamily,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: 'bold',
    letterSpacing: 0.2,
    color: theme.colors.text,
    textAlign: 'center',
    textTransform: 'uppercase',
    marginBottom: theme.spacing.xs,
  },
  subtitle: {
    fontFamily: theme.typography.fontFamily,
    fontSize: 12,
    lineHeight: 18,
    letterSpacing: 0.2,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    textTransform: 'uppercase',
    marginBottom: theme.spacing.lg,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.md,
    width: '100%',
  },
  actionBtn: {
    flex: 1,
    minWidth: 136,
  },
}));
