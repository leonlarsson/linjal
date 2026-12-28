import { type IOffPage, workOffPage } from "../workers/offPage";

import { makeStageWork, type TStageAsk, type TStageReply } from "./patternStageWork";

type TAnswer = (reply: TStageReply) => void;

/** One that draws patterns for the tiles: a worker, or the page where none may start. */
export interface IStageHand {
	ask: (ask: TStageAsk, answer?: TAnswer) => void;
	/** Drops what was asked for with that token, if it hasn't been begun. */
	drop: (token: number) => void;
	/** It's the page itself, so anything long is better left until nobody is busy. */
	isPage: () => boolean;
}

let lastToken = 0;
export const nextToken = () => {
	lastToken += 1;

	return lastToken;
};

/** What's handed over with it, and gone from the page. */
const movedWith = (ask: TStageAsk): Transferable[] =>
	ask.kind === "canvas" ? [ask.canvas] : ask.kind === "fine" ? [ask.bitmap] : [];

const startHand = (): IStageHand => {
	const answers = new Map<number, TAnswer>();
	const waiting: TStageAsk[] = [];
	/** Null until whoever draws is there; what's asked for waits, so none of it is lost. */
	let send: ((ask: TStageAsk) => void) | null = null;
	let growing = 0;
	/** Asked for one picture at a time, so what's no longer wanted can still be dropped. */
	let isBusy = false;
	let isPage = false;
	const pump = () => {
		while (send && waiting.length > 0 && !isBusy) {
			const ask = waiting.shift();

			if (ask) {
				isBusy = ask.kind === "still";
				send(ask);
			}
		}
	};
	const hear = (reply: TStageReply) => {
		const answer = answers.get(reply.token);

		if (reply.kind === "done") {
			answers.delete(reply.token);
			isBusy = false;
		}

		answer?.(reply);
		pump();
	};
	const workHere = () => {
		if (send) {
			// It had started, and has a canvas of the page's by now: that can't be had back.
			return;
		}

		isPage = true;
		const work = makeStageWork(hear);
		send = (ask) => void window.setTimeout(() => work(ask), 0);
		pump();
	};
	const worker: IOffPage<TStageAsk> | null = workOffPage<TStageAsk, TStageReply>(
		() => new Worker(new URL("./patternStageWorker.ts", import.meta.url), { type: "module" }),
		{
			onReady: () => {
				send = (ask) => worker?.ask(ask, movedWith(ask));
				pump();
			},
			onReply: hear,
			onFail: workHere,
		},
	);

	if (!worker) {
		workHere();
	}

	return {
		isPage: () => isPage,
		ask: (ask, answer) => {
			if (answer && "token" in ask) {
				if (ask.kind === "grow") {
					// Whatever grew before it isn't answered for any more.
					answers.delete(growing);
					growing = ask.token;
				}

				answers.set(ask.token, answer);
			}

			// What's wanted now goes before the small pictures.
			const at = ask.kind === "still" ? -1 : waiting.findIndex((one) => one.kind === "still");
			waiting.splice(at < 0 ? waiting.length : at, 0, ask);
			pump();
		},
		drop: (token) => {
			const at = waiting.findIndex((ask) => "token" in ask && ask.token === token);

			if (at >= 0) {
				waiting.splice(at, 1);
				answers.delete(token);
			}
		},
	};
};

let hands: { growing: IStageHand; pictures: IStageHand } | null = null;

/**
 * Two, so a pattern grows while the pictures of others are made; one where there's no room for two.
 * They're started when first asked for and stay for the visit.
 */
export const stageHands = () => {
	if (!hands) {
		const growing = startHand();
		hands = {
			growing,
			pictures: (navigator.hardwareConcurrency || 2) > 2 ? startHand() : growing,
		};
	}

	return hands;
};
