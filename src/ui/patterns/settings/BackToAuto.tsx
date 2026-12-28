import { Button, FieldRow, Tooltip } from "#/ui/kit";

/** The way back from a list somebody made to what the pattern makes by itself. */
export const BackToAuto = ({ hint, onClick }: { hint: string; onClick: () => void }) => (
	<FieldRow>
		<Tooltip label={hint}>
			<Button size="sm" icon="undo" onClick={onClick}>
				Back to Auto
			</Button>
		</Tooltip>
	</FieldRow>
);
