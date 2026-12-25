import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { readCode } from "@/lib/share/code";

/** Someone's invite link. Anything that isn't a real code just goes to the front page. */
export async function GET(_request: NextRequest, { params }: RouteContext<"/r/[code]">) {
  const code = readCode((await params).code);
  redirect(code ? `/?ref=${code}` : "/");
}
