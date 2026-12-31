import { describe, expect, it } from "vitest";

import { spreadOut } from "#/doc/gradients/gradientColors";
import type { TGradient } from "#/doc/gradients/gradientSchema";

import { COLOR_WRITINGS } from "./writtenColors";

describe("colors that are copied", () => {
	const three = { colors: spreadOut(["#12224f", "#0a9396", "#a8e6cf"]), blend: "even" as const };
	const written = (id: string, one: Pick<TGradient, "colors" | "blend"> = three) =>
		COLOR_WRITINGS.find((writing) => writing.id === id)?.write(one) ?? "";

	it("are written as a list, as variables and as a gradient", () => {
		expect(written("hex")).toBe("#12224f, #0a9396, #a8e6cf");
		expect(written("variables")).toBe(
			"--color-1: #12224f;\n--color-2: #0a9396;\n--color-3: #a8e6cf;",
		);
		expect(written("gradient")).toBe(
			"linear-gradient(in oklab 90deg, #12224f 0%, #0a9396 50%, #a8e6cf 100%)",
		);
		expect(written("gradient", { ...three, blend: "crisp" })).toBe(
			"linear-gradient(90deg, #12224f 0% 25%, #0a9396 25% 75%, #a8e6cf 75% 100%)",
		);
	});

	it("say more of a blend CSS has no words for", () => {
		const colors = written("gradient", { ...three, blend: "rich" }).match(/#\w{6}/g) ?? [];
		expect(colors.length).toBeGreaterThan(8);
		expect(colors.at(-1)).toBe("#a8e6cf");
	});
});
