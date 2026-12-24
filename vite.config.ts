import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { cloudflare } from "@cloudflare/vite-plugin";
import babel from "@rolldown/plugin-babel";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite";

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

/** How many example patterns there are, for a page that shows a few without loading them all. */
const exampleCount = () =>
	readdirSync(new URL("./examples/patterns/", import.meta.url)).filter((file) =>
		file.endsWith(".json"),
	).length;

const config = defineConfig({
	define: {
		"import.meta.env.VITE_EXAMPLE_COUNT": JSON.stringify(String(exampleCount())),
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
