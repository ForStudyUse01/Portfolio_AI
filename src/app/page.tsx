import Link from "next/link";
import { Button } from "@/components/ui";
import { isStaticPreview } from "@/lib/preview";
import { BigWords, Magnetic, StackScenes } from "./_landing/Motion";
import { Opening, TemplateWall } from "./_landing/Showcase";

const SCENES = [
  { title: "Upload your resume", body: "PDF or DOCX. Connect GitHub too if you like, with read-only access, and choose which repositories to include." },
  { title: "Check every line", body: "Nothing reaches your portfolio until you have seen it. Anything uncertain is flagged, and nothing is made up." },
  { title: "Share one link", body: "Choose a template, change what you want, publish. Anyone can open your page without an account." },
];

// Each line is something the code does. Keep it that way.
const CREDITS = [
  ["Your data", "Every read and write checks who owns the record."],
  ["Passwords", "Hashed with scrypt in the built-in database, or handled by Supabase Auth when it is connected."],
  ["Browser security", "A new Content Security Policy nonce on every request."],
  ["Uploads", "Files are checked by their first bytes, not only their name."],
  ["AI changes", "The model may only return typed operations, which are validated and shown to you before they apply."],
  ["Tests", "Automated tests cover sign-in, data isolation, publishing and resume reading."],
  ["Built with", "Next.js, React, TypeScript, Tailwind CSS, Framer Motion and Vitest."],
];

export default function Home() {
  const primary = isStaticPreview ? { href: "/templates", label: "Explore templates" } : { href: "/signup", label: "Make my site" };
  return (
    <>
      <div className="reel-progress" aria-hidden />
      <main>
        <Opening />
        <BigWords />

        <section className="pb-24 pt-8">
          <div className="mx-auto mb-12 max-w-6xl px-4">
            <h2 className="title-type text-scene">Fifteen ways to be seen</h2>
            <p className="mt-3 max-w-xl text-lg text-muted">Fifteen different layouts, not fifteen colour schemes. Switch whenever you like; your content stays put.</p>
          </div>
          <TemplateWall />
        </section>

        <StackScenes scenes={SCENES} />

        <section className="on-dark bg-night py-24" aria-labelledby="credits">
          <div className="mx-auto max-w-4xl px-4">
            <h2 id="credits" className="title-type text-center text-scene">How it is built</h2>
            <dl className="mt-14 space-y-6">
              {CREDITS.map(([role, detail]) => (
                <div key={role} className="rise-on-view grid gap-1 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-8">
                  <dt className="font-display text-lg font-bold sm:text-right">{role}</dt>
                  <dd className="text-night-muted">{detail}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-14 text-center">
              <a href="https://github.com/ForStudyUse01/Portfolio_AI" className="font-semibold underline underline-offset-4">
                Read the source code
              </a>
            </p>
          </div>
        </section>

        <section className="on-dark bg-cobalt py-28 text-center">
          <div className="mx-auto max-w-4xl px-4">
            <h2 className="stretch-on-view title-type text-hero">Your turn</h2>
            <p className="mx-auto mt-4 max-w-md text-lg">A resume and a few minutes is enough for a first version.</p>
            <Magnetic className="mt-8">
              <Button asChild size="lg" variant="light">
                <Link href={primary.href}>{primary.label}</Link>
              </Button>
            </Magnetic>
          </div>
        </section>
      </main>
      <footer className="bg-night text-night-muted">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 px-4 py-6 text-sm">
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
