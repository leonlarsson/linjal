import { readFileSync } from "node:fs";
import { vi } from "vitest";

/** For tests: a font's file, asked for by its address, is read from where it's installed. */
export const readFontsFromDisk = () => {
	vi.stubGlobal("fetch", async (address: string) => {
		const path = address.replace(/^\/@fs/, "").replace(/^\/(?=node_modules\/)/, "");
		const data = readFileSync(path);
		return new Response(new Uint8Array(data));
	});
};
