import { connection } from "next/server";
import { features } from "@/server/env";

export async function GET() {
  await connection(); // read env at request time, not build time
  return Response.json(features());
}
