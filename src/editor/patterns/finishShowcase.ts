import { FINISH_PAGES } from "#/doc/finishes/finishPages";
import { FinishSchema, type TFinish, type TFinishKind } from "#/doc/finishes/finishSchema";
import { finishNameOf } from "#/doc/finishes/finishSettings";
import { PATTERN_KIND_PAGES } from "#/doc/patterns/kindPages";

import { shownFromOf } from "../examples/exampleLinks";
import { PATTERN_EXAMPLES, pictureOfExample } from "../examples/patternExamples";

import type { IShownExample, IShownPattern } from "./kindShowcase";
import { finishedFileOf } from "./pageFiles";

const paperOf = (finish: TFinish) => ("paperColor" in finish ? finish.paperColor : null);

/** The examples a finish's page shows, each with the finish over it: the one across the top first. */
export const finishedExamplesOf = (kind: TFinishKind): IShownExample[] =>
	FINISH_PAGES[kind].examples.map(({ id, settings }) => {
		const example = PATTERN_EXAMPLES.find((one) => one.id === id);

		if (!example) {
			throw new Error(`No example named ${id} for the finish ${kind}`);
		}

		const finish = FinishSchema.parse({ ...settings, id: `${kind}1`, kind });

		return {
			...shownFromOf(example),
			example: {
				...example,
				settings: { ...example.settings, finishes: [finish] },
				groundColor: paperOf(finish) ?? example.groundColor,
			},
		};
	});

export const altOfFinished = (kind: TFinishKind, { example }: IShownExample) =>
	`${example.name}, ${PATTERN_KIND_PAGES[example.kind].word} pattern with the ${finishNameOf({ kind })} finish`;

/** What a finish's page shows under its first picture. */
export const showcaseOfFinish = (kind: TFinishKind): IShownPattern[] =>
	finishedExamplesOf(kind)
		.slice(1)
		.map((shownExample) => ({
			id: shownExample.example.id,
			name: shownExample.example.name,
			groundColor: shownExample.example.groundColor,
			picture: pictureOfExample(shownExample.example),
			file: finishedFileOf(kind, shownExample.example),
			alt: altOfFinished(kind, shownExample),
			shownExample,
			opensGenerator: true,
		}));
