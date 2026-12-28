// Runs a builder (a TypeScript file that exports `build`, a function returning a document)
// and writes the document it makes: `pnpm doc:build <builder.ts> <out.json>`. The builder may
// import anything under src/ by the `#/` alias (the shape makers, the starters' drawing kit).
// What it made is checked on the way out, as `pnpm doc:check` would.
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const [builder, out] = process.argv.slice(2);

if (!builder || !out) {
	console.error("Usage: pnpm doc:build <builder.ts> <out.json>");
	process.exit(2);
}

const server = await createServer({
	root,
	configFile: false,
	logLevel: "silent",
	appType: "custom",
	server: { middlewareMode: true, hmr: false, ws: false, fs: { strict: false } },
	optimizeDeps: { noDiscovery: true },
	resolve: { alias: { "#": resolve(root, "src") } },
});

try {
	const made = await server.ssrLoadModule(resolve(builder));

	if (typeof made.build !== "function") {
		console.error("The builder must export a function named `build` that returns a document.");
		process.exit(2);
	}

	const { checkDoc } = await server.ssrLoadModule("/src/doc/checking/check.ts");
	// As a file has it: plain JSON, with nothing a file couldn't hold.
	const doc = JSON.parse(JSON.stringify(await made.build()));
	const { blocksForUnknown } = await server.ssrLoadModule("/src/doc/pixels/blockLoader.ts");
	await blocksForUnknown(doc);
	const result = checkDoc(doc);
	const list = (title, lines) => {
		if (lines.length > 0) {
			console.log(`\n${title}`);

			for (const line of lines) {
				console.log(`  - ${line}`);
			}
		}
	};
	list("Errors (why it won't open):", result.errors);
	list("Warnings (dropped, ignored or never drawn):", result.warnings);
	list("Notes (worth a look):", result.notes);

	if (!result.opens) {
		console.error("\nNot written: it would not open.");
		process.exitCode = 1;
	} else {
		writeFileSync(resolve(out), JSON.stringify(doc));
		console.log(
			`\nWrote ${resolve(out)}: ${Object.entries(result.summary)
				.map(([name, count]) => `${name} ${count}`)
				.join(", ")}`,
		);
	}
} finally {
	await server.close();
}
