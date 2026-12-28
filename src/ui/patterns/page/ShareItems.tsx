import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import { addressOfExample, addressOfKind } from "#/doc/patterns/pages";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import type { IPatternExample } from "#/editor/examples/patternExamples";
import { MenuItem } from "#/ui/kit";

interface IShareItemsProps {
	/** The kind in hand; none for a grid of several. */
	kind: TPatternSettings["kind"] | null;
	/** The example in hand, while it's just as it came. */
	example: IPatternExample | null;
	onShare: () => void;
	copyAddress: (address: string, about: string) => void;
}

/** The links to send, besides the long one Copy link makes. */
export const ShareItems = ({ kind, example, onShare, copyAddress }: IShareItemsProps) => {
	const kindName = kind && patternKindOf(kind).name;

	return (
		<>
			<MenuItem
				label="Share this pattern…"
				icon="link"
				description="A short link anyone can open"
				onClick={onShare}
			/>

			<MenuItem
				label={`Copy link to the ${kindName ?? "kind's"} page`}
				icon="file"
				description={
					kindName
						? `What ${kindName} can be, not this exact pattern`
						: "A grid holds many kinds, so it has no page"
				}
				disabled={!kind}
				onClick={() =>
					kind &&
					copyAddress(
						addressOfKind(kind),
						`It shows what ${kindName} can be, not this exact pattern.`,
					)
				}
			/>

			<MenuItem
				label={`Copy link to ${example ? `“${example.name}”` : "the example"}`}
				icon="image"
				description={
					example
						? "This example's own page, previewed with its picture"
						: "Once an example is in hand, just as it came"
				}
				disabled={!example}
				onClick={() =>
					example &&
					copyAddress(addressOfExample(example), "Anyone who opens it sees this example.")
				}
			/>
		</>
	);
};
