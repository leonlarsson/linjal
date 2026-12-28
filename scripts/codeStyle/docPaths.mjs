import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Addresses the site answers, and files a reader makes themselves.
const NOT_FILES = new Set([
	"/guide.md",
	"/pixel-art.md",
	"/schema.json",
	".linjal.json",
	"name.linjal.json",
	"e2e/debug.spec.ts",
	"manifest.json",
]);

const FILE = /^[\w#./$-]+\.(tsx?|mjs|css|json|md)$/;
const MODULE = /^#\/[\w./-]+$/;

/** The files named in the guides that aren't there, as `{ path, line, fault }`. */
export const missingPathsIn = (root) => {
	const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard"], {
		cwd: root,
		encoding: "utf8",
	})
		.split("\n")
		.filter((file) => file !== "" && existsSync(join(root, file)));

	const isThere = (name) => {
		const path = name.replace(/^#\//, "src/").replace(/^\.\//, "");
		const known = (wanted) => files.some((file) => file === wanted || file.endsWith(`/${wanted}`));

		return MODULE.test(name)
			? [path, `${path}.ts`, `${path}.tsx`, `${path}/index.ts`].some(known)
			: known(path);
	};

	return files
		.filter((file) => file.endsWith(".md"))
		.flatMap((path) =>
			readFileSync(join(root, path), "utf8")
				.split("\n")
				.flatMap((text, at) =>
					[...text.matchAll(/`([^`]+)`/g)]
						.map(([, name]) => name)
						.filter((name) => (FILE.test(name) || MODULE.test(name)) && !NOT_FILES.has(name))
						.filter((name) => !isThere(name))
						.map((name) => ({ path, line: at + 1, fault: `there's no ${name}` })),
				),
		);
};
