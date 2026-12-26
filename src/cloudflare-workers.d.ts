// The Cloudflare bindings the server uses (wrangler.jsonc), as much of them as it uses: declared
// here rather than with `wrangler types`, whose runtime types clash with the browser's.
declare module "cloudflare:workers" {
	/** A Workers rate limit: at most so many calls a minute for one key. */
	interface IRateLimit {
		limit: (options: { key: string }) => Promise<{ success: boolean }>;
	}
	/** Lets something finish after the answer is sent. */
	export const waitUntil: (work: Promise<unknown>) => void;
	export const env: {
		/** The site's own files, among them what the build drew ahead (`server/kept.ts`). */
		ASSETS?: { fetch: (address: string) => Promise<Response> };
		/** Documents shared by link (`/d/<id>`); missing where a deployment lacks the binding. */
		USER_DOCS?: import("#/server/shares").IShareStore;
		/** Patterns shared by short link (`/p/<id>`); missing where a deployment lacks the binding. */
		USER_PATTERNS?: import("#/server/shares").IShareStore;
		/** At most so many shares a minute from one sender; not in every deployment. */
		USER_DOC_UPLOADS?: IRateLimit;
		/** At most so many pattern shares a minute from one sender; not in every deployment. */
		USER_PATTERN_UPLOADS?: IRateLimit;
		/** At most so many checks a minute from one sender (POST /api/check). */
		DOC_CHECKS?: IRateLimit;
		/** A var: "true" pauses sharing (POST answers 503); "false" or missing, not. */
		SHARING_DISABLED?: string | boolean;
	};
}
