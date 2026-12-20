import { useRef, useState } from "react";

import { useEditor } from "#/editor/store";
import { notify } from "#/editor/toasts";
import {
	type ISharedLink,
	SHARE_DEFAULT_SECONDS,
	SHARE_EXPIRIES,
	ShareError,
	shareDoc,
	stopSharing,
	useSharedLinks,
} from "#/editor/userDocs";

import { Button, Dialog, Hint, IconButton, SelectField, useDone } from "./kit";

import styles from "./ShareDialog.module.css";

/** When a link expires, in the viewer's own time. */
const whenItGoes = (iso: string) =>
	new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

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

/**
 * File → Share a link…: a public snapshot of the document on the site's servers, for as long as
 * picked, made only when asked (Create a public link), saying plainly that anyone with the link
 * can open it until then. Lists the links this browser shared, each with Stop sharing.
 */
export const ShareDialog = () => {
	const isOpen = useEditor((s) => s.dialog === "share");
	const name = useEditor((s) => s.doc.name);
	const setDialog = useEditor((s) => s.setDialog);
	const links = useSharedLinks((s) => s.links);
	const [seconds, setSeconds] = useState<number>(SHARE_DEFAULT_SECONDS);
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
		setDialog(null);
		setMade(null);
		setPaused(null);
	};

	const share = async () => {
		const ask = asking.current;
		setIsSharing(true);
		try {
			const link = await shareDoc(useEditor.getState().doc, seconds);
			if (asking.current === ask) {
				setMade(link);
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
			open={isOpen}
			onOpenChange={(next) => {
				if (!next) {
					close();
				}
			}}
			title="Share a link"
			description={`A link that opens “${name}” for anyone who has it, until it expires.`}
			closeLabel="Close"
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

					<p className={styles.note}>
						{`Public until ${whenItGoes(made.expiresAt)}. It's a snapshot: later changes aren't in it, so share again to send them. A new link can take up to a minute to open everywhere.`}
					</p>
				</div>
			) : (
				<div className={styles.group}>
					<p className={styles.note}>
						The document is kept on this site's servers, and <strong>anyone with the link</strong>{" "}
						can open it and make a copy, until it expires. Links can't be guessed, but they can be
						passed on: share nothing private.
					</p>

					<SelectField
						label="Keep it for"
						value={String(seconds)}
						options={SHARE_EXPIRIES.map((each) => ({
							value: String(each.seconds),
							label: each.label,
						}))}
						onChange={(value) => setSeconds(Number(value))}
					/>

					{paused && (
						<Hint tone="warning">{`${paused} Save still works for sending a document as a file.`}</Hint>
					)}

					<div className={styles.actions}>
						<Button
							variant="primary"
							icon="link"
							disabled={isSharing || paused !== null}
							onClick={() => void share()}
						>
							{isSharing ? "Creating…" : "Create a public link"}
						</Button>
					</div>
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
									>{`Until ${whenItGoes(link.expiresAt)} · ${link.url}`}</span>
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
