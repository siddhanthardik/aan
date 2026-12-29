import type { APIRoute } from "astro";
import { getEmDashCollection } from "emdash";

export const prerender = false;

function escapeXml(str: string): string {
	return str
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");
}

export const GET: APIRoute = async ({ url }) => {
	const origin = url.origin;
	const staticPaths = [
		"/",
		"/about",
		"/departments",
		"/doctors",
		"/gallery",
		"/posts",
		"/contact",
	];

	const [{ entries: posts }, { entries: pages }] = await Promise.all([
		getEmDashCollection("posts", { limit: 100 }),
		getEmDashCollection("pages", { limit: 100 }),
	]);

	const urls = new Map<string, string | undefined>();
	for (const p of staticPaths) {
		urls.set(`${origin}${p}`, undefined);
	}
	for (const page of pages) {
		const path = page.id === "about" ? "/about" : `/${page.id}`;
		urls.set(`${origin}${path}`, page.data.updatedAt?.toISOString());
	}
	for (const post of posts) {
		urls.set(`${origin}/posts/${post.id}`, post.data.updatedAt?.toISOString());
	}

	const entries = Array.from(urls.entries())
		.map(([loc, lastmod]) => {
			const lastmodTag = lastmod ? `<lastmod>${escapeXml(lastmod)}</lastmod>` : "";
			return `<url><loc>${escapeXml(loc)}</loc>${lastmodTag}</url>`;
		})
		.join("");

	const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</urlset>`;

	return new Response(xml, {
		status: 200,
		headers: {
			"Content-Type": "application/xml; charset=utf-8",
			"Cache-Control": "public, max-age=300",
		},
	});
};
