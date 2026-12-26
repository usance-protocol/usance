import { TESTNET } from "@/config/testnet";
import { listedTerm } from "@/features/record";
import { getRates, ratesCsv } from "@/features/record/server";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/rates/[termDays]/data.csv">
) {
  const termDays = listedTerm((await params).termDays, TESTNET.terms);
  if (termDays === null) {
    return new Response("Not a listed loan length", { status: 404 });
  }
  const tenor = (await getRates()).tenors.find((item) => item.termDays === termDays);
  return new Response(ratesCsv(termDays, tenor?.records ?? []), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `inline; filename="usance-${termDays}-day-rates.csv"`,
    },
  });
}
