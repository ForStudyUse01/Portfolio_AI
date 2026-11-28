import { Logo } from "@/components/Logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="p-4">
        <Logo />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-20">{children}</main>
    </div>
  );
}
