// Draws a document file to PNG, as an export would: `pnpm doc:render <file.json> <out.png>`.
// An <out.gif> gets the whole loop as a GIF instead.
// Options: --times 0,1.5,3 (one picture per moment, in seconds: out-0.png, out-1.5.png …),
// --scale 2 (pixels per document unit). Needs the dev server (`pnpm dev`, or E2E_BASE_URL).
// It's how a document written outside the editor is looked at before anyone opens it.
import { readFileSync, writeFileSync } from "node:fs";
import { extname, resolve } from "node:path";
import { chromium } from "@playwright/test";

const args = process.argv.slice(2);
const option = (name, fallback) => {
	const at = args.indexOf(`--${name}`);

	if (at === -1) {
		return fallback;
	}

	const [, value] = args.splice(at, 2);

	return value;
};
const times = option("times", "0")
	.split(",")
	.map((text) => Number.parseFloat(text))
	.filter((time) => Number.isFinite(time));
const scale = Number.parseFloat(option("scale", "1"));
const [file, out] = args;

if (!file || !out || times.length === 0) {
	console.error("Usage: pnpm doc:render <file.json> <out.png> [--times 0,1,2] [--scale 1]");
	process.exit(2);
}

const input = JSON.parse(readFileSync(resolve(file), "utf8"));
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";
const browser = await chromium.launch();

try {
	const page = await browser.newPage();

	try {
		await page.goto(baseURL);
	} catch {
		console.error(`No dev server at ${baseURL}. Start one with \`pnpm dev\`.`);
		process.exit(1);
	}

	if (extname(out) === ".gif") {
		// The whole loop as a GIF, as the export dialog makes it.
		const result = await page.evaluate(
			async ({ input, scale }) => {
				const { repairDoc } = await import("/src/doc/checking/repair.ts");
				const { exportDoc } = await import("/src/render/exports/index.ts");
				const doc = repairDoc(input);

				if (!doc) {
					return { error: "Not a document the editor can open. Run `pnpm doc:check` on it." };
				}

				const blob = await exportDoc(doc, { format: "gif", scale, time: 0 });
				const bytes = new Uint8Array(await blob.arrayBuffer());
				let binary = "";

				for (let i = 0; i < bytes.length; i += 0x8000) {
					binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
				}

				return { gif: btoa(binary) };
			},
			{ input, scale },
		);

		if (result.error) {
			console.error(result.error);
			process.exit(1);
		}

		writeFileSync(resolve(out), Buffer.from(result.gif, "base64"));
		console.log(resolve(out));
		times.length = 0;
	}

	for (const time of times) {
		const result = await page.evaluate(
			async ({ input, time, scale }) => {
				const { repairDoc } = await import("/src/doc/checking/repair.ts");
				const { exportDoc } = await import("/src/render/exports/index.ts");
				const doc = repairDoc(input);

				if (!doc) {
					return { error: "Not a document the editor can open. Run `pnpm doc:check` on it." };
				}

				const blob = await exportDoc(doc, { format: "png", scale, time });
				const bytes = new Uint8Array(await blob.arrayBuffer());
				let binary = "";

				for (let i = 0; i < bytes.length; i += 0x8000) {
					binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
				}

				return { png: btoa(binary) };
			},
			{ input, time, scale },
		);

		if (result.error) {
			console.error(result.error);
			process.exit(1);
		}

		const path =
			times.length === 1 ? resolve(out) : resolve(out.replace(extname(out), `-${time}.png`));
		writeFileSync(path, Buffer.from(result.png, "base64"));
		console.log(path);
	}
} finally {
	await browser.close();
}
