import { TESTNET } from "@/config/testnet";
import { listedTerm } from "@/features/record";
import { getRates, ratesJson } from "@/features/record/server";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/rates/[termDays]/data.json">
) {
  const termDays = listedTerm((await params).termDays, TESTNET.terms);
  if (termDays === null) {
    return Response.json({ error: "Not a listed loan length" }, { status: 404 });
  }
  const tenor = (await getRates()).tenors.find((item) => item.termDays === termDays);
  return Response.json(ratesJson(termDays, tenor?.records ?? []));
}
