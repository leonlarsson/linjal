// Checks a document file before it's opened in the editor: `pnpm doc:check <file.json>`.
// Says whether it opens, what in it would be dropped or never drawn, and what it holds
// (`checkDoc()` in src/doc/checking/check.ts). Exits with 1 when it wouldn't open.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const file = process.argv[2];

if (!file) {
	console.error("Usage: pnpm doc:check <file.json>");
	process.exit(2);
}

let input;

try {
	input = JSON.parse(readFileSync(resolve(file), "utf8"));
} catch (error) {
	console.error(`Not JSON: ${error.message}`);
	process.exit(1);
}

// Vite loads the checker straight from the TypeScript source, with the app's own `#/` alias.
const server = await createServer({
	root,
	configFile: false,
	logLevel: "silent",
	appType: "custom",
	server: { middlewareMode: true, hmr: false, ws: false },
	optimizeDeps: { noDiscovery: true },
	resolve: { alias: { "#": resolve(root, "src") } },
});

try {
	const { checkDoc } = await server.ssrLoadModule("/src/doc/checking/check.ts");
	const { blocksForUnknown } = await server.ssrLoadModule("/src/doc/pixels/blockLoader.ts");
	await blocksForUnknown(input);
	const result = checkDoc(input);
	const list = (title, lines) => {
		if (lines.length > 0) {
			console.log(`\n${title}`);

			for (const line of lines) {
				console.log(`  - ${line}`);
			}
		}
	};
	console.log(result.opens ? "Opens." : "Does not open.");
	list("Errors (why it won't open):", result.errors);
	list("Warnings (dropped, ignored or never drawn):", result.warnings);
	list("Notes (worth a look):", result.notes);

	if (result.summary) {
		console.log(
			`\nHolds: ${Object.entries(result.summary)
				.map(([name, count]) => `${name} ${count}`)
				.join(", ")}`,
		);
	}

	process.exitCode = result.opens ? 0 : 1;
} finally {
	await server.close();
}
