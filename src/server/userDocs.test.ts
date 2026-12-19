import { describe, expect, it } from "vitest";

import { newDoc } from "#/doc/makers";
import { STARTERS } from "#/doc/starters";

import { MOST_METADATA_BYTES } from "./sharingControls";
import {
	deleteUserDoc,
	type IUserDocMeta,
	type IUserDocStore,
	readUserDoc,
	shareUserDoc,
	USER_DOC_ID,
	UserDocError,
} from "./userDocs";

/** An in-memory KV namespace, keeping what was put and how long for. */
const memoryStore = () => {
	const kept = new Map<string, { value: string; metadata: IUserDocMeta; ttl: number }>();
	const store: IUserDocStore = {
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
		const shared = await shareUserDoc(
			store,
			doc(),
			604_800,
			ORIGIN,
			new Date("2026-10-31T12:00:00Z"),
		);
		expect(shared.id).toMatch(USER_DOC_ID);
		expect(shared.url).toBe(`${ORIGIN}/d/${shared.id}`);
		expect(shared.jsonUrl).toBe(`${ORIGIN}/api/user-docs/${shared.id}`);
		expect(shared.expiresAt).toBe("2026-11-07T12:00:00.000Z");
		const entry = kept.get(shared.id);
		expect(entry?.ttl).toBe(604_800);
		expect(entry?.metadata.title).toBe("Harbour");
		// The delete key itself is never kept, only its hash.
		expect(JSON.stringify(entry)).not.toContain(shared.deleteKey);
		const again = await shareUserDoc(store, doc(), 3600, ORIGIN);
		expect(again.id).not.toBe(shared.id);
	});

	it("keep every starter, and give it back as it went in", async () => {
		const { store } = memoryStore();
		for (const starter of STARTERS) {
			const sent = starter.create();
			const shared = await shareUserDoc(store, JSON.stringify(sent), 3600, ORIGIN);
			const found = await readUserDoc(store, shared.id);
			expect(JSON.parse(found?.json ?? "{}").shapes.length, starter.id).toBe(sent.shapes.length);
		}
	});

	it("refuse what doesn't open, prototype keys and expiries that aren't offered", async () => {
		const { store } = memoryStore();
		await expect(shareUserDoc(store, "not json", 3600, ORIGIN)).rejects.toThrow(UserDocError);
		const refused = await shareUserDoc(store, '{"shapes": [{"id": 1}]}', 3600, ORIGIN).catch(
			(error: UserDocError) => error,
		);
		expect(refused).toBeInstanceOf(UserDocError);
		expect((refused as UserDocError).problems.length).toBeGreaterThan(0);
		await expect(shareUserDoc(store, doc(), 60, ORIGIN)).rejects.toThrow(/3600/);
		const sneaky = JSON.stringify({ ...JSON.parse(doc()) }).replace(
			/^\{/,
			'{"__proto__": {"polluted": true},',
		);
		const shared = await shareUserDoc(store, sneaky, 3600, ORIGIN);
		expect((await readUserDoc(store, shared.id))?.json).not.toContain("polluted");
	});

	it("keep its metadata under KV's limit whatever its name", async () => {
		const { store, kept } = memoryStore();
		const long = JSON.stringify({ ...JSON.parse(doc()), name: "😀".repeat(3000) });
		const shared = await shareUserDoc(store, long, 3600, ORIGIN);
		const metadata = kept.get(shared.id)?.metadata;
		expect(new TextEncoder().encode(JSON.stringify(metadata)).length).toBeLessThanOrEqual(
			MOST_METADATA_BYTES,
		);
	});

	it("delete only with its key, and say when it's already gone", async () => {
		const { store } = memoryStore();
		const shared = await shareUserDoc(store, doc(), 3600, ORIGIN);
		expect(await deleteUserDoc(store, shared.id, "wrong")).toBe("refused");
		expect(await deleteUserDoc(store, shared.id, shared.deleteKey)).toBe("deleted");
		expect(await deleteUserDoc(store, shared.id, shared.deleteKey)).toBe("gone");
		expect(await readUserDoc(store, "../../etc")).toBeNull();
	});
});
