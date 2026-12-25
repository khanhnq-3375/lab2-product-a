import { redirect } from "next/navigation";
import { Shell } from "@/components/shell";
import { UserProvider } from "@/components/user-context";
import { getUser } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  if (!user) redirect("/login");
  return (
    <UserProvider user={user}>
      <Shell>{children}</Shell>
    </UserProvider>
  );
}
