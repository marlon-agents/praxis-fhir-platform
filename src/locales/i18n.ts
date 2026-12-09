import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { de } from './de';
import { en } from './en';

export type SupportedLocale = 'de' | 'en';

export const resources = {
  de: { translation: de },
  en: { translation: en },
} as const;

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources,
    lng: 'de',
    fallbackLng: 'de',
    supportedLngs: ['de', 'en'],
    interpolation: {
      escapeValue: false,
    },
    react: {
      useSuspense: false,
    },
  });
} else {
  // Keep SSR and client bundles synchronized across Next.js dev HMR reloads
  i18n.addResourceBundle('de', 'translation', de, true, true);
  i18n.addResourceBundle('en', 'translation', en, true, true);
}

export default i18n;
