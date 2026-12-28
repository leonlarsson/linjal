// Answers what a program that draws asks first (the lists, the sheets, the blocks, the examples and
// the palettes) once, as the site is built, by the routes themselves. Each answer, and each building
// built for one, is a file beside the site's own, which `server/kept.ts` looks for before it draws.
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createServer, type Plugin } from "vite";

type TGet = (asked: { request: Request; params: { _splat?: string } }) => Promise<Response>;

/** The routes' folder of each kind of address: the list, and one of what's in it. */
const API = "/src/routes/api";

/** A stand-in for the data center's cache, which holds what the routes keep. */
const newStore = () => {
	const kept = new Map<string, Response>();

	return {
		kept,
		cache: {
			match: async (address: string) => kept.get(address)?.clone(),
			put: async (address: string, response: Response) => {
				kept.set(address, response);
			},
		},
	};
};

/** What the server's code asks of Cloudflare, here. */
const cloudflareHere = (work: Promise<unknown>[]): Plugin => {
	Object.assign(globalThis, { __finishAhead: (done: Promise<unknown>) => work.push(done) });

	return {
		name: "cloudflare-here",
		enforce: "pre",
		resolveId: (id) => (id === "cloudflare:workers" ? "\0cloudflare-here" : null),
		load: (id) =>
			id === "\0cloudflare-here"
				? "export const env = {}; export const waitUntil = globalThis.__finishAhead;"
				: null,
	};
};

/** Writes them into a folder of the built site, and says how many there are. */
export const drawAhead = async (root: string, folder: string) => {
	const { kept, cache } = newStore();
	const work: Promise<unknown>[] = [];
	Object.defineProperty(globalThis, "caches", { value: { default: cache }, configurable: true });
	const server = await createServer({
		root,
		configFile: false,
		mode: "production",
		logLevel: "error",
		appType: "custom",
		server: { middlewareMode: true, hmr: false, ws: false },
		optimizeDeps: { noDiscovery: true },
		resolve: { alias: { "#": resolve(root, "src") } },
		define: { "import.meta.env.VITE_DRAWN_BY": JSON.stringify("ahead") },
		plugins: [cloudflareHere(work)],
	});

	try {
		const { APP_URL } = await server.ssrLoadModule("/src/lib/app.ts");
		const ask = async (route: string, path: string, splat?: string) => {
			const { Route } = await server.ssrLoadModule(`${API}/${route}`);
			const get: TGet = Route.options.server.handlers.GET;
			const request = new Request(`${APP_URL}/api/${path}`);
			const answer = await get({ request, params: { _splat: splat } });

			if (answer.status !== 200) {
				throw new Error(`/api/${path} answered ${answer.status}: ${await answer.text()}`);
			}
		};
		const { loadBlocks } = await server.ssrLoadModule("/src/doc/pixels/blockLoader.ts");
		const { PIXEL_EXAMPLES } = await server.ssrLoadModule("/src/doc/pixels/examples.ts");
		const { PIXEL_PALETTES } = await server.ssrLoadModule("/src/doc/pixels/ramps.ts");
		const { BLOCK_GROUPS, versionsOf } = await loadBlocks();

		await ask("pixel-blocks/index.ts", "pixel-blocks");

		for (const { name, blocks } of BLOCK_GROUPS) {
			const group = encodeURIComponent(name);
			await ask("pixel-blocks/index.ts", `pixel-blocks?group=${group}`);
			await ask("pixel-blocks/$.ts", `pixel-blocks/sheet.png?group=${group}`, "sheet.png");

			for (const block of blocks) {
				const versions = versionsOf(block).map(({ id }: { id: string }) => `${block.id}/${id}`);

				for (const asked of [block.id, ...versions].flatMap((one) => [one, `${one}.png`])) {
					await ask("pixel-blocks/$.ts", `pixel-blocks/${asked}`, asked);
				}
			}
		}

		for (const [folderOf, all] of [
			["pixel-examples", PIXEL_EXAMPLES],
			["pixel-palettes", PIXEL_PALETTES],
		]) {
			for (const { id } of all) {
				for (const asked of [id, `${id}.png`]) {
					await ask(`${folderOf}/$.ts`, `${folderOf}/${asked}`, asked);
				}
			}
		}

		await Promise.all(work);
		mkdirSync(folder, { recursive: true });

		for (const [address, response] of kept) {
			// Its headers on the first line, then what it says.
			const headers = `${JSON.stringify([...response.headers])}\n`;
			const body = Buffer.from(await response.arrayBuffer());
			const name = address.slice(address.lastIndexOf("/") + 1);
			writeFileSync(resolve(folder, name), Buffer.concat([Buffer.from(headers), body]));
		}

		return kept.size;
	} finally {
		await server.close();
	}
};
