import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: ['/api/test/', '/api/profile'] }, sitemap: 'https://scan.zutphen.online/sitemap.xml' };
}
