import { labelOfProperty } from "#/doc/animation/animatable";
import {
	artworkBox,
	boxAtSize,
	type ISize,
	LARGEST_SIDE,
	sizeInProportion,
	type TAnchor,
	withArtboard,
} from "#/doc/artboard";
import type { TDoc } from "#/doc/schema";
import { keepOnHotReload } from "#/lib/hot";
import type { IBounds } from "#/lib/math";

import { notify } from "../asking/toasts";
import { cornerOf, editor, type IToolOptions } from "../store/store";

/** Changing the artboard in the editor: the commands, and what the size fields and the tool do. */

const SIZE_KEY = "artboard-size";

/**
 * A size being typed or scrubbed, as one run: each step starts over from the document as it was
 * when the run began, so passing through 1 px on the way to 1280 rounds nothing away.
 */
const run = keepOnHotReload("artboard-run", () => ({
	from: null as TDoc | null,
	last: null as TDoc | null,
	/** What's been told of this run, so it's told once and not at every step. */
	told: "",
}));

const names = (words: string[]) =>
	words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;

/** What couldn't be done as asked, in words, or null. */
const warningOf = (doc: TDoc, limited: Set<string>, keptPatternIds: string[]) => {
	const settings = [...limited].map((path) =>
		labelOfProperty(path.replace(/^(shapes|groups)\.\*\./, "").replaceAll(".*", "")),
	);

	if (settings.length > 0) {
		const shown = [...new Set(settings)];
		const more = shown.length > 4 ? [...shown.slice(0, 3), `${shown.length - 3} more`] : shown;

		return {
			title: "Some of the artwork couldn't scale all the way",
			about: `At the end of its range: ${names(more)}.`,
		};
	}

	const patterns = doc.groups.filter((group) => keptPatternIds.includes(group.id));

	if (patterns.length > 0) {
		return {
			title: `${names(patterns.map((group) => group.name))} kept its size`,
			about: "It no longer matches its settings, so filling the artboard would undo changes to it.",
		};
	}

	return null;
};

interface IChangeOptions {
	/** The artwork scales with it: the switch as it's set, unless told otherwise. */
	scalesArtwork?: boolean;
	anchor?: TAnchor;
	/** Part of a run of changes (typing, scrubbing) that becomes one undo step. */
	isRun?: boolean;
}

/** Makes a box on the page the artboard, what's drawn staying where it is on the screen. */
export const setArtboard = (
	box: IBounds,
	{ scalesArtwork = false, anchor, isRun = false }: IChangeOptions = {},
) => {
	const state = editor();
	const from = isRun ? sizeRunFrom() : state.doc;
	const { doc: next, limited, keptPatternIds } = withArtboard(from, box, { scalesArtwork, anchor });
	const isUndone = next === state.doc;

	if (!isUndone) {
		const [x, y] = cornerOf(from);
		state.commit(
			(doc) => {
				// The whole document as it's worked out, whatever the last step of the run made of it.
				Object.assign(doc, {
					width: next.width,
					height: next.height,
					background: next.background,
					shapes: next.shapes,
					groups: next.groups,
					guides: next.guides,
					animation: next.animation,
				});
			},
			{
				coalesce: isRun ? SIZE_KEY : undefined,
				corner: next === from ? [x, y] : [x + box.minX, y + box.minY],
			},
		);
	}

	const isContinued = isRun && run.from === from;
	run.from = isRun ? from : null;
	run.last = isRun ? editor().doc : null;
	const warning = warningOf(next, limited, keptPatternIds);
	const told = warning ? `${warning.title} ${warning.about}` : "";

	if (warning && !(isContinued && run.told === told)) {
		notify(warning.title, warning.about);
	}

	run.told = told;
};

/** The document a run of size changes began with, or the one open when none is going on. */
const sizeRunFrom = (): TDoc => {
	const { doc, coalesceKey } = editor();

	return coalesceKey === SIZE_KEY && run.from && run.last === doc ? run.from : doc;
};

/**
 * Changes the artboard's size as its fields and presets do: held at the anchor, the artwork
 * scaled or left alone by the switch. One side alone takes the other along when they're linked.
 */
export const setArtboardSize = (change: Partial<ISize>, isRun = true) => {
	const { doc, toolOptions } = editor();
	const from = isRun ? sizeRunFrom() : doc;
	const isOneSide = change.width === undefined || change.height === undefined;
	const size =
		isOneSide && toolOptions.artboardKeepsProportion
			? sizeInProportion(from, change)
			: // The other side as it is now: earlier in the same run it may have been changed too.
				{ width: change.width ?? doc.width, height: change.height ?? doc.height };
	setArtboard(boxAtSize(from, size, toolOptions.artboardAnchor), {
		scalesArtwork: toolOptions.artboardScalesArtwork,
		anchor: toolOptions.artboardAnchor,
		isRun,
	});
};

/**
 * How the artboard is resized from now on. What was resized before stays as it is, as an undo
 * step of its own, rather than being worked out again by the new setting.
 */
export const setArtboardOptions = (
	options: Partial<
		Pick<IToolOptions, "artboardAnchor" | "artboardScalesArtwork" | "artboardKeepsProportion">
	>,
) => {
	const state = editor();

	if (state.coalesceKey === SIZE_KEY) {
		state.endCoalescing();
	}

	state.setToolOptions(options);
};

/** Scale artwork, and the link between the sides with it: scaled artwork is rarely meant to be squeezed in. */
export const setScalesArtwork = (artboardScalesArtwork: boolean) =>
	setArtboardOptions({
		artboardScalesArtwork,
		artboardKeepsProportion: artboardScalesArtwork,
	});

/** Puts the artboard round a box, or says why it stays as it is. */
const fitTo = (box: IBounds | null, nothing: { title: string; about: string }) => {
	const { doc } = editor();

	if (!box) {
		notify(nothing.title, nothing.about);

		return;
	}

	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;

	if (width > LARGEST_SIDE || height > LARGEST_SIDE) {
		// The middle of it, as much as an artboard can be.
		const held = boxAtSize({ width, height }, { width, height }, [0.5, 0.5]);
		setArtboard({
			minX: box.minX + held.minX,
			minY: box.minY + held.minY,
			maxX: box.minX + held.maxX,
			maxY: box.minY + held.maxY,
		});
		notify("Not all of it fits", `An artboard is at most ${LARGEST_SIDE} px a side.`);

		return;
	}

	if (box.minX === 0 && box.minY === 0 && width === doc.width && height === doc.height) {
		notify("The artboard already fits");

		return;
	}

	setArtboard(box);
};

/** Resizes the artboard to everything that's drawn, through the whole loop. */
export const fitArtboardToArtwork = () =>
	fitTo(artworkBox(editor().doc), {
		title: "Nothing to fit to",
		about: "Nothing is drawn, or only a pattern that fills the artboard.",
	});

/** Resizes the artboard to what's selected, through the whole loop. */
export const fitArtboardToSelection = () => {
	const { doc, selection } = editor();
	const { shapeIds } = selection;
	fitTo(
		shapeIds.length === 0 ? null : artworkBox(doc, shapeIds),
		shapeIds.length === 0
			? { title: "Nothing is selected", about: "Select the shapes to fit the artboard to." }
			: {
					title: "Nothing to fit to",
					about: "What's selected is hidden, or a pattern that fills the artboard.",
				},
	);
};
