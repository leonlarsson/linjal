import { expect, test, vi } from "vitest";

const madeAtImport = vi.hoisted(() => {
	const made = new Set<string>();
	/** Notes who asked, from the line that did outward, unless it's a package alone. */
	const note = (what: string) => {
		const lines = (new Error().stack ?? "")
			.split("\n")
			.filter((line) => /\/src\/(?!serverStart\.test|doc\/ids)/.test(line))
			.map((line) => line.replace(/^.*\/(src\/[^)]*)\)?$/, "$1"));

		if (lines.length > 0) {
			made.add([what, ...lines.slice(0, 8)].join(" < "));
		}
	};

	return { made, note };
});

// Ids are cut from random bytes drawn many at a time, so it's the ids that are asked about: only
// the first of them would show in the bytes.
vi.mock("#/doc/ids", () => {
	let count = 0;

	return {
		newId: () => {
			madeAtImport.note("an id");
			count += 1;

			return `id${count}`;
		},
	};
});

/**
 * The Workers runtime refuses random numbers, timers and requests while a module is imported, and
 * then the server sends that page without its picture. The dev server lets them pass, so only this
 * tells: what a page needs of the kind is made when it's first asked for.
 */
test("no page makes an id or a random number, or asks the time, as its modules are imported", async () => {
	const { made, note } = madeAtImport;
	const noting = <T extends object, K extends keyof T & string>(owner: T, name: K) => {
		const real = owner[name] as (...args: unknown[]) => unknown;
		const noted = (...args: unknown[]) => {
			note(name);

			return real.apply(owner, args);
		};
		vi.spyOn(owner, name as never).mockImplementation(noted as never);
	};
	noting(Math, "random");
	noting(Date, "now");
	noting(crypto, "getRandomValues");
	noting(crypto, "randomUUID");
	noting(globalThis, "setTimeout");
	noting(globalThis, "setInterval");
	noting(globalThis, "fetch");
	const modules = import.meta.glob([
		"./routes/**/*.tsx",
		// What a page only asks for as it's drawn.
		"./{doc,editor,ui}/**/*.{ts,tsx}",
		"!./**/*.test.ts",
	]);

	for (const load of Object.values(modules)) {
		await load();
	}

	vi.restoreAllMocks();
	expect([...made]).toEqual([]);
}, 60_000);
