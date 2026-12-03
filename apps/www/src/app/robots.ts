import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

/** `/robots.txt`: every page can be crawled except the API routes (docs search), and it points to the sitemap. */
export default function robots(): MetadataRoute.Robots {
	return {
		rules: { allow: '/', disallow: '/api/', userAgent: '*' },
		sitemap: `${SITE_URL}/sitemap.xml`,
	};
}
