"use server";

import { cookies } from "next/headers";
import { KHMER_UI, LOCALE_COOKIE, isLocale } from "./config";

const ONE_YEAR = 60 * 60 * 24 * 365;

/** Saves the visitor's language. Next.js answers with the page in that language. */
export async function setLocale(locale: string): Promise<void> {
  if (!KHMER_UI || !isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: ONE_YEAR,
    sameSite: "lax",
    httpOnly: true,
  });
}
