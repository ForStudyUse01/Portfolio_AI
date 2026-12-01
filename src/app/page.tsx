import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui";
import { isStaticPreview } from "@/lib/preview";
import { HeroDemo, TemplateGallery } from "./_landing/Showcase";

const STEPS = [
  { title: "Bring your work", body: "Upload a PDF or DOCX resume and, if you like, connect GitHub with read-only access. You choose which repositories." },
  { title: "Check what was found", body: "Review every extracted fact before it reaches your portfolio. Anything uncertain is flagged, nothing is made up." },
  { title: "Shape it, then publish", body: "Click any part of the page, say what should change, and keep or discard the result. Publish to a link recruiters can open without an account." },
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 lg:grid-cols-[1fr_1.05fr] lg:py-20">
          <div>
            <h1 className="text-hero font-semibold leading-[0.98] tracking-tight">Your work, told the way you would tell it.</h1>
            <p className="mt-6 max-w-md text-lg text-muted">
              YourStory AI builds a developer portfolio from your resume and GitHub. Then you point at anything and say how it should change.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {!isStaticPreview && (
                <Button asChild size="lg">
                  <Link href="/signup">Create your portfolio</Link>
                </Button>
              )}
              <Button asChild size="lg" variant={isStaticPreview ? "primary" : "secondary"}>
                <Link href="/templates">Explore templates</Link>
              </Button>
            </div>
          </div>
          <HeroDemo />
        </section>

        <section className="border-y border-line bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <h2 className="text-title font-semibold">How it works</h2>
            <ol className="mt-8 grid gap-8 md:grid-cols-3">
              {STEPS.map((step, i) => (
                <li key={step.title} className="border-t-2 border-ink pt-4">
                  <h3 className="text-xl font-semibold">
                    {i + 1}. {step.title}
                  </h3>
                  <p className="mt-2 text-muted">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="text-title font-semibold">Fifteen templates, fifteen different layouts</h2>
          <p className="mb-8 mt-2 max-w-xl text-muted">Switch whenever you like. Your content stays exactly where it is.</p>
          <TemplateGallery />
        </section>
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 px-4 py-6 text-sm text-muted">
          <span>YourStory AI</span>
          <span className="flex gap-4">
            <Link href="/privacy" className="hover:underline">
              How your data is used
            </Link>
            {!isStaticPreview && (
              <>
                <Link href="/login" className="hover:underline">
                  Log in
                </Link>
                <Link href="/signup" className="hover:underline">
                  Sign up
                </Link>
              </>
            )}
          </span>
        </div>
      </footer>
    </>
  );
}
