import { useEffect, useRef } from "react";

import { PATTERN_KINDS, type TPatternKind } from "#/doc/patterns";

import { PictureTile } from "../kit";
import { kindPictureOf } from "../patternsHome/pictures";

import styles from "./KindShelf.module.css";

/** By name, since here they're all in one place and not under the tabs of their families. */
const KINDS_BY_NAME = [...PATTERN_KINDS].sort((one, other) => one.name.localeCompare(other.name));

interface IKindShelfProps {
	id: string;
	kind: TPatternKind;
	onPick: (kind: TPatternKind) => void;
}

/**
 * Every kind of pattern as a ready-made picture of it at its best, to pick from. It takes room of
 * its own beside the picture and stays open, so one kind after another can be tried.
 */
export const KindShelf = ({ id, kind, onPick }: IKindShelfProps) => {
	const shelf = useRef<HTMLFieldSetElement>(null);
	const inHand = useRef<HTMLButtonElement>(null);
	// Opened, it shows the one in hand, wherever in the row of them that is.
	useEffect(() => {
		const [box, tile] = [shelf.current, inHand.current];
		if (box && tile) {
			box.scrollTo({
				left: tile.offsetLeft - (box.clientWidth - tile.offsetWidth) / 2,
				top: tile.offsetTop - (box.clientHeight - tile.offsetHeight) / 2,
			});
		}
	}, []);
	return (
		<fieldset ref={shelf} id={id} className={styles.shelf} aria-label="Patterns" data-tour="kinds">
			{KINDS_BY_NAME.map((one) => (
				<PictureTile
					key={one.id}
					ref={one.id === kind ? inHand : undefined}
					name={one.name}
					isPicked={one.id === kind}
					onPick={() => onPick(one.id)}
				>
					<img
						className={styles.picture}
						src={kindPictureOf(one.id)}
						width={540}
						height={338}
						alt=""
						loading="lazy"
						draggable={false}
					/>
				</PictureTile>
			))}
		</fieldset>
	);
};
