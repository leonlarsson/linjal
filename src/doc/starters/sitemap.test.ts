import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

import { APP_URL } from "#/lib/app";

import { STARTERS } from ".";

it("every template with a drawing in it has a picture its link is previewed with", () => {
	for (const { id, isEmpty, create } of STARTERS) {
		expect(create().shapes.length === 0, id).toBe(isEmpty === true);
		expect(existsSync(`public/og-templates/${id}.jpg`), id).toBe(!isEmpty);
	}
});

it("the site map lists every template that has a drawing in it", () => {
	const listed = [...readFileSync("public/sitemap.xml", "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)]
		.map(([, address]) => address)
		.filter((address) => address.startsWith(`${APP_URL}/template/`));
	const drawn = STARTERS.filter((starter) => starter.create().shapes.length > 0);
	expect(listed).toEqual(drawn.map((starter) => `${APP_URL}/template/${starter.id}`));
});
