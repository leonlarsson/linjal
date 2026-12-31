import type { TGradient } from "#/doc/gradients/gradientSchema";
import { notify } from "#/editor/asking/toasts";
import { colorWordOf } from "#/lib/colorWords";

import { Button, useDone } from "../../kit";
import { CopyColors } from "../CopyColors";

import styles from "./ExampleColors.module.css";
import wall from "./ReadyWall.module.css";

/** The colors of a gradient, each to be copied. */
export const ExampleColors = ({ gradient }: { gradient: TGradient }) => {
	const { isDone, markDone } = useDone();
	const copy = async (id: string, color: string) => {
		try {
			await navigator.clipboard.writeText(color);
			markDone(id);
		} catch {
			notify("Couldn't copy the color", "This browser didn't allow it.", "error");
		}
	};

	return (
		<section className={wall.wall} aria-labelledby="colors">
			<div className={wall.head}>
				<h2 id="colors" className={wall.title}>
					Colors
				</h2>

				<CopyColors gradient={gradient} />
			</div>

			<ul className={styles.colors}>
				{gradient.colors.map(({ id, color }) => (
					<li key={id} className={styles.color}>
						<span className={styles.sample} style={{ background: color }} />

						<Button
							variant="ghost"
							icon="copy"
							isDone={isDone(id)}
							aria-label={`Copy ${color}, ${colorWordOf(color)}`}
							onClick={() => void copy(id, color)}
						>
							{color}
						</Button>
					</li>
				))}
			</ul>
		</section>
	);
};
