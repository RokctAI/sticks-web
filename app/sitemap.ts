import type { MetadataRoute } from "next";
import { SITE_URL } from "@/app/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: `${SITE_URL}/`,
      changeFrequency: "monthly",
      priority: 1,
    },
    ...["terms", "privacy", "data-agreement"].map((id) => ({
      url: `${SITE_URL}/legal/${id}`,
      changeFrequency: "yearly" as const,
      priority: 0.3,
    })),
  ];
}
