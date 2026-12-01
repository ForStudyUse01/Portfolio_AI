/**
 * The four capabilities the app needs from AI. Routes depend on these
 * interfaces only, never on a vendor or a protocol.
 */
import { z } from "zod";
import { ChangeRequest } from "@/lib/portfolio/changes";
import type { ElementStyle, PortfolioDoc } from "@/lib/portfolio/schema";
import { ResumeExtraction } from "@/lib/resume/schema";
import { AiError, InferenceClient, type InferenceConfig } from "./client";
import { mockProviders } from "./mock";

export interface RepoFacts {
  name: string;
  description: string;
  topics: string[];
  languages: string[];
  frameworks: string[];
  readme: string;
  files: { path: string; content: string }[];
}

export const RepoSummary = z.object({
  purpose: z.string().max(600),
  highlights: z.array(z.string().max(200)).max(5).default([]),
});
export type RepoSummary = z.infer<typeof RepoSummary>;

export interface EditInput {
  instruction: string;
  selection: { id: string; type: string; label: string; text: string | null; style: ElementStyle } | null;
  doc: PortfolioDoc;
}

export interface ContentFacts {
  name: string;
  headline: string;
  intro: string;
  about: string;
  skills: string[];
  roles: string[];
  projects: string[];
}

export interface ResumeExtractionProvider {
  extract(text: string): Promise<ResumeExtraction>;
}
export interface GitHubAnalysisProvider {
  summarize(facts: RepoFacts): Promise<RepoSummary>;
}
export interface PortfolioContentProvider {
  draft(facts: ContentFacts): Promise<ChangeRequest>;
}
export interface PortfolioEditingProvider {
  propose(input: EditInput): Promise<ChangeRequest>;
}

export interface AiProviders {
  name: string;
  resume: ResumeExtractionProvider;
  github: GitHubAnalysisProvider;
  content: PortfolioContentProvider;
  editing: PortfolioEditingProvider;
}

const PROMPTS = {
  resume:
    "Extract the resume into JSON. Copy facts exactly as written. Never invent or infer employers, projects, dates, " +
    "achievements, technologies or qualifications. Leave unknown fields empty and describe doubts in `uncertain`.",
  github:
    "Describe what this repository does in one or two plain sentences, using only the supplied facts. " +
    "Do not claim users, performance figures or results that are not stated.",
  content:
    "Draft missing portfolio copy using only the supplied facts. Return set_text operations for intro.body, about.body " +
    "or hero.description, and only for fields that are currently empty. Never add facts.",
  editing:
    "You edit a developer portfolio by returning typed operations. If `selection` is set, only change that element or " +
    "its children, and do not use set_theme, set_template or reorder_sections. If `selection` is null you may change " +
    "the whole page. Keep the author's meaning and never add facts, figures or claims. Element ids must come from the " +
    "input. If a request cannot be expressed with the operations, return an empty list and explain in `summary`.",
};

export function modelProviders(config: InferenceConfig, name: string): AiProviders {
  const client = new InferenceClient(config);
  return {
    name,
    resume: {
      extract: (text) =>
        client.generateJson({ task: "resume_extraction", system: PROMPTS.resume, input: { resume_text: text }, schema: ResumeExtraction }),
    },
    github: {
      summarize: (facts) =>
        client.generateJson({ task: "github_analysis", system: PROMPTS.github, input: facts, schema: RepoSummary }),
    },
    content: {
      draft: (facts) =>
        client.generateJson({ task: "portfolio_content", system: PROMPTS.content, input: facts, schema: ChangeRequest }),
    },
    editing: {
      propose: ({ instruction, selection, doc }) =>
        client.generateJson({
          task: "portfolio_editing",
          system: PROMPTS.editing,
          // Contact details are not needed to restyle or rewrite, so they are not sent.
          input: {
            instruction,
            selection,
            template: doc.templateId,
            theme: doc.theme,
            sections: doc.sections.map(({ id, type, title, visible }) => ({ id, type, title, visible })),
            projects: doc.projects.map(({ id, title, description }) => ({ id, title, description })),
            hero: { name: doc.profile.name, headline: doc.profile.headline },
          },
          schema: ChangeRequest,
        }),
    },
  };
}

export interface AiStatus {
  available: boolean;
  provider: "mock" | "http" | "openai-compatible" | "none";
  detail: string;
}

export function aiStatus(env: NodeJS.ProcessEnv = process.env): AiStatus {
  const provider = env.MODEL_PROVIDER?.trim();
  // The first test is inlined by the build, so a run-time variable cannot switch the mock on.
  const production = process.env.NODE_ENV === "production" || env.NODE_ENV === "production";
  if (provider === "mock") {
    return production
      ? { available: false, provider: "none", detail: "The development mock is disabled in production." }
      : { available: true, provider: "mock", detail: "Development mock. Results are rule-based, not from your model." };
  }
  if (provider === "http" || provider === "openai-compatible") {
    if (production && env.MODEL_API_URL?.startsWith("http://")) {
      return { available: false, provider: "none", detail: "MODEL_API_URL must use https in production." };
    }
    return env.MODEL_API_URL
      ? { available: true, provider, detail: `Connected to ${env.MODEL_MODEL_ID || "the configured model"}.` }
      : { available: false, provider: "none", detail: "MODEL_API_URL is not set." };
  }
  return { available: false, provider: "none", detail: "No AI model is connected yet." };
}

export function getAI(env: NodeJS.ProcessEnv = process.env): AiProviders {
  const status = aiStatus(env);
  if (!status.available) throw new AiError("not_configured", status.detail);
  if (status.provider === "mock") return mockProviders;
  return modelProviders(
    {
      protocol: status.provider as "http" | "openai-compatible",
      url: env.MODEL_API_URL!,
      apiKey: env.MODEL_API_KEY ?? "",
      model: env.MODEL_MODEL_ID ?? "",
      timeoutMs: Number(env.MODEL_TIMEOUT_MS) || 45_000,
    },
    env.MODEL_MODEL_ID || status.provider,
  );
}
