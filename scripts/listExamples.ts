import { readdirSync, readFileSync } from "node:fs";

import { nameOfExample } from "../src/editor/examples/exampleNames.ts";

const FOLDER = new URL("../examples/patterns/", import.meta.url);

/**
 * What little a page needs of every example to show and find it, for
 * `vite.config.ts` to write into the build: the files themselves are far too much to load for that.
 */
export const listExamples = () =>
	readdirSync(FOLDER)
		.filter((file) => file.endsWith(".json"))
		.sort()
		.map((file) => {
			const id = file.replace(".json", "");
			const { name, pattern, motion } = JSON.parse(readFileSync(new URL(file, FOLDER), "utf8"));

			return {
				id,
				name: nameOfExample(id, name),
				kind: pattern.kind,
				variant: pattern.variant,
				repeats: pattern.repeats,
				colors: pattern.colors ?? [],
				moves: (motion?.tracks?.length ?? 0) > 0,
			};
		});
