import { useHotkeys } from "@tanstack/react-hotkeys";
import { useHydrated, useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import { type MouseEvent, useMemo } from "react";

import { addressOfExample, linkToExample, PATTERN_KIND_PAGES } from "#/doc/patterns/pages";
import { exampleOfAddress, examplesBeside, shownFromOf } from "#/editor/examples/exampleLinks";
import { type IPatternExample, pictureOfExample } from "#/editor/examples/patternExamples";
import { examplesStartingWith } from "#/editor/patterns/kindShowcase";
import { IconPageButton, PageButton, useDialogInFront } from "#/ui/kit";

import { generatorLinkTo } from "../generatorLink";
import { PatternView } from "../page/PatternView";

/**
 * An example alone, as a shared pattern is, with its kind's page and the examples beside it to go on
 * to, by a click, a key or a swipe. Each takes the last one's place in the history, so the
 * browser's Back leads to where the first was opened, and so does the link at the top left where that's
 * the page it names: its kind's, or all the examples.
 */
const ExampleView = ({ example }: { example: IPatternExample }) => {
	const navigate = useNavigate();
	const picture = useMemo(() => pictureOfExample(example), [example]);
	const router = useRouter();
	// What the browser remembers of how it was come to, the page as it was sent can't know.
	const state = useLocation({ select: (location) => location.state });
	const { openedFrom, firstKind = example.kind } = useHydrated() ? state : {};
	const { previous, next } = useMemo(
		() =>
			examplesBeside(example, openedFrom === "all" ? undefined : examplesStartingWith(firstKind)),
		[example, openedFrom, firstKind],
	);
	const linkTo = (one: IPatternExample) =>
		({ ...linkToExample(one), state: { openedFrom, firstKind }, replace: true }) as const;
	const step = (by: -1 | 1) => void navigate(linkTo(by === 1 ? next : previous));
	const stepByKey = (by: -1 | 1) => () => {
		// Held by the keyboard, the picture is moved about by the arrows.
		if (!(document.activeElement instanceof HTMLCanvasElement)) {
			step(by);
		}
	};
	useHotkeys(
		[
			{
				hotkey: "ArrowLeft",
				callback: stepByKey(-1),
				options: { meta: { name: "Previous example" } },
			},
			{ hotkey: "ArrowRight", callback: stepByKey(1), options: { meta: { name: "Next example" } } },
		],
		{ enabled: useDialogInFront() === null, conflictBehavior: "allow" },
	);
	const goBack = (event: MouseEvent) => {
		// Come from there, it's gone back to as it was left, as far down and with what was looked for.
		const isPlain = !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
		const isBehind = openedFrom === "all" || openedFrom === example.kind;

		if (isBehind && isPlain && router.history.canGoBack()) {
			event.preventDefault();
			router.history.back();
		}
	};
	const { opensAt = 0 } = shownFromOf(example);

	return (
		<PatternView
			picture={picture}
			name={example.name}
			fileName={example.name}
			address={addressOfExample(example)}
			startsAt={opensAt * example.seconds}
			back={
				<PageButton
					variant="ghost"
					size="sm"
					icon="chevronLeft"
					{...(openedFrom === "all"
						? { to: "/patterns/examples" }
						: { to: "/patterns/$kind", params: { kind: PATTERN_KIND_PAGES[example.kind].slug } })}
					onClick={goBack}
				>
					{openedFrom === "all" ? "All examples" : example.kindName}
				</PageButton>
			}
			steps={{
				previous: (
					<IconPageButton
						size="xl"
						icon="chevronLeft"
						label={`Previous example: ${previous.name}`}
						shortcut="ArrowLeft"
						{...linkTo(previous)}
					/>
				),
				next: (
					<IconPageButton
						size="xl"
						icon="chevronRight"
						label={`Next example: ${next.name}`}
						shortcut="ArrowRight"
						{...linkTo(next)}
					/>
				),
				onStep: step,
			}}
			onOpen={() => void navigate(generatorLinkTo(picture, opensAt))}
		/>
	);
};

/** The page of an example (`/patterns/<its kind>/<id>`), another's drawn afresh. */
export const ExamplePage = ({ id }: { id: string }) => {
	const example = exampleOfAddress(id);

	return example && <ExampleView key={example.id} example={example} />;
};
