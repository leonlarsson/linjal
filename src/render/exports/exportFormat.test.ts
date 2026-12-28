import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { newDoc, rectShape } from "#/doc/makers";
import type { TDoc } from "#/doc/schema";

import { rememberExportFormat, startingFormatOf } from "./exportFormat";

const still = newDoc({ width: 400, height: 300, shapes: [rectShape(0, 0, 50, 50)] });

const moving = (patch: Partial<TDoc> = {}): TDoc => {
	const doc = newDoc({ width: 400, height: 300, shapes: [rectShape(0, 0, 50, 50)], ...patch });
	const keys = [0, 1].map((time) => ({
		id: `k${time}`,
		time,
		value: time * 90,
		ease: "linear" as const,
	}));
	const track = { id: "t", shapeId: doc.shapes[0].id, property: "transform.rotation", keys };

	return { ...doc, animation: { ...doc.animation, duration: 3, tracks: [track] } } as TDoc;
};

describe("the format the export dialog opens on", () => {
	beforeEach(() => {
		const kept = new Map<string, string>();
		vi.stubGlobal("localStorage", {
			getItem: (key: string) => kept.get(key) ?? null,
			setItem: (key: string, value: string) => kept.set(key, value),
		});
		vi.stubGlobal("VideoEncoder", class {});
	});
	afterEach(() => vi.unstubAllGlobals());

	it("is a PNG for a drawing that's still, and one that moves for one that does", () => {
		expect(startingFormatOf(still)).toBe("png");
		expect(startingFormatOf(moving())).toBe("gif");
		expect(startingFormatOf(moving({ width: 1920, height: 1080 }))).toBe("video");
	});

	it("is the one last used for a drawing like it, still or moving", () => {
		rememberExportFormat(still, "svg");
		expect(startingFormatOf(still)).toBe("svg");
		expect(startingFormatOf(moving())).toBe("gif");
		rememberExportFormat(moving(), "spriteSheet");
		expect(startingFormatOf(moving())).toBe("spriteSheet");
		expect(startingFormatOf(still)).toBe("svg");
	});

	it("moves when an animation was asked for, whatever was last used", () => {
		rememberExportFormat(moving(), "png");
		expect(startingFormatOf(moving())).toBe("png");
		expect(startingFormatOf(moving(), "animation")).toBe("gif");
	});

	it("is on paper when a print was asked for, whatever was last used", () => {
		rememberExportFormat(moving(), "gif");
		expect(startingFormatOf(moving(), "print")).toBe("pdf");
	});

	it("isn't a video where the browser can't make one, or anything it doesn't know", () => {
		rememberExportFormat(moving(), "video");
		expect(startingFormatOf(moving())).toBe("video");
		vi.stubGlobal("VideoEncoder", undefined);
		expect(startingFormatOf(moving())).toBe("gif");
		localStorage.setItem("linjal:export-format-still", "bmp");
		expect(startingFormatOf(still)).toBe("png");
	});
});
