import { getSession } from "@/lib/auth";
import { store, storageMode } from "@/lib/db";
import { json } from "@/lib/api";

export async function GET() {
  const session = await getSession();
  const userCount = await store.countUsers();
  const email = session ? session.email || session.loginId : null;
  return json({
    hasUser: userCount > 0,
    user: session ? { email, loginId: email } : null,
    storageMode,
  });
}
