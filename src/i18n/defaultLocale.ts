// first start: Czech for Czech devices, otherwise Slovak; then the choice in Settings
export const defaultLocale = typeof navigator !== "undefined" && navigator.language?.toLowerCase().startsWith("cs") ? "cs" : "sk";
