import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = { title: "How your data is used" };

const ITEMS = [
  ["Resumes", "Stored in private storage while you review the extracted details. The file is deleted when you apply the review or remove it. The extracted text is sent to the configured AI model to be turned into fields."],
  ["GitHub", "A GitHub App with read-only access to metadata and contents of the repositories you authorise. We read repository details, languages, topics, READMEs, recent commit counts and a few manifest files. Deeper source reading happens only if you ask for it. Files that usually hold secrets are never read."],
  ["Tokens", "We store the GitHub installation number, not access tokens. Short-lived tokens are created when needed and discarded."],
  ["AI edits", "Your instruction and the selected content are sent to the model. We keep the instruction and the resulting change in your history. Prompts and documents are not written to server logs."],
  ["Training", "Private repositories and resumes are not used to train models."],
  ["Publishing", "Recruiters receive a copy that contains only visible content. Hidden sections, hidden contact details and private repository links are left out of the data."],
  ["Deletion", "Deleting your account removes your portfolio, history, stored files and GitHub link."],
];

export default function Privacy() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-4 py-12">
        <h1 className="text-title font-semibold">How your data is used</h1>
        <dl className="mt-8 space-y-6">
          {ITEMS.map(([term, text]) => (
            <div key={term} className="border-t border-line pt-4">
              <dt className="font-display text-lg font-semibold">{term}</dt>
              <dd className="mt-1 text-muted">{text}</dd>
            </div>
          ))}
        </dl>
      </main>
    </>
  );
}
