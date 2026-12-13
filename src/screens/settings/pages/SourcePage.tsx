import React, { useEffect, useState } from 'react';
import { SpatialNavigationView } from 'react-tv-space-navigation';
import { AppStorage } from '@/services';
import {
  MirrorSection,
  SettingsSubPageShell,
  useSettingsFeedback,
} from '../components';
import { styles } from '../settings.styles';

export const SourceSettingsScreen: React.FC = () => {
  const [settings, setSettings] = useState(() => AppStorage.getSettings());
  const [sourceNotice, setSourceNotice] = useState<string | null>(null);
  const { feedbackMessage, showFeedback } = useSettingsFeedback(2500);

  useEffect(() => {
    return AppStorage.addStorageListener((updated) => {
      setSettings(updated);
    });
  }, []);

  const flashNotice = (msg: string) => {
    setSourceNotice(msg.toUpperCase());
    showFeedback(msg);
  };

  const handleSelectTld = (tld: string) => {
    AppStorage.setTld(tld);
    setSettings(AppStorage.getSettings());
    flashNotice(`SORGENTE AGGIORNATA: .${tld.toUpperCase()}`);
  };

  const handleSelectCustomDomain = () => {
    if (settings.customDomain) {
      AppStorage.setCustomDomain(settings.customDomain);
      setSettings((prev) => ({ ...prev, tld: settings.customDomain! }));
      flashNotice(`DOMINIO PERSONALIZZATO ATTIVO: ${settings.customDomain}`);
    }
  };

  const handleSaveCustomDomain = (cleanDomain: string) => {
    AppStorage.setCustomDomain(cleanDomain);
    setSettings((prev) => ({
      ...prev,
      customDomain: cleanDomain,
      tld: cleanDomain,
    }));
    flashNotice(`ATTIVATO SU: ${cleanDomain}`);
  };

  const handleRemoveCustomDomain = () => {
    AppStorage.removeCustomDomain();
    setSettings((prev) => {
      const next = { ...prev };
      delete next.customDomain;
      next.tld = 'so';
      return next;
    });
    flashNotice('DOMINIO PERSONALIZZATO RIMOSSO.');
  };

  return (
    <SettingsSubPageShell
      title="SORGENTE"
      subtitle="CONFIGURAZIONE DOMINIO ANIMEWORLD E MIRROR"
      feedbackMessage={feedbackMessage}
    >
      <SpatialNavigationView direction="vertical" style={styles.cardSection}>
        <MirrorSection
          key="mirror"
          tld={settings.tld}
          customDomain={settings.customDomain}
          onSelectTld={handleSelectTld}
          onSelectCustomDomain={handleSelectCustomDomain}
          onSaveCustomDomain={handleSaveCustomDomain}
          onRemoveCustomDomain={handleRemoveCustomDomain}
          showFeedback={flashNotice}
          sourceNotice={sourceNotice}
        />
      </SpatialNavigationView>
    </SettingsSubPageShell>
  );
};
