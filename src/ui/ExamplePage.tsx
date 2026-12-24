import { Link, useNavigate } from "@tanstack/react-router";
import { useMemo } from "react";

import { PATTERN_KIND_PAGES } from "#/doc/patternPages";
import {
	addressOfExample,
	exampleOfAddress,
	examplesBeside,
	shownFromOf,
} from "#/editor/exampleLinks";
import { type IPatternExample, pictureOfExample } from "#/editor/patternExamples";

import { generatorLinkTo } from "./generatorLink";
import { IconPageButton } from "./kit";
import { PatternView } from "./PatternPage";

/** An example alone, as a shared pattern is, with its kind's page and the examples beside it to go on to. */
const ExampleView = ({ example }: { example: IPatternExample }) => {
	const navigate = useNavigate();
	const picture = useMemo(() => pictureOfExample(example), [example]);
	const { previous, next } = useMemo(() => examplesBeside(example), [example]);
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
					An example of what{" "}
					<Link to="/patterns/$kind" params={{ kind: PATTERN_KIND_PAGES[example.kind].slug }}>
						{example.kindName}
					</Link>{" "}
					can be.
				</>
			}
			steps={
				<>
					<IconPageButton
						size="sm"
						icon="chevronLeft"
						label={`Previous example: ${previous.name}`}
						to="/patterns/examples/$id"
						params={{ id: previous.id }}
					/>

					<IconPageButton
						size="sm"
						icon="chevronRight"
						label={`Next example: ${next.name}`}
						to="/patterns/examples/$id"
						params={{ id: next.id }}
					/>
				</>
			}
			onClose={() => void navigate({ to: "/patterns" })}
			onEdit={() => void navigate(generatorLinkTo(picture, opensAt))}
		/>
	);
};

/** The page of an example (`/patterns/examples/<id>`), another's drawn afresh. */
export const ExamplePage = ({ id }: { id: string }) => {
	const example = exampleOfAddress(id);
	return example && <ExampleView key={example.id} example={example} />;
};
