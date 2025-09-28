import { createI18n } from "vue-i18n";
import YAML from "yaml";
import enMessages from "./en.yaml?raw";
import deMessages from "./de.yaml?raw";
import frMessages from "./fr.yaml?raw";
import esMessages from "./es.yaml?raw";
import itMessages from "./it.yaml?raw";
import ruMessages from "./ru.yaml?raw";
import skMessages from "./sk.yaml?raw";

let lang = navigator.language.slice(0, 2);
let localStorageLang = localStorage.getItem("lang");

if (localStorageLang) {
  lang = localStorageLang;
} else {
  localStorage.setItem("lang", lang);
}

export const i18n = createI18n({
  legacy: false,
  locale: lang,
  fallbackLocale: "en",
  missingWarn: false,
  fallbackWarn: false,
  warnHtmlInMessage: false,
  messages: {
    en: YAML.parse(enMessages),
    de: YAML.parse(deMessages),
    fr: YAML.parse(frMessages),
    es: YAML.parse(esMessages),
    it: YAML.parse(itMessages),
    ru: YAML.parse(ruMessages),
    sk: YAML.parse(skMessages),
  },
  globalInjection: true,
});
