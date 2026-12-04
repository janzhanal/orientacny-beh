import { Storage } from "@/utils/storage";
import i18next from "i18next";
import { useEffect } from "react";
import { initReactI18next, useTranslation } from "react-i18next";

import { defaultLocale } from "./defaultLocale";
import cs from "./resources/cs";
import sk from "./resources/sk";

export const locales = {
  sk: "Slovenčina",
  cs: "Čeština",
};

export { defaultLocale };

const resources = {
  sk: { translation: sk },
  cs: { translation: cs },
};

export const initTranslation = () => {
  i18next.use(initReactI18next).init({
    resources,

    defaultNS: "translation",
    ns: ["translation"],

    lng: defaultLocale,
    fallbackLng: defaultLocale,

    interpolation: {
      escapeValue: false,
    },
  });
};

export const useLoadTranslation = () => {
  const { i18n } = useTranslation();

  useEffect(() => {
    Storage.subscribeStorage(
      (s) => s.preferences.locale,
      (locale) => {
        i18n.changeLanguage(locale || defaultLocale);
      }
    );
  }, [i18n]);
};
