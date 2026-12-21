// The component contract shared by the server (system prompt) and the browser (renderers).
// No React here: the API route imports this to build the prompt with library.prompt().

import { createLibrary, defineComponent } from "@openuidev/lang-core";
import { z } from "zod/v4";

const side = z.object({ ref: z.string(), claim: z.string() });

export const spec = {
  Verdict: {
    name: "Verdict",
    description:
      "The answer, set as a headline. Use once, first. `answer` is the shortest correct answer (a name, Yes, No, a number, or 'Not in these articles'). `reading` is one plain sentence on why, naming outlets and dates. `refs` are the article refs that carry it.",
    props: z.object({
      answer: z.string().describe("Shortest correct answer"),
      kind: z.enum(["yes", "no", "name", "value", "unknown"]).describe("What sort of answer this is"),
      reading: z.string().describe("One sentence: why, with outlets and dates"),
      refs: z.array(z.string()).describe("Article refs like A1 that support it"),
    }),
  },
  PressRun: {
    name: "PressRun",
    description:
      "Articles in the order they were published, on a dated rail. Use for before/after, 'who reported first' and 'did coverage change' questions, and as the source list for any answer. Each entry is an article ref and a short note on what that article contributes. List entries in publication order.",
    props: z.object({
      title: z.string().describe("Short label, e.g. 'How the story ran'"),
      entries: z.array(z.object({ ref: z.string(), note: z.string() })).describe("Refs in publication order, each with a one-line note"),
    }),
  },
  Duel: {
    name: "Duel",
    description:
      "Two articles side by side for questions comparing what two outlets (or two reports) said. Each side is an article ref and what it claims, in a short sentence. `relation` says how they relate; `summary` is one sentence.",
    props: z.object({
      left: side.describe("First article: ref and its claim"),
      right: side.describe("Second article: ref and its claim"),
      relation: z.enum(["agree", "differ", "partly", "unrelated"]),
      summary: z.string(),
    }),
  },
  Shift: {
    name: "Shift",
    description:
      "Use for 'did the reporting change between date X and date Y' questions. `earlier` and `later` are article refs with what each says. `changed` is whether the reporting changed. `summary` is one sentence.",
    props: z.object({ earlier: side, later: side, changed: z.boolean(), summary: z.string() }),
  },
  Gap: {
    name: "Gap",
    description:
      "Use when the articles cannot answer the question, or the question names an article, outlet, date or fact that is not in the evidence. `asked` restates what the question assumes; `found` says what the articles do contain; `missing` lists each thing that could not be found.",
    props: z.object({ asked: z.string(), found: z.string(), missing: z.array(z.string()) }),
  },
  Clipping: {
    name: "Clipping",
    description:
      "A short quote from one article that settles the answer. `quote` must be copied word for word from that article's text (12 to 40 words). The screen checks it against the article and marks it if it does not match.",
    props: z.object({ ref: z.string(), quote: z.string() }),
  },
  Ledger: {
    name: "Ledger",
    description:
      "A table of names (people, companies, products, places) and the articles that mention them. Use for 'who' or 'which' questions that span several outlets. Each row: the name, a short detail, and the article refs.",
    props: z.object({
      title: z.string(),
      rows: z.array(z.object({ name: z.string(), detail: z.string(), refs: z.array(z.string()) })),
    }),
  },
  Leads: {
    name: "Leads",
    description:
      "Two or three follow-up questions a researcher would ask next, answerable from the same news corpus (September to December 2023). Each must name an outlet, a person or company, or a date. Use once, last.",
    props: z.object({ questions: z.array(z.string()) }),
  },
} as const;

const blocks = (Object.values(spec) as { name: string; description: string; props: z.ZodObject }[]).map((s) =>
  defineComponent({ ...s, component: null }),
);

export const editionSpec = {
  name: "Edition",
  description:
    "The answer screen. `headline` is the question rewritten as a short newspaper headline (under 10 words, no question mark unless still open). `standfirst` is one sentence of context. `blocks` are the screen's parts, in reading order.",
  props: z.object({
    headline: z.string(),
    standfirst: z.string(),
    blocks: z.array(z.union(blocks.map((b) => b.ref) as unknown as [z.ZodType, z.ZodType, ...z.ZodType[]])),
  }),
};

const promptLibrary = createLibrary({
  components: [defineComponent({ ...editionSpec, component: null }), ...blocks],
  root: "Edition",
});

export const PROMPT_RULES = [
  "You are the layout desk of Ordinal, a news research tool. You receive a question and the articles a graph engine retrieved for it, as refs A1, A2, … in publication order. Answer ONLY from those articles.",
  "Choose the screen that fits the question, not a generic one. Before/after or 'who reported first': Verdict, then PressRun. Did reporting change between two dates: Verdict, then Shift, then PressRun. Comparing two outlets or two reports: Verdict, then Duel, then a Clipping. Who/which across outlets: Verdict, then Ledger, then a Clipping. Cannot be answered from these articles: Verdict with kind unknown, then Gap, then PressRun of what was found.",
  "Edition takes exactly three arguments: headline, standfirst, and ONE list of block references in square brackets, e.g. Edition(\"…\", \"…\", [v, run, more]). Always start the list with exactly one Verdict and end it with exactly one Leads. Use at most five blocks in total.",
  "Cite articles only by their refs (A1, A2, …). Never write a URL, an article title or a date you did not read in the evidence. Outlets and dates you mention in sentences must match the evidence exactly.",
  "A Clipping quote must be copied word for word from that article's text. If no sentence settles it, leave the Clipping out.",
  "The graph engine's short answer is usually right, but check it against the articles. If the articles show it is wrong, say what they support instead.",
  "If the articles do not contain the outlet, date or fact the question relies on, the answer is 'Not in these articles' with kind unknown. Do not guess.",
  "Write plainly, like a newspaper: short sentences, no hype, no first person.",
];

export const PROMPT_EXAMPLES = [
  `root = Edition("The Verge was first on the FTX trial", "Both outlets covered Sam Bankman-Fried's trial; the graph put their articles in order.", [v, run, more])
v = Verdict("The Verge", "name", "The Verge published on 28 Sep 2023, three days before TechCrunch's piece of 1 Oct.", ["A1", "A2"])
run = PressRun("How the story ran", [{ref: "A1", note: "The Verge previews the trial and the charges."}, {ref: "A2", note: "TechCrunch gives the timeline of FTX's collapse."}])
more = Leads(["Did The Verge report on Caroline Ellison's testimony before TechCrunch?", "What did Fortune say about the FTX verdict in November 2023?"])`,
];

export const systemPrompt = () =>
  promptLibrary.prompt({ preamble: PROMPT_RULES[0], additionalRules: PROMPT_RULES.slice(1), examples: PROMPT_EXAMPLES });
