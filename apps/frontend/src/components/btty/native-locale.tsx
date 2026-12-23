'use client';
import React from 'react';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import ru from '@gitroom/react/translation/locales/ru/translation.json';

// Scope the native leaves; never switch the language of the accepted home or global store.
const locale = createInstance();
void locale.init({
  lng: 'ru', fallbackLng: 'ru', initImmediate: false,
  resources: { ru: { translation: ru } }, interpolation: { escapeValue: false },
});
export function BttyNativeLocale({ children }: { children: React.ReactNode }) {
  return <I18nextProvider i18n={locale}>{children}</I18nextProvider>;
}
