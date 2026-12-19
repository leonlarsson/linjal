import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { DocSchema } from "#/doc/schema";
import { jsonAnswer } from "#/lib/agentGuide";

// The document's format as JSON Schema, made from the schema the editor itself reads with, so
// it can't fall behind. As a document is written: a field with a default may be left out.
export const Route = createFileRoute("/schema.json")({
	server: {
		handlers: {
			GET: () => jsonAnswer(z.toJSONSchema(DocSchema, { io: "input", unrepresentable: "any" })),
		},
	},
});
