import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

/**
 * Shared conversations keep themselves out of search results with a noindex tag.
 * Blocking them here would also stop messaging apps from loading their previews.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/lab/"] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
