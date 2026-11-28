import { notFound } from "next/navigation";
import { Editor } from "@/components/editor/Editor";
import { samplePortfolio } from "@/lib/portfolio/sample";

/** Development only: the real editor with an in-memory backend and the mock model. */
export default function Playground() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <div className="flex h-dvh flex-col">
      <h1 className="sr-only">Editor playground</h1>
      <Editor
        playground
        initialDoc={samplePortfolio("minimal")}
        initialVersion={1}
        published={null}
        appUrl="http://localhost:3000"
        aiNote="Playground with the development mock. Results are rule-based, not from your model."
        confirmBroad
      />
    </div>
  );
}
