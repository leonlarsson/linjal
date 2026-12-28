import { createFileRoute } from "@tanstack/react-router";

import { jsonAnswer } from "#/lib/agentAnswers";

// The document's format as JSON Schema, made from the schema the editor itself reads with.
// So it can't fall behind.
// As a document is written: a field with a default may be left out.
export const Route = createFileRoute("/schema.json")({
	server: {
		handlers: {
			GET: async () => {
				const [{ z }, { DocSchema }] = await Promise.all([import("zod"), import("#/doc/schema")]);

				return jsonAnswer(z.toJSONSchema(DocSchema, { io: "input", unrepresentable: "any" }));
			},
		},
	},
});
