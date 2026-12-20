import { createFileRoute } from "@tanstack/react-router";

// A link straight to a starter: /template/neon-street. The editor around it opens the starter to
// be looked at, and the address stays this link until it's edited or closed; an id that isn't a
// starter's just opens the editor (`editor/linkArrival.ts`).
export const Route = createFileRoute("/_editor/template/$id")({});
