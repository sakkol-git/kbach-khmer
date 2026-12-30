import type { MetadataRoute } from "next";
import { SITE_URL } from "../lib/site";

/**
 * Studio is not listed here on purpose. Its pages say `noindex` themselves
 * (studio/layout.tsx), and a search engine must be able to open a page to read
 * that. A blocked page can still appear in results when another page links to it.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
