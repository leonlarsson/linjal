import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cloudflare } from "@cloudflare/vite-plugin";
import babel from "@rolldown/plugin-babel";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite";

import { listExamples } from "./scripts/listExamples.ts";

/** What git says, or nothing where there's no repo (a downloaded copy of the source). */
const git = (...args: string[]) => {
	try {
		return execFileSync("git", args, {
			encoding: "utf8",
			stdio: ["ignore", "pipe", "ignore"],
		}).trim();
	} catch {
		return "";
	}
};

/** Everything a picture the server draws depends on: git's own names for these folders, each a hash of what's in it. */
const DRAWN_BY = ["src/doc", "src/lib", "src/server", "src/routes/api", "pnpm-lock.yaml"];
const drawnBy = DRAWN_BY.map((path) => git("rev-parse", `HEAD:${path}`));

const config = defineConfig({
	define: {
		// What the server's kept pictures are kept under (`server/kept.ts`), nothing where git can't say.
		"import.meta.env.VITE_DRAWN_BY": JSON.stringify(
			drawnBy.includes("") ? "" : createHash("sha256").update(drawnBy.join()).digest("hex"),
		),
		// What the patterns' start page picks its examples from (`editor/shownExamples.ts`).
		"import.meta.env.VITE_EXAMPLES": JSON.stringify(listExamples()),
		// Which commit this is and when it's from, for the About screen (`lib/version.ts`).
		"import.meta.env.VITE_APP_COMMIT": JSON.stringify(git("rev-parse", "HEAD")),
		"import.meta.env.VITE_APP_COMMITTED_AT": JSON.stringify(git("log", "-1", "--format=%ct")),
	},
	resolve: { tsconfigPaths: true },
	plugins: [
		cloudflare({ viteEnvironment: { name: "ssr" } }),

		tanstackStart(),
		viteReact(),
		// React Compiler: components and hooks memoised for us, so what didn't change isn't drawn again.
		babel({ presets: [reactCompilerPreset()] }),
	],
});

export default config;
