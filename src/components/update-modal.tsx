import React, { useState, useCallback } from 'react';
import { View, Text, Modal, ScrollView } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { SpatialNavigationRoot, SpatialNavigationView } from 'react-tv-space-navigation';
import {
  DownloadSimple,
  Sparkle,
  WarningCircle,
  CheckCircle,
  ArrowsClockwise,
  X,
  Package,
} from 'phosphor-react-native';

import { TVFocusable } from './tv-focusable';
import {
  UpdaterService,
  formatBytes,
  type UpdateManifest,
  type DownloadProgress,
  type UpdateModalStatus,
} from '@/services/updater';

export interface UpdateModalProps {
  visible: boolean;
  manifest: UpdateManifest | null;
  onClose: () => void;
}

interface UpdateModalCardProps {
  manifest: UpdateManifest;
  onClose: () => void;
}

const UpdateModalCard: React.FC<UpdateModalCardProps> = ({ manifest, onClose }) => {
  const { theme } = useUnistyles();

  const [status, setStatus] = useState<UpdateModalStatus>('idle');
  const [progress, setProgress] = useState<DownloadProgress>({
    totalBytesWritten: 0,
    totalBytesExpectedToWrite: 0,
    percentage: 0,
  });
  const [downloadedUri, setDownloadedUri] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleStartDownload = useCallback(async () => {
    setStatus('downloading');
    setErrorMessage(null);

    try {
      const uri = await UpdaterService.downloadApk(manifest, (p) => {
        setProgress(p);
      });

      setDownloadedUri(uri);
      setStatus('downloaded');

      // Attempt to immediately invoke native package installer
      await UpdaterService.installApk(uri);
    } catch (err: any) {
      setStatus('error');
      setErrorMessage(
        err?.message || 'Si è verificato un errore durante il download dell’APK.'
      );
    }
  }, [manifest]);

  const handleInstallNow = useCallback(async () => {
    if (downloadedUri) {
      await UpdaterService.installApk(downloadedUri);
    }
  }, [downloadedUri]);

  const handleDismiss = useCallback(async () => {
    if (manifest.mandatory) {
      // Mandatory updates cannot be dismissed
      return;
    }

    if (status === 'downloading') {
      await UpdaterService.cancelDownload();
    }

    onClose();
  }, [manifest.mandatory, status, onClose]);

  const isMandatory = manifest.mandatory;

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.iconContainer}>
            <Package size={22} color={theme.colors.primary} weight="duotone" />
          </View>
          <View>
            <View style={styles.titleRow}>
              <Text style={styles.title}>Aggiornamento KuroTV</Text>
              <View style={styles.versionBadge}>
                <Text style={styles.versionBadgeText}>v{manifest.version}</Text>
              </View>
            </View>
            <Text style={styles.subtitle}>
              Nuova versione disponibile (Build {manifest.versionCode})
            </Text>
          </View>
        </View>

        {isMandatory && (
          <View style={styles.mandatoryBadge}>
            <WarningCircle size={14} color={theme.colors.textOnPrimary} weight="fill" />
            <Text style={styles.mandatoryBadgeText}>OBBLIGATORIO</Text>
          </View>
        )}
      </View>

      {/* Release Notes */}
      <View style={styles.notesContainer}>
        <View style={styles.notesHeader}>
          <Sparkle size={16} color={theme.colors.primary} weight="fill" />
          <Text style={styles.notesTitle}>Note di rilascio</Text>
        </View>
        <ScrollView
          style={styles.notesScrollView}
          contentContainerStyle={styles.notesContent}
          nestedScrollEnabled
        >
          <Text style={styles.notesText}>
            {manifest.releaseNotes || 'Nessuna nota di rilascio inclusa.'}
          </Text>
        </ScrollView>
      </View>

      {/* Download Progress Status */}
      {status === 'downloading' && (
        <View style={styles.progressSection}>
          <View style={styles.progressBarBackground}>
            <View
              style={[
                styles.progressBarFill,
                { width: `${progress.percentage}%` },
              ]}
            />
          </View>
          <View style={styles.progressInfoRow}>
            <Text style={styles.progressPercentText}>{progress.percentage}%</Text>
            <Text style={styles.progressBytesText}>
              {formatBytes(progress.totalBytesWritten)} /{' '}
              {formatBytes(progress.totalBytesExpectedToWrite)}
            </Text>
          </View>
        </View>
      )}

      {/* Downloaded Banner */}
      {status === 'downloaded' && (
        <View style={styles.successBanner}>
          <CheckCircle size={22} color={theme.colors.success} weight="fill" />
          <Text style={styles.successBannerText}>
            Download completato con successo! Conferma l’installazione sullo schermo TV.
          </Text>
        </View>
      )}

      {/* Error Banner */}
      {status === 'error' && (
        <View style={styles.errorBanner}>
          <WarningCircle size={22} color={theme.colors.error} weight="fill" />
          <Text style={styles.errorBannerText}>
            {errorMessage || 'Errore durante il download dell’aggiornamento.'}
          </Text>
        </View>
      )}

      {/* Action Buttons Row with Spatial Navigation */}
      <SpatialNavigationView direction="horizontal" style={styles.actionsRow}>
        {status === 'idle' && (
          <>
            <TVFocusable
              autoFocus
              onSelect={handleStartDownload}
              style={styles.primaryButton}
            >
              {({ isFocused }) => (
                <View style={styles.buttonInner}>
                  <DownloadSimple
                    size={18}
                    color={isFocused ? theme.colors.text : theme.colors.textOnPrimary}
                    weight="bold"
                  />
                  <Text
                    style={[
                      styles.primaryButtonText,
                      isFocused && styles.textFocused,
                    ]}
                  >
                    Aggiorna Ora
                  </Text>
                </View>
              )}
            </TVFocusable>

            {!isMandatory && (
              <TVFocusable onSelect={handleDismiss} style={styles.secondaryButton}>
                {({ isFocused }) => (
                  <View style={styles.buttonInner}>
                    <X
                      size={18}
                      color={isFocused ? theme.colors.text : theme.colors.textMuted}
                    />
                    <Text
                      style={[
                        styles.secondaryButtonText,
                        isFocused && styles.textFocused,
                      ]}
                    >
                      Più tardi
                    </Text>
                  </View>
                )}
              </TVFocusable>
            )}
          </>
        )}

        {status === 'downloading' && (
          <>
            <View style={styles.disabledButton}>
              <ArrowsClockwise size={18} color={theme.colors.textMuted} />
              <Text style={styles.disabledButtonText}>Download in corso...</Text>
            </View>

            {!isMandatory && (
              <TVFocusable onSelect={handleDismiss} style={styles.secondaryButton}>
                {({ isFocused }) => (
                  <View style={styles.buttonInner}>
                    <X
                      size={18}
                      color={isFocused ? theme.colors.text : theme.colors.textMuted}
                    />
                    <Text
                      style={[
                        styles.secondaryButtonText,
                        isFocused && styles.textFocused,
                      ]}
                    >
                      Annulla
                    </Text>
                  </View>
                )}
              </TVFocusable>
            )}
          </>
        )}

        {status === 'downloaded' && (
          <>
            <TVFocusable
              autoFocus
              onSelect={handleInstallNow}
              style={styles.installButton}
            >
              {({ isFocused }) => (
                <View style={styles.buttonInner}>
                  <Package
                    size={18}
                    color={isFocused ? theme.colors.text : theme.colors.textOnPrimary}
                    weight="bold"
                  />
                  <Text
                    style={[
                      styles.primaryButtonText,
                      isFocused && styles.textFocused,
                    ]}
                  >
                    Installa Ora
                  </Text>
                </View>
              )}
            </TVFocusable>

            {!isMandatory && (
              <TVFocusable onSelect={handleDismiss} style={styles.secondaryButton}>
                {({ isFocused }) => (
                  <View style={styles.buttonInner}>
                    <Text
                      style={[
                        styles.secondaryButtonText,
                        isFocused && styles.textFocused,
                      ]}
                    >
                      Chiudi
                    </Text>
                  </View>
                )}
              </TVFocusable>
            )}
          </>
        )}

        {status === 'error' && (
          <>
            <TVFocusable
              autoFocus
              onSelect={handleStartDownload}
              style={styles.primaryButton}
            >
              {({ isFocused }) => (
                <View style={styles.buttonInner}>
                  <ArrowsClockwise
                    size={18}
                    color={isFocused ? theme.colors.text : theme.colors.textOnPrimary}
                    weight="bold"
                  />
                  <Text
                    style={[
                      styles.primaryButtonText,
                      isFocused && styles.textFocused,
                    ]}
                  >
                    Riprova
                  </Text>
                </View>
              )}
            </TVFocusable>

            {!isMandatory && (
              <TVFocusable onSelect={handleDismiss} style={styles.secondaryButton}>
                {({ isFocused }) => (
                  <View style={styles.buttonInner}>
                    <Text
                      style={[
                        styles.secondaryButtonText,
                        isFocused && styles.textFocused,
                      ]}
                    >
                      Chiudi
                    </Text>
                  </View>
                )}
              </TVFocusable>
            )}
          </>
        )}
      </SpatialNavigationView>
    </View>
  );
};

export const UpdateModal: React.FC<UpdateModalProps> = ({
  visible,
  manifest,
  onClose,
}) => {
  if (!visible || !manifest) {
    return null;
  }

  const handleRequestClose = async () => {
    if (!manifest.mandatory) {
      await UpdaterService.cancelDownload();
      onClose();
    }
  };

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={handleRequestClose}
    >
      <SpatialNavigationRoot isActive={visible}>
        <View style={styles.backdrop}>
          <UpdateModalCard
            key={`${manifest.version}-${manifest.versionCode}`}
            manifest={manifest}
            onClose={onClose}
          />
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
    width: '86%',
    maxWidth: 600,
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    padding: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.md,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceGlass,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  title: {
    fontFamily: theme.typography.title.fontFamily,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.2,
    fontWeight: 'bold',
    color: theme.colors.text,
    textTransform: 'uppercase',
  },
  versionBadge: {
    backgroundColor: theme.colors.primaryTint,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.radius.sm,
  },
  versionBadgeText: {
    fontFamily: theme.typography.fontFamily,
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.primary,
    textTransform: 'uppercase',
  },
  subtitle: {
    fontFamily: theme.typography.caption.fontFamily,
    fontSize: theme.typography.caption.fontSize,
    letterSpacing: theme.typography.caption.letterSpacing,
    color: theme.colors.textSecondary,
    marginTop: 2,
    textTransform: 'uppercase',
  },
  mandatoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.error,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
    borderRadius: theme.radius.sm,
  },
  mandatoryBadgeText: {
    fontFamily: theme.typography.fontFamily,
    color: theme.colors.textOnPrimary,
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  notesContainer: {
    backgroundColor: theme.colors.surfaceGlass,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
    maxHeight: 140,
  },
  notesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.xs,
  },
  notesTitle: {
    fontFamily: theme.typography.caption.fontFamily,
    fontSize: theme.typography.caption.fontSize,
    fontWeight: 'bold',
    color: theme.colors.text,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  notesScrollView: {
    maxHeight: 96,
  },
  notesContent: {
    paddingVertical: 2,
  },
  notesText: {
    fontFamily: theme.typography.body.fontFamily,
    fontSize: 12,
    color: theme.colors.textSecondary,
    lineHeight: 17,
    letterSpacing: 0.2,
    textTransform: 'uppercase',
  },
  progressSection: {
    marginBottom: theme.spacing.md,
  },
  progressBarBackground: {
    height: 8,
    backgroundColor: theme.colors.surfaceGlassElevated,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: theme.spacing.xs,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: theme.colors.primary,
    borderRadius: 4,
  },
  progressInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressPercentText: {
    fontFamily: theme.typography.caption.fontFamily,
    fontSize: theme.typography.caption.fontSize,
    fontWeight: 'bold',
    color: theme.colors.text,
    textTransform: 'uppercase',
  },
  progressBytesText: {
    fontFamily: theme.typography.caption.fontFamily,
    fontSize: theme.typography.caption.fontSize,
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.surfaceGlass,
    borderColor: theme.colors.success,
    borderWidth: 1,
    borderRadius: theme.radius.md,
    padding: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  successBannerText: {
    fontFamily: theme.typography.caption.fontFamily,
    flex: 1,
    color: theme.colors.success,
    fontSize: theme.typography.caption.fontSize,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.surfaceGlass,
    borderColor: theme.colors.error,
    borderWidth: 1,
    borderRadius: theme.radius.md,
    padding: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  errorBannerText: {
    fontFamily: theme.typography.caption.fontFamily,
    flex: 1,
    color: theme.colors.error,
    fontSize: theme.typography.caption.fontSize,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    justifyContent: 'flex-end',
  },
  primaryButton: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  installButton: {
    backgroundColor: theme.colors.success,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  secondaryButton: {
    backgroundColor: theme.colors.surfaceGlass,
    borderColor: theme.colors.borderSubtle,
    borderWidth: 2,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.md,
  },
  disabledButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.surfaceGlass,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.md,
    opacity: 0.7,
  },
  disabledButtonText: {
    fontFamily: theme.typography.fontFamily,
    fontSize: 12,
    color: theme.colors.textMuted,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  buttonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  primaryButtonText: {
    fontFamily: theme.typography.fontFamily,
    fontSize: 12,
    fontWeight: 'bold',
    color: theme.colors.textOnPrimary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  secondaryButtonText: {
    fontFamily: theme.typography.fontFamily,
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  textFocused: {
    color: theme.colors.text,
  },
}));
