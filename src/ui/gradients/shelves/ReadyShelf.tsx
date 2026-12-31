import { useEffect, useRef, useState } from "react";

import { gradientToLink } from "#/editor/gradients/gradientLink";
import { inPlaceOf } from "#/editor/gradients/loop";
import {
	foundBy,
	READY_GROUPS,
	type TReadyGroup,
	wordsOfGradient,
	wordsOfReady,
} from "#/editor/gradients/readyFound";
import {
	nameOfGradient,
	READY_GRADIENTS,
	readyAsItCame,
	readyIn,
} from "#/editor/gradients/readyGradients";
import { READY_LOOPS } from "#/editor/gradients/readyLoops";
import { saveGradient, useSavedGradients } from "#/editor/gradients/savedGradients";

import { Button, PictureTile, SearchField, Tabs } from "../../kit";
import { NoneFound } from "../../shell/NoneFound";
import { useStackedLayout } from "../../shell/useMediaQuery";
import { LoopPicture } from "../LoopPicture";
import { pictureOfReady } from "../readyPicture";

import { SavedTiles } from "./SavedTiles";
import type { IGradientShelfProps } from "./shelves";

import styles from "./Shelves.module.css";

type TReadyTab = TReadyGroup | "loops" | "saved";

const LOOPS_TAB = { value: "loops" as const, label: "Loops" };

/** The gradients to go on from: those that come with the app, and those saved here. */
export const ReadyShelf = ({ gradient, onChange }: IGradientShelfProps) => {
	const saved = useSavedGradients((s) => s.saved);
	const isStacked = useStackedLayout();
	const [wanted, setWanted] = useState<TReadyTab>("all");
	const [query, setQuery] = useState("");
	const shelf = useRef<HTMLDivElement>(null);
	const inHand = readyAsItCame(gradient);
	const tab = wanted === "saved" && saved.length === 0 ? "all" : wanted;
	const link = gradientToLink(gradient);
	const isSaved = saved.some((one) => one.link === link);
	const group = READY_GROUPS.find(({ id }) => id === tab);
	const gradients = group ? READY_GRADIENTS.filter(group.has) : [];
	const loops = {
		all: READY_LOOPS,
		loops: READY_LOOPS,
		extras: READY_LOOPS.filter(({ isExtra }) => isExtra),
		ribbons: [],
		trails: [],
		saved: [],
	}[tab];
	const found = {
		gradients: foundBy(gradients, wordsOfReady, query),
		loops: foundBy(loops, (one) => wordsOfGradient(one.name, one.gradient), query),
		saved: foundBy(
			tab === "saved" ? saved : [],
			(one) => wordsOfGradient(nameOfGradient(one.gradient), one.gradient),
			query,
		),
	};
	const count = found.gradients.length + found.loops.length + found.saved.length;
	const total = tab === "saved" ? saved.length : gradients.length + loops.length;
	const toTop = () => shelf.current?.querySelector("fieldset")?.scrollTo({ top: 0 });
	const open = (next: TReadyTab) => {
		setWanted(next);
		toTop();
	};
	const search = (next: string) => {
		setQuery(next);
		toTop();
	};
	// It opens at the one in hand, wherever among them that is.
	useEffect(() => {
		shelf.current?.querySelector("[aria-pressed=true]")?.scrollIntoView({ block: "nearest" });
	}, []);

	return (
		<div ref={shelf} className={styles.picker}>
			<div className={styles.pickerHead}>
				<div className={styles.pickerSearch}>
					<SearchField
						isBoxed
						size="lg"
						label="Search the gradients"
						placeholder="Name, shape or color"
						value={query}
						note={`${count} of ${total}`}
						onChange={search}
					/>
				</div>

				<div className={styles.pickerTabs}>
					<Tabs<TReadyTab>
						value={tab}
						onChange={open}
						tabs={[
							...READY_GROUPS.map(({ id, name }) => ({ value: id, label: name })),
							LOOPS_TAB,
							{
								value: "saved",
								label: saved.length > 0 ? `Saved ${saved.length}` : "Saved",
								disabled: saved.length === 0,
								hint: "None saved yet",
							},
						]}
					/>
				</div>

				<Button
					variant="soft"
					icon="save"
					isCompact={isStacked}
					disabled={isSaved}
					disabledReason="Saved already"
					onClick={() => {
						if (saveGradient(gradient)) {
							search("");
							open("saved");
						}
					}}
				>
					Save this one
				</Button>
			</div>

			{count === 0 ? (
				<NoneFound
					things="gradients"
					onShowAll={() => {
						search("");
						open("all");
					}}
				/>
			) : tab === "saved" ? (
				<SavedTiles saved={found.saved} gradient={gradient} onChange={onChange} />
			) : (
				<fieldset className={styles.tiles} aria-label="Examples">
					{found.gradients.map((ready) => (
						<PictureTile
							key={ready.id}
							name={ready.name}
							isPicked={ready.id === inHand?.id}
							onPick={() => onChange(inPlaceOf(gradient, readyIn(ready, gradient)))}
						>
							<img
								className={styles.picture}
								src={pictureOfReady(ready.id)}
								width={640}
								height={400}
								alt=""
								loading="lazy"
								decoding="async"
								draggable={false}
							/>
						</PictureTile>
					))}

					{found.loops.map((ready) => (
						<PictureTile
							key={ready.id}
							name={ready.name}
							label={`${ready.name}, a loop`}
							isPicked={false}
							onPick={() => onChange(readyIn(ready, gradient))}
						>
							<LoopPicture through={ready.through} />
						</PictureTile>
					))}
				</fieldset>
			)}
		</div>
	);
};
