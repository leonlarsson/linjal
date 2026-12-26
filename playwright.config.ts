import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests: the editor in headless Chromium, against the dev server (the one already
 * running on :3100, else one started here). E2E_BASE_URL points them at another dev server.
 */
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";

/**
 * Every test is a first visit, so what's offered once (a tour) is marked as had, and the pattern
 * generator shows its column of settings, not the simple view a first visit has.
 */
const storageState = {
	cookies: [],
	origins: [
		{
			origin: new URL(baseURL).origin,
			localStorage: [
				{ name: "linjal:toured:patterns", value: "1" },
				{ name: "linjal:pattern-settings", value: "all" },
			],
		},
	],
};

export default defineConfig({
	testDir: "e2e",
	timeout: 60_000,
	expect: { timeout: 10_000 },
	workers: process.env.CI ? 2 : 3,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
	use: {
		baseURL,
		storageState,
		viewport: { width: 1440, height: 900 },
		trace: "retain-on-failure",
		screenshot: "only-on-failure",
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
