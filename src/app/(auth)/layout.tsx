import { Logo } from "@/components/Logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:grid-rows-none">
      {/* A title card beside the form; on small screens it shrinks to the header bar. */}
      <div className="on-dark flex flex-col justify-between gap-10 bg-cobalt p-4 lg:p-10">
        <Logo light />
        <p className="title-type title-in hidden whitespace-nowrap text-[min(6rem,4.8vw)] uppercase lg:block">
          Your work,
          <br />
          top billing
        </p>
        <p className="hidden max-w-sm lg:block">Upload a resume, check what was found, and share one link.</p>
      </div>
      <main className="flex items-start justify-center px-4 py-12 lg:items-center lg:py-16">{children}</main>
    </div>
  );
}
