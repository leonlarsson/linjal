import type { ReactNode } from "react";

import {
	InlineText,
	Menu,
	MenuGroupLabel,
	MenuItem,
	MenuPopup,
	MenuRadioGroup,
	MenuRadioItem,
	MenuSeparator,
	MenuTrigger,
} from "../kit";

import styles from "./ClipMenu.module.css";

interface IClipMenuProps {
	clips: readonly { id: string; name: string }[];
	clipId: string | null;
	onPick: (clipId: string | null) => void;
	onRename: (clipId: string, name: string) => void;
	onRemove: (clipId: string) => void;
	/** What it's all called while none is in hand, and what they're parts of. */
	wholeName: string;
	partsOf: string;
	/** How a new one is made, and what stays when a name is removed. */
	add: { label: string; description: string; onClick: () => void };
	stays: string;
	/** More that can be done with the one in hand. */
	children?: ReactNode;
}

/** The animations with a name, to pick one to play alone and to make them: the same for a drawing and for frames. */
export const ClipMenu = ({
	clips,
	clipId,
	onPick,
	onRename,
	onRemove,
	wholeName,
	partsOf,
	add,
	stays,
	children,
}: IClipMenuProps) => {
	const clip = clips.find(({ id }) => id === clipId);

	return (
		<>
			<Menu>
				<MenuTrigger
					label="Animation"
					tooltip={`Name a part of the ${partsOf}, Walk say, to play and export it alone`}
				>
					{clip?.name ?? wholeName}
				</MenuTrigger>

				<MenuPopup>
					<MenuRadioGroup value={clip?.id ?? ""} onValueChange={(id) => onPick(id || null)}>
						<MenuRadioItem value="" label={wholeName} />

						{clips.map(({ id, name }) => (
							<MenuRadioItem key={id} value={id} label={name} />
						))}
					</MenuRadioGroup>

					<MenuSeparator />

					<MenuGroupLabel>{`A part of the ${partsOf}, with a name`}</MenuGroupLabel>

					<MenuItem icon="plus" {...add} />

					{children}

					<MenuItem
						icon="trash"
						label="Remove name"
						description={stays}
						disabled={!clip}
						onClick={() => clip && onRemove(clip.id)}
					/>
				</MenuPopup>
			</Menu>

			{clip && (
				<div className={styles.name}>
					<InlineText
						label="Name"
						value={clip.name}
						onChange={(name) => onRename(clip.id, name.trim() || clip.name)}
					/>
				</div>
			)}
		</>
	);
};
