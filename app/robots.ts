import type { MetadataRoute } from "next";
import { SITE_URL } from "@/app/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Pages with a query (Show more counts, filters) are views of a page that is already listed.
      // Their combinations never end, so a crawler that follows them keeps the server rendering
      // all day (stability check 2026-12-13: ~4,500 an hour, 13,575 different addresses in 3 h).
      disallow: "/*?",
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
