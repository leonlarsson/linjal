import { afterEach, expect, test, vi } from "vitest";

import { askForVideo, canExportVideo } from "./formats";

afterEach(() => vi.unstubAllGlobals());

/** A browser whose encoder makes some kinds of film, and throws at those it has never heard of. */
const encoderOf = (...codecs: string[]) => ({
	isConfigSupported: async ({ codec }: VideoEncoderConfig) => {
		if (codec.startsWith("av01")) {
			throw new TypeError("never heard of it");
		}

		return { supported: codecs.includes(codec) };
	},
});

test("video is offered by a browser that makes any kind of film, and by no other", async () => {
	expect(await askForVideo()).toBe(false);

	vi.stubGlobal("VideoEncoder", encoderOf());
	expect(await askForVideo()).toBe(false);
	expect(canExportVideo()).toBe(false);

	vi.stubGlobal("VideoEncoder", encoderOf("vp8"));
	expect(await askForVideo()).toBe(true);
	expect(canExportVideo()).toBe(true);
});
