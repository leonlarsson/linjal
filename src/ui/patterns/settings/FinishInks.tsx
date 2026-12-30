import type { TFinishOf } from "#/doc/finishes/finishKinds/kindParts";
import { MOST_INKS } from "#/doc/finishes/finishSchema";
import { freeIdIn } from "#/doc/patterns/settings/items";
import { mixColors } from "#/lib/color";
import { Button, ColorField, Field, IconButton } from "#/ui/kit";

import styles from "./PatternSettings.module.css";

type TInks = TFinishOf<"dither">["inks"];

interface IFinishInksProps {
	inks: TInks;
	swatches: string[];
	onChange: (inks: TInks) => void;
}

const LEAST = 2;

/** The inks a dither is drawn in. Their order is nothing to set: each takes the places as light as it is. */
export const FinishInks = ({ inks, swatches, onChange }: IFinishInksProps) => (
	<>
		{inks.map(({ id, color }, index) => (
			<div key={id} className={styles.colorRow}>
				<ColorField
					label={`Ink ${index + 1}`}
					hint="The darkest ink takes the darkest places and the lightest the lightest, whatever their order here."
					value={color}
					swatches={swatches}
					action={
						<IconButton
							icon="trash"
							label={`Remove ink ${index + 1}`}
							size="sm"
							disabled={inks.length <= LEAST}
							onClick={() => onChange(inks.filter((one) => one.id !== id))}
						/>
					}
					onChange={(next) =>
						onChange(inks.map((one) => (one.id === id ? { ...one, color: next } : one)))
					}
				/>
			</div>
		))}

		<Field label="">
			<Button
				size="sm"
				icon="plus"
				disabled={inks.length >= MOST_INKS}
				onClick={() =>
					onChange([
						...inks,
						{ id: freeIdIn(inks, "i"), color: mixColors(inks[0].color, inks[1].color, 0.5) },
					])
				}
			>
				Add ink
			</Button>
		</Field>
	</>
);
