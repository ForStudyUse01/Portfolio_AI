import { requireUser } from "@/lib/session";
import { Nav } from "./Nav";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireUser();
  return (
    <div className="flex min-h-screen flex-col lg:h-screen lg:flex-row">
      <Nav email={user.email ?? ""} />
      <main className="flex min-h-0 min-w-0 flex-1 flex-col lg:overflow-y-auto">{children}</main>
    </div>
  );
}
