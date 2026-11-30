"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ApiError, fetchCoverage, fetchNetworkStats, subscribeNetworkStats } from "@/lib/api";
import type { CoverageResponse, NetworkStats } from "@/lib/types";
import AdvertiserAuthModal from "@/components/AdvertiserAuthModal";
import { useLocale } from "@/components/LocaleProvider";
import { withLocale } from "@/lib/i18n";

type PageState =
  | { status: "loading" }
  | { status: "ready"; stats: NetworkStats | null; coverage: CoverageResponse }
  | { status: "error"; message: string };

const DIRECTORY_CATEGORIES: Record<"vi" | "en", string[]> = {
  vi: ["Bán lẻ", "F&B", "Giao thông", "Y tế"],
  en: ["Retail", "F&B", "Transit", "Healthcare"],
};

export default function LocationsPage() {
  const { locale, t } = useLocale();
  const [state, setState] = useState<PageState>({ status: "loading" });
  const [category, setCategory] = useState<string | null>(null);
  const [authTitle, setAuthTitle] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchNetworkStats(), fetchCoverage(locale)])
      .then(([stats, coverage]) => {
        if (cancelled) return;
        setState({
          status: "ready",
          stats,
          coverage: coverage ?? { provinces: [], venueTypes: [] },
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setState({
          status: "error",
          message: err instanceof ApiError ? err.message : t("locations.loadFailed"),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [locale, t]);

  useEffect(() => {
    if (state.status !== "ready") return;
    const unsubscribe = subscribeNetworkStats(
      () => {
        Promise.all([fetchNetworkStats(), fetchCoverage(locale)])
          .then(([stats, coverage]) => {
            setState((prev) =>
              prev.status === "ready"
                ? { status: "ready", stats, coverage: coverage ?? prev.coverage }
                : prev,
            );
          })
          .catch(() => {});
      },
      () => {},
      locale,
    );
    return unsubscribe;
  }, [locale, state.status]);

  const effectiveCategory =
    category && DIRECTORY_CATEGORIES[locale].includes(category) ? category : null;

  const directory = useMemo(() => {
    if (state.status !== "ready" || !state.coverage.directory) return [];
    if (!effectiveCategory) return state.coverage.directory;
    return state.coverage.directory.filter((d) => d.category === effectiveCategory);
  }, [state, effectiveCategory]);

  return (
    <main>
      <h1>{t("locations.title")}</h1>
      <p>
        <Link href={withLocale("/", locale)}>{t("common.backHome")}</Link>
      </p>
      <p>{t("locations.subtitle")}</p>

      {state.status === "loading" && <p>{t("locations.loading")}</p>}
      {state.status === "error" && (
        <>
          <p>{state.message}</p>
          <button type="button" onClick={() => window.location.reload()}>
            {t("common.retry")}
          </button>
        </>
      )}

      {state.status === "ready" && state.stats && (
        <ul>
          <li>
            {t("stats.connections")}: {state.stats.connections}
          </li>
          <li>
            {t("stats.provinces")}: {state.stats.provinces}
          </li>
          <li>
            {t("stats.chains")}: {state.stats.chains}
          </li>
          <li>
            {t("stats.venues")}: {state.stats.venues}
          </li>
        </ul>
      )}

      {state.status === "ready" && (
        <>
          <h2>{t("locations.directoryTitle")}</h2>
          <p>
            <button type="button" onClick={() => setCategory(null)}>
              {t("locations.all")}
            </button>
            {DIRECTORY_CATEGORIES[locale].map((c) => (
              <button key={c} type="button" onClick={() => setCategory(c)}>
                {c}
              </button>
            ))}
          </p>
          <ul>
            {directory.map((entry) => (
              <li key={entry.name}>
                <button type="button" onClick={() => setAuthTitle(t("locations.modalDetails", { name: entry.name }))}>
                  {entry.name} — {entry.subtitle}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setAuthTitle(t("locations.modalSignIn"))}>
            {t("locations.modalSignIn")}
          </button>
        </>
      )}

      {authTitle && <AdvertiserAuthModal title={authTitle} onClose={() => setAuthTitle(null)} />}
    </main>
  );
}