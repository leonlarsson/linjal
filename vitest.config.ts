import { statSync } from "node:fs";
import { defineConfig } from "vitest/config";
import { BaseSequencer, type TestSpecification } from "vitest/node";

/** Test files that take minutes, and how many parts each is run in (see `src/testParts.ts`). */
const IN_PARTS = {
	"src/editor/patterns/patternFingerprints.test.ts": 12,
	"src/editor/examples/patternExamples.test.ts": 3,
};

const ALL = "src/**/*.test.ts";

/** Deals the files to the machines that share a run, the parts first, so each has as much to do. */
class EvenSequencer extends BaseSequencer {
	override async shard(files: TestSpecification[]) {
		const { index, count } = this.ctx.config.shard ?? { index: 1, count: 1 };
		const partOf = ({ project }: TestSpecification) => (project.name === "all the rest" ? 1 : 0);
		const sizes = new Map(files.map((file) => [file, statSync(file.moduleId).size]));

		return [...files]
			.sort(
				(one, other) =>
					partOf(one) - partOf(other) ||
					(sizes.get(other) ?? 0) - (sizes.get(one) ?? 0) ||
					`${one.moduleId} ${one.project.name}`.localeCompare(
						`${other.moduleId} ${other.project.name}`,
						"en",
					),
			)
			.filter((_, place) => place % count === index - 1);
	}
}

const parts = Object.entries(IN_PARTS).flatMap(([file, count]) =>
	Array.from({ length: count }, (_, part) => ({
		extends: true as const,
		test: {
			name: `${file.split("/").at(-1)?.replace(".test.ts", "")} ${part + 1} of ${count}`,
			include: [file],
			env: { TEST_PART: `${part}/${count}` },
		},
	})),
);

// Kept separate from vite.config.ts so tests don't boot the Start plugins.
export default defineConfig({
	resolve: { tsconfigPaths: true },
	test: {
		environment: "node",
		// A shared machine can be several times slower than usual, which says nothing of the code.
		testTimeout: 20_000,
		sequence: { sequencer: EvenSequencer },
		projects: [
			{
				extends: true,
				test: { name: "all the rest", include: [ALL], exclude: Object.keys(IN_PARTS) },
			},
			...parts,
		],
	},
});
