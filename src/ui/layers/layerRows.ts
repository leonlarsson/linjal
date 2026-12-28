import { pathOfGroup } from "#/doc/groups";
import { type TGroup } from "#/doc/schema";
import { type TShape } from "#/doc/schema/shape";
import { searchTextOf } from "#/doc/search";
import { linkCounts } from "#/editor/commands/links";
import { type TPixelShape } from "#/editor/pixels/pictures";

import { pictureRowsOf, type TPictureRow } from "../pixels/pictureRows";

export type TLayerRow =
	| { kind: "group"; group: TGroup; members: TShape[]; isUnfolded: boolean; depth: number }
	| { kind: "shape"; shape: TShape; depth: number; isMask: boolean; isLinked: boolean }
	| TPictureRow;

export const layerRows = (
	shapes: TShape[],
	groups: TGroup[],
	words: string[],
	unfoldedGroupIds: string[],
): TLayerRow[] => {
	const has = (name: string) => {
		const lowered = name.toLowerCase();

		return words.every((word) => lowered.includes(word));
	};
	const doc = { groups };
	const paths = new Map<string, TGroup[]>();
	const pathOf = (groupId: string | null) => {
		if (groupId === null) {
			return NO_GROUPS;
		}

		let path = paths.get(groupId);

		if (!path) {
			path = pathOfGroup(doc, groupId);
			paths.set(groupId, path);
		}

		return path;
	};
	const members = new Map<string, TShape[]>();
	const maskIds = new Set<string>();

	for (let at = shapes.length - 1; at >= 0; at -= 1) {
		for (const group of pathOf(shapes[at].groupId)) {
			members.set(group.id, [...(members.get(group.id) ?? []), shapes[at]]);
		}
	}

	const links = linkCounts(shapes);

	for (const group of groups) {
		const inside = members.get(group.id);

		if (group.isClipped && inside) {
			maskIds.add(inside[inside.length - 1].id);
		}
	}

	const rows: TLayerRow[] = [];
	let open: TGroup[] = [];

	for (let at = shapes.length - 1; at >= 0; at -= 1) {
		const shape = shapes[at];
		const path = pathOf(shape.groupId);

		if (words.length > 0 && !has(searchTextOf(shape)) && !path.some((group) => has(group.name))) {
			continue;
		}

		let shared = 0;

		while (shared < path.length && open[shared]?.id === path[shared].id) {
			shared += 1;
		}

		let isShown = path
			.slice(0, shared)
			.every((group) => words.length > 0 || unfoldedGroupIds.includes(group.id));

		for (let depth = shared; depth < path.length; depth += 1) {
			const group = path[depth];
			const isUnfolded = words.length > 0 || unfoldedGroupIds.includes(group.id);

			if (isShown) {
				rows.push({
					kind: "group",
					group,
					members: members.get(group.id) ?? [],
					isUnfolded,
					depth,
				});
			}

			isShown &&= isUnfolded;
		}

		open = path;

		if (isShown) {
			rows.push({
				kind: "shape",
				shape,
				depth: path.length,
				isMask: maskIds.has(shape.id),
				isLinked: shape.linkId !== null && (links.get(shape.linkId) ?? 0) > 1,
			});
		}
	}

	return rows;
};

export const idOfRow = (row: TLayerRow) =>
	row.kind === "group"
		? row.group.id
		: row.kind === "pixels"
			? row.layer.id
			: row.kind === "block"
				? row.placed.id
				: row.shape.id;

export const withPictureRows = (
	rows: TLayerRow[],
	picture: TPixelShape | null,
	how: Omit<Parameters<typeof pictureRowsOf>[1], "depth">,
) => {
	const at = rows.findIndex((row) => row.kind === "shape" && row.shape.id === picture?.id);

	if (!picture || at < 0) {
		return rows;
	}

	const inside = pictureRowsOf(picture, { ...how, depth: rows[at].depth + 1 });

	return [...rows.slice(0, at + 1), ...inside, ...rows.slice(at + 1)];
};

const NO_GROUPS: TGroup[] = [];

/** A row's height, in px: the list draws only the rows in view, so it has to know. */
export const ROW_HEIGHT = 26;

export const showRow = (list: HTMLElement, at: number) => {
	const top = at * ROW_HEIGHT;

	if (at >= 0 && (top < list.scrollTop || top + ROW_HEIGHT > list.scrollTop + list.clientHeight)) {
		list.scrollTop = top - list.clientHeight / 2 + ROW_HEIGHT / 2;
	}
};
