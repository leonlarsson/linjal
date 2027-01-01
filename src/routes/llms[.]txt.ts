import { createFileRoute } from "@tanstack/react-router";

import { FINISH_PAGES } from "#/doc/finishes/finishPages";
import { GRADIENT_EFFECT_LIST } from "#/doc/gradients/gradientEffects";
import { GRADIENT_SHAPE_LIST } from "#/doc/gradients/gradientShapes";
import { KIND_PAGE_LINKS } from "#/doc/patterns/pages";
import { GRADIENT_PATTERNS } from "#/editor/gradients/gradientPatterns";
import { textAnswer } from "#/lib/agentAnswers";
import { GRADIENTS_ARE_LISTED } from "#/lib/app";
import { colorWordsOf } from "#/lib/colorWords";

/** How many ready-made gradients are named for each shape; `/gradients.txt` has them all. */
const READY_OF_EACH = 3;

// What a language model reads first.
export const Route = createFileRoute("/llms.txt")({
	server: {
		handlers: {
			GET: async ({ request }) => {
				const [{ STARTERS }, { agentIndex }, { READY_GRADIENTS }, { READY_LOOPS }] =
					await Promise.all([
						import("#/doc/starters"),
						import("#/lib/agentGuide"),
						import("#/editor/gradients/readyGradients"),
						import("#/editor/gradients/readyLoops"),
					]);

				return textAnswer(
					agentIndex(
						new URL(request.url).origin,
						STARTERS.map((starter) => starter.id),
						KIND_PAGE_LINKS.map(({ slug }) => slug),
						Object.values(FINISH_PAGES).map(({ slug }) => slug),
						GRADIENTS_ARE_LISTED
							? {
									shapes: GRADIENT_SHAPE_LIST.map(({ id, line }) => ({
										id,
										line,
										ready: READY_GRADIENTS.filter(({ gradient }) => gradient.shape === id)
											.slice(0, READY_OF_EACH)
											.map(({ id, gradient }) => ({
												id,
												colors: colorWordsOf(gradient.colors.map(({ color }) => color)),
											})),
									})),
									effects: GRADIENT_EFFECT_LIST,
									patterns: GRADIENT_PATTERNS,
									loops: READY_LOOPS,
								}
							: null,
					),
					"text/plain",
				);
			},
		},
	},
});
