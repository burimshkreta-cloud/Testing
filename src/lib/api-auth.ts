import { NextResponse } from "next/server";
import type { Session } from "next-auth";
import { auth } from "@/lib/auth";
import { isReadOnly } from "@/lib/rbac";

export async function requireApiSession() {
  const session = await auth();
  if (!session?.user) {
    return { session: null, error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  return { session, error: null };
}

export function requireWriteAccess(session: Session) {
  if (isReadOnly(session.user.role)) {
    return NextResponse.json({ error: "Area Manager access is read-only." }, { status: 403 });
  }
  return null;
}
