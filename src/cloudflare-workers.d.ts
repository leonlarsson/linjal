// The Cloudflare bindings the server uses (wrangler.jsonc), as much of them as it uses: declared
// here rather than with `wrangler types`, whose runtime types clash with the browser's.
declare module "cloudflare:workers" {
	/** A Workers rate limit: at most so many calls a minute for one key. */
	interface IRateLimit {
		limit: (options: { key: string }) => Promise<{ success: boolean }>;
	}
	export const env: {
		/** Documents shared by link; missing where a deployment lacks the binding. */
		USER_DOCS?: import("#/server/userDocs").IUserDocStore;
		/** Patterns shared by short link (`/p/<id>`); missing where a deployment lacks the binding. */
		USER_PATTERNS?: import("#/server/userDocs").IUserDocStore;
		/** At most so many shares a minute from one sender; not in every deployment. */
		USER_DOC_UPLOADS?: IRateLimit;
		/** At most so many checks a minute from one sender (POST /api/check). */
		DOC_CHECKS?: IRateLimit;
		/** A var: "true" pauses sharing (POST answers 503); "false" or missing, not. */
		SHARING_DISABLED?: string | boolean;
	};
}
