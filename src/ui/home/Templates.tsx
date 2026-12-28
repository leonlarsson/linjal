import type { CSSProperties } from "react";

import type { ISize } from "#/doc/artboard";
import { startDoc } from "#/editor/keeping/persistence";
import { FIRST_SIZE, startBlank } from "#/editor/keeping/startingDocs";

import { Icon, Tooltip } from "../kit";
import { type ITemplate, TEMPLATES } from "../shell/templates";

import { LoopPicture } from "./LoopPicture";

import styles from "./Shelf.module.css";

/** How wide each is for its height, so a row of one height keeps their proportions. */
const shareOf = ({ width, height }: ISize) => width / height;
const sumOfShares = (sizes: ISize[]) => sizes.reduce((sum, one) => sum + shareOf(one), 0);

/** Two rows, the first with a blank one before the templates. */
const FIRST_ROW = 4;
const ROWS = [TEMPLATES.slice(0, FIRST_ROW), TEMPLATES.slice(FIRST_ROW)];

/** As wide for its height as makes the first row as tall as the second. */
const BLANK_SHARE = Math.max(sumOfShares(ROWS[1]) - sumOfShares(ROWS[0]), 0.6);

const BlankTile = () => (
	<li style={{ flex: `${BLANK_SHARE} 1 0` }}>
		<button type="button" className={styles.tile} onClick={() => startBlank(FIRST_SIZE)}>
			<span
				className={`${styles.picture} ${styles.blank}`}
				style={{ "--shape": BLANK_SHARE } as CSSProperties}
			>
				<Icon name="plus" size={20} />
			</span>

			<span className={styles.name}>Blank</span>
		</button>
	</li>
);

const TemplateTile = ({ template }: { template: ITemplate }) => (
	<li style={{ flex: `${shareOf(template)} 1 0` }}>
		<Tooltip label={template.description}>
			<button
				type="button"
				className={styles.tile}
				onClick={() => void startDoc(template.create(), { isFresh: true })}
			>
				<span className={styles.picture} style={{ "--shape": shareOf(template) } as CSSProperties}>
					<LoopPicture picture={template.picture} loop={template.loop} ground={template.ground} />
				</span>

				<span className={styles.name}>{template.name}</span>
			</button>
		</Tooltip>
	</li>
);

/** The templates in their own proportions; each opens as a document of one's own. */
export const Templates = () => (
	<section className={styles.section} data-wraps-names aria-label="Templates">
		<div className={styles.head}>
			<h2 className={styles.title}>Templates</h2>
		</div>

		{ROWS.map((row, i) => (
			<ul key={row[0].id} className={styles.row}>
				{i === 0 && <BlankTile />}

				{row.map((template) => (
					<TemplateTile key={template.id} template={template} />
				))}
			</ul>
		))}
	</section>
);
