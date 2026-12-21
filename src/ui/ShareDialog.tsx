import { type ReactNode, useRef, useState } from "react";

import {
	documentShare,
	type ISharedLink,
	type IShareRequest,
	ShareError,
	shareIt,
	stopSharing,
	useSharedLinks,
} from "#/editor/shares";
import { useEditor } from "#/editor/store";
import { notify } from "#/editor/toasts";
import { SHARE_KINDS, type TShareKind } from "#/lib/shares";

import { Button, Dialog, Hint, IconButton, SelectField, useDone } from "./kit";

import styles from "./ShareDialog.module.css";

/** When a link expires, in the viewer's own time, or null when it's permanent. */
const whenItGoes = (iso: string | null) =>
	iso === null
		? null
		: new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

/** What the dialog says, by what it shares. */
const WORDS: Record<
	TShareKind,
	{
		title: string;
		description: (name: string) => string;
		before: ReactNode;
		after: string;
		create: string;
		whilePaused: string;
	}
> = {
	document: {
		title: "Share a link",
		description: (name) => `A link that opens “${name}” for anyone who has it, until it expires.`,
		before: (
			<>
				The document is kept on this site's servers, and <strong>anyone with the link</strong> can
				open it and make a copy, until it expires. Links can't be guessed, but they can be passed
				on: share nothing private.
			</>
		),
		after:
			"It's a snapshot: later changes aren't in it, so share again to send them. A new link can take up to a minute to open everywhere.",
		create: "Create a public link",
		whilePaused: "Save still works for sending a document as a file.",
	},
	pattern: {
		title: "Create short link",
		description: () => "A short link that opens this pattern for anyone who has it.",
		before: (
			<>
				The pattern is kept on this site's servers, and <strong>anyone with the link</strong> can
				open it, for as long as picked. Copy link's long link needs no servers and never expires.
			</>
		),
		after:
			"It's a snapshot: later changes aren't in it, so make another to send them. A new link can take up to a minute to open everywhere.",
		create: "Create short link",
		whilePaused: "Copy link still works: its long link needs no servers.",
	},
};

/** Puts a link on the clipboard, saying so; whether it got there. */
const copyLink = async (link: ISharedLink) => {
	try {
		await navigator.clipboard.writeText(link.url);
		notify("Link copied", link.url);
		return true;
	} catch {
		notify("The link couldn't be copied", link.url, "error");
		return false;
	}
};

interface IShareDialogProps {
	kind: TShareKind;
	open: boolean;
	onClose: () => void;
	/** What's shared is called, for the dialog's description. */
	name: string;
	/** What to send, asked for when the link is made, so it's what's shown then. */
	request: () => IShareRequest;
}

/**
 * Sharing by link, for whatever is shared (`lib/shares.ts`): a public snapshot on the site's
 * servers, for as long as picked, made only when asked, saying plainly that anyone with the link
 * can open it until then. Lists the links of this kind this browser shared, each with Stop
 * sharing. The editor's File → Share a link… (`DocumentShareDialog`) and the patterns page's
 * Create short link… are both this.
 */
export const ShareDialog = ({ kind, open, onClose, name, request }: IShareDialogProps) => {
	const words = WORDS[kind];
	const { expiries, defaultSeconds } = SHARE_KINDS[kind];
	const allLinks = useSharedLinks((s) => s.links);
	const links = allLinks.filter((link) => link.kind === kind);
	const [seconds, setSeconds] = useState<number>(defaultSeconds);
	const [made, setMade] = useState<ISharedLink | null>(null);
	// Each copy button shows a tick once its link is on the clipboard, by the link's id.
	const { isDone, markDone } = useDone();
	const copy = async (link: ISharedLink) => {
		if (await copyLink(link)) {
			markDone(link.id);
		}
	};
	const [isSharing, setIsSharing] = useState(false);
	// What the site said when it isn't taking shares (paused by its owner): said in place.
	const [paused, setPaused] = useState<string | null>(null);
	// Bumped on closing: a share that finishes after it is in the list, not shown as the next one's.
	const asking = useRef(0);
	const close = () => {
		asking.current += 1;
		onClose();
		setMade(null);
		setPaused(null);
	};

	const share = async () => {
		const ask = asking.current;
		setIsSharing(true);
		try {
			const link = await shareIt(kind, request(), seconds);
			if (asking.current === ask) {
				setMade(link);
				// On the clipboard at once, so there's nothing more to do. A browser that only lets a
				// click copy (the share took a moment) says no quietly: Copy link is right there.
				try {
					await navigator.clipboard.writeText(link.url);
					markDone(link.id);
					notify("Link created and copied", link.url);
				} catch {
					// Left to Copy link.
				}
			}
		} catch (error) {
			if (error instanceof ShareError && error.isPaused) {
				setPaused(error.message);
				return;
			}
			notify(
				"It couldn't be shared",
				error instanceof ShareError ? error.message : "Try again in a moment.",
				"error",
			);
		} finally {
			setIsSharing(false);
		}
	};

	const stop = async (link: ISharedLink) => {
		try {
			await stopSharing(link);
			if (made?.id === link.id) {
				setMade(null);
			}
			notify("Stopped sharing", `“${link.title}”: the link stops working within a minute.`);
		} catch (error) {
			notify(
				"It couldn't be stopped",
				error instanceof ShareError ? error.message : "Try again in a moment.",
				"error",
			);
		}
	};

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				if (!next) {
					close();
				}
			}}
			title={words.title}
			description={words.description(name)}
			closeLabel="Close"
			// Making the link is the dialog's main action, in the footer beside Close; once it's
			// made, the link and its Copy link are in the body, and the footer is Close alone.
			confirm={
				made
					? undefined
					: {
							label: isSharing ? "Creating…" : words.create,
							onConfirm: () => void share(),
							disabled: isSharing || paused !== null,
							keepOpen: true,
						}
			}
		>
			{made ? (
				<div className={styles.group}>
					<p className={styles.link} data-shared-link="">
						{made.url}
					</p>

					<div className={styles.actions}>
						<Button
							variant="primary"
							icon="copy"
							isDone={isDone(made.id)}
							onClick={() => void copy(made)}
						>
							Copy link
						</Button>

						<Button variant="secondary" icon="trash" onClick={() => void stop(made)}>
							Stop sharing
						</Button>
					</div>

					<p
						className={styles.note}
					>{`${whenItGoes(made.expiresAt) === null ? "Public permanently" : `Public until ${whenItGoes(made.expiresAt)}`}. ${words.after}`}</p>
				</div>
			) : (
				<div className={styles.group}>
					<p className={styles.note}>{words.before}</p>

					<SelectField
						label="Keep it"
						value={String(seconds)}
						options={expiries.map((each) => ({
							value: String(each.seconds),
							label: each.label,
						}))}
						onChange={(value) => setSeconds(Number(value))}
					/>

					{paused && <Hint tone="warning">{`${paused} ${words.whilePaused}`}</Hint>}
				</div>
			)}

			{links.length > 0 && (
				<div className={styles.group}>
					<h3 className={styles.heading}>Shared from this browser</h3>

					<ul className={styles.list}>
						{links.map((link) => (
							<li key={link.id} className={styles.row}>
								<span className={styles.rowText}>
									<span className={styles.rowTitle}>{link.title}</span>

									<span
										className={styles.rowMeta}
									>{`${whenItGoes(link.expiresAt) === null ? "Permanent" : `Until ${whenItGoes(link.expiresAt)}`} · ${link.url}`}</span>
								</span>

								<IconButton
									size="sm"
									icon="copy"
									label={`Copy the link to “${link.title}”`}
									isDone={isDone(link.id)}
									onClick={() => void copy(link)}
								/>

								<IconButton
									size="sm"
									icon="trash"
									label={`Stop sharing “${link.title}”`}
									onClick={() => void stop(link)}
								/>
							</li>
						))}
					</ul>
				</div>
			)}
		</Dialog>
	);
};

/** File → Share a link…: the open document, shared by link. */
export const DocumentShareDialog = () => {
	const isOpen = useEditor((s) => s.dialog === "share");
	const name = useEditor((s) => s.doc.name);
	const setDialog = useEditor((s) => s.setDialog);
	return (
		<ShareDialog
			kind="document"
			open={isOpen}
			onClose={() => setDialog(null)}
			name={name}
			request={() => documentShare(useEditor.getState().doc)}
		/>
	);
};
