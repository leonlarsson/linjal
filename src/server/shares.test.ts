import { describe, expect, it } from "vitest";

import { newDoc } from "#/doc/makers";
import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { randomPattern } from "#/doc/patterns/random";
import { STARTERS } from "#/doc/starters";
import { gradientFromLink, gradientToLink } from "#/editor/gradients/gradientLink";
import { READY_GRADIENTS } from "#/editor/gradients/readyGradients";
import { DEFAULT_GRID, patternFromLink, patternToLink } from "#/editor/patterns/patternLink";
import { isShareId } from "#/lib/shares";

import { sharedPictureAnswer } from "./sharedPicture";
import { shareItemHandlers } from "./shareRoutes";
import {
	deleteShare,
	type IShareMeta,
	type IShareStore,
	readShare,
	ShareRefused,
	share,
} from "./shares";
import { MOST_METADATA_BYTES } from "./sharingControls";

const memoryStore = () => {
	const kept = new Map<string, { value: string; metadata: IShareMeta; ttl?: number }>();
	const store: IShareStore = {
		getWithMetadata: async (key) => {
			const found = kept.get(key);

			return { value: found?.value ?? null, metadata: found?.metadata ?? null };
		},
		put: async (key, value, { expirationTtl, metadata }) => {
			kept.set(key, { value, metadata, ttl: expirationTtl });
		},
		delete: async (key) => {
			kept.delete(key);
		},
	};

	return { store, kept };
};

const ORIGIN = "https://example.test";
const doc = () => JSON.stringify({ ...newDoc(), name: "Harbour" });

describe("documents shared by link", () => {
	it("keep a document under a new unguessable key, for as long as asked, with its links", async () => {
		const { store, kept } = memoryStore();
		const shared = await share(
			store,
			"document",
			doc(),
			604_800,
			ORIGIN,
			new Date("2026-10-31T12:00:00Z"),
		);
		expect(isShareId("document", shared.id)).toBe(true);
		expect(shared.url).toBe(`${ORIGIN}/d/${shared.id}`);
		expect(shared.jsonUrl).toBe(`${ORIGIN}/api/user-docs/${shared.id}`);
		expect(shared.expiresAt).toBe("2026-11-07T12:00:00.000Z");
		const entry = kept.get(shared.id);
		expect(entry?.ttl).toBe(604_800);
		expect(entry?.metadata.title).toBe("Harbour");
		// The delete key itself is never kept, only its hash.
		expect(JSON.stringify(entry)).not.toContain(shared.deleteKey);
		const again = await share(store, "document", doc(), 3600, ORIGIN);
		expect(again.id).not.toBe(shared.id);
	});

	it("keep every starter, and give it back as it went in", async () => {
		const { store } = memoryStore();

		for (const starter of STARTERS) {
			const sent = starter.create();
			const shared = await share(store, "document", JSON.stringify(sent), 3600, ORIGIN);
			const found = await readShare(store, "document", shared.id);
			expect(JSON.parse(found?.text ?? "{}").shapes.length, starter.id).toBe(sent.shapes.length);
		}
	});

	it("refuse what doesn't open, prototype keys and expiries that aren't offered", async () => {
		const { store } = memoryStore();
		await expect(share(store, "document", "not json", 3600, ORIGIN)).rejects.toThrow(ShareRefused);
		const refused = await share(store, "document", '{"shapes": [{"id": 1}]}', 3600, ORIGIN).catch(
			(error: ShareRefused) => error,
		);
		expect(refused).toBeInstanceOf(ShareRefused);
		expect((refused as ShareRefused).problems.length).toBeGreaterThan(0);
		await expect(share(store, "document", doc(), 60, ORIGIN)).rejects.toThrow(/3600/);
		const sneaky = JSON.stringify({ ...JSON.parse(doc()) }).replace(
			/^\{/,
			'{"__proto__": {"polluted": true},',
		);
		const shared = await share(store, "document", sneaky, 3600, ORIGIN);
		expect((await readShare(store, "document", shared.id))?.text).not.toContain("polluted");
	});

	it("keep its metadata under KV's limit whatever its name", async () => {
		const { store, kept } = memoryStore();
		const long = JSON.stringify({ ...JSON.parse(doc()), name: "😀".repeat(3000) });
		const shared = await share(store, "document", long, 3600, ORIGIN);
		const metadata = kept.get(shared.id)?.metadata;
		expect(new TextEncoder().encode(JSON.stringify(metadata)).length).toBeLessThanOrEqual(
			MOST_METADATA_BYTES,
		);
	});

	it("delete only with its key, and say when it's already gone", async () => {
		const { store } = memoryStore();
		const shared = await share(store, "document", doc(), 3600, ORIGIN);
		expect(await deleteShare(store, "document", shared.id, "wrong")).toBe("refused");
		expect(await deleteShare(store, "document", shared.id, shared.deleteKey)).toBe("deleted");
		expect(await deleteShare(store, "document", shared.id, shared.deleteKey)).toBe("gone");
		expect(await readShare(store, "document", "../../etc")).toBeNull();
	});
});

const PICTURE = { settings: DEFAULT_PATTERN, grid: DEFAULT_GRID, width: 1920, height: 1080 };
const patternBody = (picture = { ...PICTURE, settings: randomPattern(7) }) =>
	JSON.stringify({ link: patternToLink(picture) });

describe("patterns shared by short link", () => {
	it("keep a pattern's link under a short id, permanently or for as long as asked", async () => {
		const { store, kept } = memoryStore();
		const forGood = await share(store, "pattern", patternBody(), 0, ORIGIN);
		expect(isShareId("pattern", forGood.id)).toBe(true);
		expect(forGood.id).toHaveLength(12);
		expect(forGood.url).toBe(`${ORIGIN}/p/${forGood.id}`);
		expect(forGood.jsonUrl).toBe(`${ORIGIN}/api/user-patterns/${forGood.id}`);
		expect(forGood.expiresAt).toBeNull();
		expect(kept.get(forGood.id)?.ttl).toBeUndefined();
		const forADay = await share(store, "pattern", patternBody(), 86_400, ORIGIN);
		expect(kept.get(forADay.id)?.ttl).toBe(86_400);
	});

	it("give back what reads as the same pattern, named by its kind", async () => {
		const { store, kept } = memoryStore();
		const picture = { ...PICTURE, settings: randomPattern(11), width: 800, height: 600 };
		const shared = await share(store, "pattern", patternBody(picture), 0, ORIGIN);
		const found = await readShare(store, "pattern", shared.id);
		const read = patternFromLink(found?.text ?? "", PICTURE);
		expect(read).toEqual(patternFromLink(patternToLink(picture), PICTURE));
		expect(kept.get(shared.id)?.metadata.title).toMatch(/^[A-Z]/);
	});

	it("refuse what isn't a pattern, and a document's ids or expiries", async () => {
		const { store } = memoryStore();
		await expect(share(store, "pattern", '{"link": "not a pattern"}', 0, ORIGIN)).rejects.toThrow(
			ShareRefused,
		);
		await expect(share(store, "pattern", doc(), 0, ORIGIN)).rejects.toThrow(ShareRefused);
		await expect(share(store, "document", doc(), 0, ORIGIN)).rejects.toThrow(/not 0/);
		const document = await share(store, "document", doc(), 3600, ORIGIN);
		expect(await readShare(store, "pattern", document.id)).toBeNull();
	});
});

describe("gradients shared by short link", () => {
	const [{ gradient }] = READY_GRADIENTS;
	const body = JSON.stringify({ link: gradientToLink(gradient) });

	it("keep a gradient apart from the patterns in the same store, and give it back as it was", async () => {
		const { store, kept } = memoryStore();
		const shared = await share(store, "gradient", body, 0, ORIGIN);
		expect(shared.url).toBe(`${ORIGIN}/g/${shared.id}`);
		expect([...kept.keys()]).toEqual([`gradient:${shared.id}`]);
		expect(await readShare(store, "pattern", shared.id)).toBeNull();
		const found = await readShare(store, "gradient", shared.id);
		expect(gradientFromLink(found?.text ?? "")).toEqual(gradient);
		await expect(share(store, "gradient", patternBody(), 0, ORIGIN)).rejects.toThrow(ShareRefused);
		expect(await deleteShare(store, "gradient", shared.id, shared.deleteKey)).toBe("deleted");
		expect(kept.size).toBe(0);
	});

	it("are previewed in their own colors, and only while they're there", async () => {
		const { store } = memoryStore();
		const shared = await share(store, "gradient", body, 0, ORIGIN);
		const answer = await sharedPictureAnswer(shared.id, store);
		expect(answer.headers.get("Content-Type")).toBe("image/png");
		const png = Buffer.from(await answer.arrayBuffer());
		expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([600, 315]);
		expect(png.length).toBeLessThan(600_000);
		expect((await sharedPictureAnswer("AAAAAAAAAAAA", store)).status).toBe(404);
	});
});

describe("a new share's id", () => {
	it("is never one a share already has: a taken one is passed over", async () => {
		const { store, kept } = memoryStore();
		const asked: string[] = [];
		const read = store.getWithMetadata;
		store.getWithMetadata = async (key, type) => {
			asked.push(key);

			return asked.length === 1 ? { value: "someone else's", metadata: null } : read(key, type);
		};
		const shared = await share(store, "pattern", patternBody(), 0, ORIGIN);
		expect(asked).toHaveLength(2);
		expect(shared.id).toBe(asked[1]);
		expect(kept.has(asked[0])).toBe(false);
	});
});

describe("reading and deleting a share by its address", () => {
	const handlers = (store: IShareStore) => shareItemHandlers("pattern", () => ({ store }));

	it("answers 400 for an id that can't be one, and 404 for one that's gone", async () => {
		const { store } = memoryStore();
		const { GET, DELETE } = handlers(store);
		const bad = await GET({ params: { id: "not-an-id" } });
		expect(bad.status).toBe(400);
		expect((await bad.json()).error).toMatch(/12 base64url characters/);
		expect((await GET({ params: { id: "AAAAAAAAAAAA" } })).status).toBe(404);
		const request = new Request("https://linjal.app/api/user-patterns/x", { method: "DELETE" });
		expect((await DELETE({ params: { id: "x" }, request })).status).toBe(400);
	});

	it("reads one that's there as its long link", async () => {
		const { store } = memoryStore();
		const shared = await share(store, "pattern", patternBody(), 3600, ORIGIN);
		const found = await handlers(store).GET({ params: { id: shared.id } });
		expect(found.status).toBe(200);
		expect(found.headers.get("X-Share-Expires")).toBe(shared.expiresAt);
		expect(await found.text()).toMatch(/^[\w-]+$/);
	});
});
