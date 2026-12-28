import { useHotkeys } from "@tanstack/react-hotkeys";
import { Link, useHydrated, useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import { useMemo } from "react";

import { addressOfExample, linkToExample, PATTERN_KIND_PAGES } from "#/doc/patternPages";
import { exampleOfAddress, examplesBeside, shownFromOf } from "#/editor/exampleLinks";
import { examplesOfKind } from "#/editor/kindShowcase";
import { type IPatternExample, pictureOfExample } from "#/editor/patternExamples";

import { generatorLinkTo } from "./generatorLink";
import { IconPageButton, useDialogInFront } from "./kit";
import { PatternView } from "./PatternPage";

/**
 * An example alone, as a shared pattern is, with its kind's page and the examples beside it to go on
 * to, by a click, a key or a swipe. Each takes the last one's place in the history, so Close and the
 * browser's Back lead to where the first was opened.
 */
const ExampleView = ({ example }: { example: IPatternExample }) => {
	const navigate = useNavigate();
	const picture = useMemo(() => pictureOfExample(example), [example]);
	const router = useRouter();
	// What the browser remembers of how it was come to, the page as it was sent can't know.
	const state = useLocation({ select: (location) => location.state });
	const isAmongKind = useHydrated() && !!state.isAmongKind;
	const { previous, next } = useMemo(
		() =>
			examplesBeside(
				example,
				isAmongKind ? examplesOfKind(example.kind).map((one) => one.example) : undefined,
			),
		[example, isAmongKind],
	);
	const linkTo = (one: IPatternExample) =>
		({ ...linkToExample(one), state: { isAmongKind }, replace: true }) as const;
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
	const kindPage = {
		to: "/patterns/$kind",
		params: { kind: PATTERN_KIND_PAGES[example.kind].slug },
	} as const;
	const close = () => {
		if (router.history.canGoBack()) {
			router.history.back();
		} else {
			void navigate(kindPage);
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
			note={
				<>
					An example of what <Link {...kindPage}>{example.kindName}</Link> can be.
				</>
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
			onClose={close}
			onEdit={() => void navigate(generatorLinkTo(picture, opensAt))}
		/>
	);
};

/** The page of an example (`/patterns/<its kind>/<id>`), another's drawn afresh. */
export const ExamplePage = ({ id }: { id: string }) => {
	const example = exampleOfAddress(id);
	return example && <ExampleView key={example.id} example={example} />;
};
