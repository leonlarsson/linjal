import type { ITree, TStanding } from "../cityBuildings";

export const isTree = (one: TStanding): one is ITree => one.kind === "tree";
