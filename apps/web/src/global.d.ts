import type { Locale } from "./i18n/config";
import type { Messages } from "./i18n/messages";

// Makes `useTranslations` and `getTranslations` accept only existing keys.
declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: Messages;
  }
}
