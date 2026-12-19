import guide from "../../docs/drawing-documents.md?raw";

import { APP_NAME, APP_TAGLINE } from "./app";

/** Where a program that writes documents finds what it needs, each under the site's address. */
export const AGENT_PATHS = {
	index: "/llms.txt",
	guide: "/guide.md",
	schema: "/schema.json",
	check: "/api/check",
	starters: "/api/starters",
	share: "/api/user-docs",
} as const;

const JSON_HEADERS = {
	"Content-Type": "application/json; charset=utf-8",
	"Cache-Control": "public, max-age=300",
	"Access-Control-Allow-Origin": "*",
	"X-Content-Type-Options": "nosniff",
};

/** An answer in JSON that any page or program may read. */
export const jsonAnswer = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });

/** An answer in plain text or Markdown that any page or program may read. */
export const textAnswer = (body: string, type: "text/plain" | "text/markdown") =>
	new Response(body, {
		headers: { ...JSON_HEADERS, "Content-Type": `${type}; charset=utf-8` },
	});

/** The short index a language model reads first: what the app is and where the rest is. */
export const agentIndex = (origin: string, starterIds: string[]) =>
	`# ${APP_NAME}

> ${APP_TAGLINE}

${APP_NAME} is a vector editor in the browser. A drawing is one JSON document: shapes made of points and edges, fills for the surfaces they close, effects and keyframes. A document you write opens in the editor with File → Open, by dropping the file on the canvas, or from the start page.

## To draw something

1. Read the guide, all of it: ${origin}${AGENT_PATHS.guide}
2. Write the document as JSON. The exact format is ${origin}${AGENT_PATHS.schema} (JSON Schema).
3. Check it: POST the document to ${origin}${AGENT_PATHS.check}. The answer says whether it opens and names what would be dropped or never drawn.
4. Hand it over: POST it to ${origin}${AGENT_PATHS.share}?expiresIn=86400 and give the person the \`url\` in the answer, which opens it in the editor (it's public to anyone with the link until it expires). Or give them the JSON as a file named \`<name>.linjal.json\`.

## Worked examples

Each built-in template as a document: ${origin}${AGENT_PATHS.starters}/<id>, where <id> is one of ${starterIds.join(", ")}. Start with prism, which is small.

## Source

https://github.com/leonlarsson/linjal
`;

/** The drawing guide as served: the repo's own, under a note for a reader without the repo. */
export const agentGuide = (origin: string) =>
	`> You are reading this at ${origin}${AGENT_PATHS.guide}. The guide below was written for someone with the source code at hand, so it names commands (\`pnpm doc:check\`, \`pnpm doc:build\`, \`pnpm doc:render\`) and files (\`src/…\`, \`docs/…\`). Without the code:
> - **Check** by POSTing your document as JSON to ${origin}${AGENT_PATHS.check}. It answers \`{ opens, errors, warnings, notes, summary }\`, the same as \`pnpm doc:check\`.
> - **The format**, with every default, is ${origin}${AGENT_PATHS.schema}. Fields with a default may be left out.
> - **Worked examples** are the templates as documents: ${origin}${AGENT_PATHS.starters} lists them.
> - **Rendering** needs the app. If you can't run it, say so when you hand the document over, and ask the person to open it and tell you what they see.
> - The source, with the builders the guide mentions, is at https://github.com/leonlarsson/linjal.

${guide}`;
