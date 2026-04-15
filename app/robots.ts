import { MetadataRoute } from 'next';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://nativo.eu';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/api/',
          '/auth/',
          '/messages/',
          '/my-requests/',
          '/notifications/',
          '/profile/',
          '/provider/edit/',
          '/provider/verification/',
          '/favorites/',
          '/reset-password/',
          '/verify-email/',
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
