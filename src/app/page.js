import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import App from "@/components/App";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getSession();
  if (!session) redirect("/login");
  return <App loginId={session.loginId} />;
}
