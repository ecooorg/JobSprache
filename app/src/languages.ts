// Languages a learner can get explanations and translations in. The interface stays English.
export const LANGUAGES = {
  ru: { name: "Russian", own: "Русский" },
  en: { name: "English", own: "English" },
  uk: { name: "Ukrainian", own: "Українська" },
  pt: { name: "Portuguese", own: "Português" },
  it: { name: "Italian", own: "Italiano" },
  es: { name: "Spanish", own: "Español" },
  fr: { name: "French", own: "Français" },
  sr: { name: "Serbian", own: "Srpski" },
  sq: { name: "Albanian", own: "Shqip" },
  tr: { name: "Turkish", own: "Türkçe" },
  ar: { name: "Arabic", own: "العربية" },
} as const;

export type Language = keyof typeof LANGUAGES;

export const languageName = (code: unknown) =>
  typeof code === "string" && Object.hasOwn(LANGUAGES, code) ? LANGUAGES[code as Language].name : "Russian";
