"use client";

import { useQuery } from "@tanstack/react-query";
import { deskKeys, readHistory, readSchedule, readSeries } from "./data";

export function useSchedule() {
  return useQuery({
    queryKey: deskKeys.schedule(),
    queryFn: readSchedule,
    refetchInterval: 60_000,
  });
}

export function useMyDates(address: string | null) {
  const history = useQuery({
    queryKey: deskKeys.history(address ?? "none"),
    queryFn: () => readHistory(address ?? ""),
    enabled: address !== null,
    refetchInterval: 60_000,
  });
  const account = history.data?.account;
  const ids = [
    ...new Set([
      ...(account?.obligations.map((item) => item.seriesId) ?? []),
      ...(account?.claims.map((item) => item.seriesId) ?? []),
    ]),
  ].sort((a, b) => a - b);
  const series = useQuery({
    queryKey: deskKeys.series(ids),
    queryFn: () => readSeries(ids),
    enabled: ids.length > 0,
  });
  return { history, series, ids };
}
