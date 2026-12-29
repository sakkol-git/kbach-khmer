import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import type { ReactNode } from "react";
import type { Messages } from "../i18n/messages";

/** Text that client components on every page use. */
const SHARED = ["shell", "errors"] as const;

/**
 * Sends message files to the client components inside. A nested one replaces
 * the outer one, so each lists everything its part of the page needs.
 */
export async function ClientMessages({
  also = [],
  children,
}: {
  readonly also?: readonly (keyof Messages)[];
  readonly children: ReactNode;
}) {
  const all = await getMessages();
  const messages = Object.fromEntries([...SHARED, ...also].map((name) => [name, all[name]]));
  return <NextIntlClientProvider messages={messages}>{children}</NextIntlClientProvider>;
}
