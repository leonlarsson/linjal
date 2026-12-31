import type { Page } from "@playwright/test";

import { expect, test } from "./editor";

// It plays all along, which takes long to draw where there's no graphics card.
test.use({ viewport: { width: 960, height: 600 } });

/** Gives the page a microphone that hears a drum twice a second, or one that can't be used. */
const withMicrophone = (page: Page, refusal?: string) =>
	page.addInitScript((why) => {
		const streams: MediaStream[] = [];
		Object.assign(window, { heardStreams: streams });
		navigator.mediaDevices.getUserMedia = async () => {
			if (why) {
				throw new DOMException("", why);
			}

			const context = new AudioContext();
			const microphone = context.createMediaStreamDestination();

			for (let beat = 1; beat < 60; beat++) {
				const [drum, level] = [context.createOscillator(), context.createGain()];
				const at = context.currentTime + beat / 2;
				drum.frequency.value = 60;
				level.gain.setValueAtTime(0.3, at);
				level.gain.exponentialRampToValueAtTime(0.001, at + 0.3);
				drum.connect(level).connect(microphone);
				drum.start(at);
				drum.stop(at + 0.35);
			}

			streams.push(microphone.stream);

			return microphone.stream;
		};
	}, refusal);

/** Whether each microphone that was ever on still is. */
const microphones = (page: Page) =>
	page.evaluate(() =>
		(window as unknown as { heardStreams: MediaStream[] }).heardStreams.map((stream) =>
			stream.getTracks().some(({ readyState }) => readyState === "live"),
		),
	);

const open = async (page: Page) => {
	await page.goto("/gradients/editor#lilac-hills");
	await expect(page.getByRole("application", { name: "Gradient" })).toBeVisible();
};

test("a gradient moves to the room, whose microphone is off whenever it isn't played or in sight", async ({
	page,
}) => {
	await withMicrophone(page);
	await open(page);
	const room = page.getByRole("region", { name: "The room" });
	const press = (name: string) => page.getByRole("button", { name, exact: true }).click();
	expect(await microphones(page)).toEqual([]);

	await press("Listen to the room");
	await expect(room.getByRole("status")).toHaveText("Listening");
	expect(await microphones(page)).toEqual([true]);
	const picture = () => page.screenshot({ clip: { x: 200, y: 200, width: 120, height: 90 } });
	const before = await picture();
	await expect.poll(async () => (await picture()).equals(before)).toBe(false);

	await press("Pause");
	await expect(room.getByRole("status")).toHaveText("Paused");
	expect(await microphones(page)).toEqual([false]);
	await press("Play");
	await expect(room.getByRole("status")).toHaveText("Listening");
	expect(await microphones(page)).toEqual([false, true]);

	// In full screen it goes on, and how it's followed is still at hand.
	await page.keyboard.press("f");
	await expect(page.getByRole("button", { name: "Leave full screen" })).toBeVisible();
	await expect(room.getByRole("slider", { name: "Strength" })).toBeVisible();
	expect(await microphones(page)).toEqual([false, true]);
	await page.keyboard.press("Escape");

	const [isOn] = await page.evaluate(() => {
		Object.defineProperty(document, "hidden", { value: true, configurable: true });
		document.dispatchEvent(new Event("visibilitychange"));
		const { heardStreams } = window as unknown as { heardStreams: MediaStream[] };

		return [heardStreams[1].getTracks()[0].readyState];
	});
	expect(isOn).toBe("ended");
	await expect(room.getByRole("status")).toHaveText("Paused");

	await press("Stop listening");
	await expect(room).toHaveCount(0);
	// Nothing that was heard is a change to the gradient.
	await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
});

test("a microphone that isn't allowed is said to be, and nothing plays", async ({ page }) => {
	await withMicrophone(page, "NotAllowedError");
	await open(page);
	await page.getByRole("button", { name: "Listen to the room" }).click();
	await expect(page.getByText("The microphone isn't allowed").first()).toBeVisible();
	await expect(page.getByRole("region", { name: "The room" })).toHaveCount(0);
	await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
});

test("one that roams goes on listening to the room, and without it once that's over or out of sight", async ({
	page,
}) => {
	await withMicrophone(page);
	await open(page);
	const press = (name: string) => page.getByRole("button", { name, exact: true }).click();
	const bar = page.getByRole("toolbar", { name: "Roam" });
	const listens = bar.getByRole("status");
	await press("Listen to the room");
	await expect(page.getByRole("region", { name: "The room" })).toBeVisible();
	await expect.poll(() => microphones(page)).toEqual([true]);

	// The same microphone, which isn't asked for again.
	await press("Roam");
	await expect(listens).toHaveText("Listening");
	await expect(bar.getByRole("slider", { name: "Strength" })).toBeVisible();
	expect(await microphones(page)).toEqual([true]);

	await page.keyboard.press("Space");
	await expect(listens).toHaveText("Paused");
	expect(await microphones(page)).toEqual([false]);
	await page.keyboard.press("Space");
	await expect(listens).toHaveText("Listening");
	expect(await microphones(page)).toEqual([false, true]);

	await page.evaluate(() => {
		Object.defineProperty(document, "hidden", { value: true, configurable: true });
		document.dispatchEvent(new Event("visibilitychange"));
		Object.defineProperty(document, "hidden", { value: false, configurable: true });
		document.dispatchEvent(new Event("visibilitychange"));
	});
	await expect(listens).toHaveCount(0);
	expect(await microphones(page)).toEqual([false, false]);
	await expect(bar.getByRole("button", { name: "Pause", exact: true })).toBeAttached();

	await page.mouse.move(300, 200);
	await bar.getByRole("button", { name: "Listen to the room" }).click();
	await expect(listens).toHaveText("Listening");
	await page.mouse.move(320, 200);
	await bar.getByRole("button", { name: "Close", exact: true }).click();
	await expect(bar).toBeHidden();
	expect(await microphones(page)).toEqual([false, false, false]);
	await expect(page.getByRole("region", { name: "The room" })).toHaveCount(0);
});

test("one that roams goes on where the microphone isn't allowed", async ({ page }) => {
	await withMicrophone(page, "NotAllowedError");
	await open(page);
	await page.getByRole("button", { name: "Roam", exact: true }).click();
	const bar = page.getByRole("toolbar", { name: "Roam" });
	await bar.getByRole("button", { name: "Listen to the room" }).click();
	await expect(page.getByText("The microphone isn't allowed").first()).toBeVisible();
	await expect(bar.getByRole("status")).toHaveCount(0);
	await expect(bar.getByRole("button", { name: "Pause", exact: true })).toBeAttached();
});
