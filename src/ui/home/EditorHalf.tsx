import type { ReactNode } from "react";

import { type IKeptDoc, openKeptDoc } from "#/editor/keeping/keptDocs";
import { startDoc } from "#/editor/keeping/saving";
import { FIRST_SIZE, startBlank, startPixels } from "#/editor/keeping/startingDocs";
import { startScene } from "#/editor/pixels/startScene";
import { sizeWords } from "#/lib/size";
import { timeSince } from "#/lib/timeSince";

import { TEMPLATES } from "../shell/templates";

import { DocCover } from "./DocCover";
import { KeptDocMenu } from "./KeptDocMenu";
import { PlainLink } from "./PlainLink";
import { pixelSceneOf } from "./pixelScenes";

import styles from "./Halves.module.css";

/** How many of the other documents there's room for beside the last one. */
const MOST_BESIDE = 3;

const TEMPLATE = TEMPLATES.find(({ id }) => id === "solar-system") ?? TEMPLATES[0];
const SCENE = pixelSceneOf("lighthouse-at-dusk");

interface IPictureButtonProps {
	/** What a press does, for whoever can't see the picture. */
	label: string;
	tag: string;
	onClick: () => void;
	children: ReactNode;
}

const PictureButton = ({ label, tag, onClick, children }: IPictureButtonProps) => (
	<button type="button" className={styles.picture} aria-label={label} onClick={onClick}>
		{children}

		<span className={styles.tag}>{tag}</span>
	</button>
);

const NewButtons = ({ isMain }: { isMain: boolean }) => {
	const look = isMain ? styles.main : styles.other;

	return (
		<>
			<button type="button" className={look} onClick={() => startBlank(FIRST_SIZE)}>
				New drawing
			</button>

			<PlainLink href="/editor/pixels" className={look} onOpen={() => void startPixels()}>
				New pixel art
			</PlainLink>
		</>
	);
};

const NewHere = () => (
	<section className={styles.half} data-half="editor" aria-label="Editor">
		<div className={styles.two}>
			<PictureButton
				tag="Vector"
				label={`Open the ${TEMPLATE.name} template`}
				onClick={() => void startDoc(TEMPLATE.create(), { isFresh: true })}
			>
				<img
					src={TEMPLATE.picture}
					alt={`${TEMPLATE.name}, vector art`}
					decoding="async"
					draggable={false}
				/>
			</PictureButton>

			<PictureButton
				tag="Pixels"
				label={`Open ${SCENE.name}, a pixel picture`}
				onClick={() => void startScene(SCENE.id)}
			>
				<img
					src={SCENE.picture}
					alt={`${SCENE.name}, pixel art`}
					decoding="async"
					draggable={false}
				/>
			</PictureButton>
		</div>

		<div className={styles.words}>
			<h2 className={styles.name}>Editor</h2>

			<p className={styles.about}>Draw with lines or with pixels, and set it moving.</p>

			<div className={styles.acts}>
				<NewButtons isMain />
			</div>
		</div>
	</section>
);

interface IBackAgainProps {
	kept: IKeptDoc[];
	onSeeAll: () => void;
	/** Called after the documents changed, to read them again. */
	onChange: () => void;
}

const BackAgain = ({ kept, onSeeAll, onChange }: IBackAgainProps) => {
	const [last, ...others] = kept;
	const open = () => void openKeptDoc(last.id);

	return (
		<section className={styles.half} data-half="editor" aria-label="Your last document">
			<div className={styles.last}>
				<button type="button" className={styles.picture} tabIndex={-1} aria-hidden onClick={open}>
					<DocCover key={last.id} kept={last} />
				</button>

				{others.length > 0 && (
					<div className={styles.beside}>
						<ul className={styles.others} aria-label="Recent documents">
							{others.slice(0, MOST_BESIDE).map((one) => (
								<li key={one.id}>
									<button type="button" onClick={() => void openKeptDoc(one.id)}>
										<span className={styles.small}>
											<DocCover kept={one} />
										</span>

										<span className={styles.smallName}>{one.name}</span>
									</button>
								</li>
							))}
						</ul>

						{others.length > MOST_BESIDE && (
							<button type="button" className={styles.all} onClick={onSeeAll}>
								{`See all ${kept.length}`}
							</button>
						)}
					</div>
				)}
			</div>

			<div className={styles.words}>
				<div className={styles.nameRow}>
					<h2 className={styles.name}>{last.name}</h2>

					<KeptDocMenu kept={last} onChange={onChange} />
				</div>

				<p className={styles.about}>{`Changed ${timeSince(last.changedAt)}, ${sizeWords(last)}`}</p>

				<div className={styles.acts}>
					<button type="button" className={styles.main} onClick={open}>
						Continue
					</button>

					<NewButtons isMain={false} />
				</div>
			</div>
		</section>
	);
};

/** What the editor is for, and for someone who's back their last document in its place. */
export const EditorHalf = (props: IBackAgainProps) =>
	props.kept.length > 0 ? <BackAgain {...props} /> : <NewHere />;
