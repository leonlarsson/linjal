import { defineConfig, devices } from "@playwright/test";

/**
 * The performance bench (`pnpm bench`, see PERFORMANCE.md): the editor and the patterns page
 * driven frame by frame against the dev server, one run at a time so runs don't share the
 * machine. Not part of `pnpm e2e`. `BENCH_GPU=1` opens a real window on the graphics card.
 */
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";
const onGpu = process.env.BENCH_GPU === "1";

export default defineConfig({
	testDir: ".",
	testMatch: "*.bench.ts",
	timeout: 900_000,
	workers: 1,
	reporter: "list",
	use: {
		baseURL,
		viewport: { width: 1440, height: 900 },
		headless: !onGpu,
		launchOptions: onGpu
			? {
					args: [
						"--use-gl=angle",
						"--use-angle=gl-egl",
						"--ignore-gpu-blocklist",
						"--enable-gpu-rasterization",
					],
				}
			: undefined,
	},
	projects: [
		{
			name: "chromium",
			use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
		},
	],
	webServer: {
		command: "pnpm dev",
		url: baseURL,
		reuseExistingServer: true,
		timeout: 120_000,
	},
});
