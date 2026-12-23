import { matrixOfShape } from "#/doc/displayList";
import { boxInPattern, withPatternRemade } from "#/doc/patterns";
import { drawnTextOf } from "#/doc/patternWords";
import type { TDoc, TGroup, TPatternWord, TShape, TText } from "#/doc/schema";
import { applyMatrix, boundsOf } from "#/lib/math";

/** Patterns kept in step with the texts they're in, after every change to a document. */

const boundsOnPage = (shape: TShape) => {
	const matrix = matrixOfShape(shape);
	return boundsOf(shape.points.map(({ x, y }) => applyMatrix(matrix, [x, y])));
};

/** A pattern in a text goes as far as the text does: longer words don't run out of it. */
const reachingRound = (doc: TDoc, group: TGroup, text: TShape) => {
	const { pattern } = group;
	if (!pattern || text.points.length === 0) {
		return pattern;
	}
	const { box } = pattern;
	const over = boxInPattern(doc, group, boundsOnPage(text));
	const isInside =
		over.minX >= box.minX - 1 &&
		over.minY >= box.minY - 1 &&
		over.maxX <= box.maxX + 1 &&
		over.maxY <= box.maxY + 1;
	return isInside
		? pattern
		: {
				...pattern,
				box: {
					minX: Math.min(box.minX, over.minX),
					minY: Math.min(box.minY, over.minY),
					maxX: Math.max(box.maxX, over.maxX),
					maxY: Math.max(box.maxY, over.maxY),
				},
			};
};

/** A pattern's word as its text was just changed on the canvas or in the inspector. */
const wordAsText = (word: TPatternWord, from: TText, to: TText): TPatternWord => {
	const size = (word.size * to.size) / Math.max(from.size, 1);
	return {
		...word,
		text: to.content === from.content ? word.text : to.content,
		// Small letters typed there are meant, though the word was in capitals.
		isCapitals: word.isCapitals && drawnTextOf({ ...word, text: to.content }) === to.content,
		fontId: to.fontId,
		letterSpacing:
			to.letterSpacing === from.letterSpacing
				? word.letterSpacing
				: Math.min(Math.max(to.letterSpacing, -0.2), 2),
		align: to.align,
		size: Math.min(Math.max(size, 0.05), 3),
	};
};

/** The pattern around a shape: the nearest group that is one. */
const patternAround = (doc: TDoc, shape: TShape): TGroup | null => {
	const byId = new Map(doc.groups.map((group) => [group.id, group]));
	let group = byId.get(shape.groupId ?? "");
	while (group && !group.pattern) {
		group = byId.get(group.parentId ?? "");
	}
	return group ?? null;
};

/**
 * The document with each pattern made again whose text changed: a text a pattern is in, which it
 * has to cover, or a word of a pattern's own, which its settings then say as the text does.
 */
export const patternsInStep = (before: TDoc, next: TDoc): TDoc => {
	if (before.shapes === next.shapes || !next.groups.some((group) => group.pattern)) {
		return next;
	}
	const earlier = new Map(before.shapes.map((shape) => [shape.id, shape]));
	let doc = next;
	for (const shape of next.shapes) {
		const was = earlier.get(shape.id);
		if (!shape.text || !was?.text || was.text === shape.text) {
			continue;
		}
		const group = patternAround(doc, shape);
		const earlierGroup = before.groups.find((one) => one.id === group?.id);
		// One whose settings changed too was just made again from them.
		if (!group?.pattern || earlierGroup?.pattern !== group.pattern) {
			continue;
		}
		const { wordId } = shape.text;
		const { text: to } = shape;
		const { text: from } = was;
		const word = group.pattern.words.find((one) => one.id === wordId);
		if (word && word.layout === "once") {
			const words = group.pattern.words.map((one) =>
				one === word ? wordAsText(one, from, to) : one,
			);
			doc = { ...doc, ...withPatternRemade(doc, group.id, { ...group.pattern, words }) };
		} else if (group.isClipped && shape.groupId === group.id) {
			const pattern = reachingRound(doc, group, shape);
			if (pattern && pattern !== group.pattern) {
				doc = { ...doc, ...withPatternRemade(doc, group.id, pattern) };
			}
		}
	}
	return doc;
};
