import { getRequestConfig } from "next-intl/server";
import { DEFAULT_LOCALE } from "./config";
import { loadMessages } from "./messages";

/** Every request is English until step 2.2 of the plan reads the visitor's choice. */
export default getRequestConfig(async () => ({
  locale: DEFAULT_LOCALE,
  messages: await loadMessages(DEFAULT_LOCALE),
  timeZone: "UTC",
}));
