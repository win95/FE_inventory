"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ApiError, fetchCaseStudies, fetchSuggest, isEmptySuggest, subscribeNetworkStats } from "@/lib/api";
import type { CaseStudy, LoadState, SuggestResponse } from "@/lib/types";
import AdvertiserAuthModal from "@/components/AdvertiserAuthModal";
import { useLocale } from "@/components/LocaleProvider";
import { withLocale } from "@/lib/i18n";

function AdvertisersContent({ prompt }: { prompt: string }) {
  const router = useRouter();
  const { locale, t } = useLocale();
  const hasPrompt = prompt.trim().length > 0;
  const [state, setState] = useState<LoadState<SuggestResponse>>({ status: "loading" });
  const [studies, setStudies] = useState<CaseStudy[]>([]);
  const [editing, setEditing] = useState(false);
  const [selectedCities, setSelectedCities] = useState<Set<string> | null>(null);
  const [authTitle, setAuthTitle] = useState<string | null>(null);

  useEffect(() => {
    if (!hasPrompt) return;
    let cancelled = false;
    fetchSuggest(prompt, locale)
      .then((data) => {
        if (cancelled) return;
        if (isEmptySuggest(data)) setState({ status: "empty" });
        else {
          setState({ status: "ready", data });
          if (data.cities) {
            const ranked = [...data.cities]
              .filter((c) => c.monthlyEngagements !== null && c.monthlyEngagements !== undefined)
              .sort((a, b) => (b.monthlyEngagements ?? 0) - (a.monthlyEngagements ?? 0));
            setSelectedCities((prev) => {
              if (prev !== null) return prev;
              return new Set(ranked.slice(0, 3).map((c) => c.name));
            });
          }
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setState({
            status: "error",
            message: err instanceof ApiError ? err.message : t("adv.loadFailedFallback"),
          });
        }
      });
    fetchCaseStudies(locale)
      .then((data) => {
        if (!cancelled) setStudies(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [prompt, hasPrompt, locale, t]);

  useEffect(() => {
    if (!hasPrompt || state.status !== "ready") return;
    const unsubscribe = subscribeNetworkStats(
      () => {
        fetchSuggest(prompt, locale, { logPrompt: false })
          .then((data) => {
            if (!isEmptySuggest(data)) setState({ status: "ready", data });
          })
          .catch(() => {});
      },
      () => {},
      locale,
    );
    return unsubscribe;
  }, [prompt, hasPrompt, locale, state.status]);

  const resubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("edit-prompt") ?? "").trim();
    if (!value || value === prompt) return;
    router.push(withLocale(`/advertisers?prompt=${encodeURIComponent(value)}`, locale));
  };

  const cityTotals = useMemo(() => {
    if (state.status !== "ready" || !state.data.cities || !selectedCities) return null;
    const chosen = state.data.cities.filter((c) => selectedCities.has(c.name));
    const sum = (pick: (c: (typeof chosen)[number]) => number | null | undefined) =>
      chosen.reduce<number | null>((acc, c) => {
        const v = pick(c);
        if (v === null || v === undefined) return acc;
        return (acc ?? 0) + v;
      }, null);
    return {
      count: chosen.length,
      reach: sum((c) => c.reach),
      engagements: sum((c) => c.monthlyEngagements),
    };
  }, [state, selectedCities]);

  return (
    <main>
      <Link href={withLocale("/", locale)}>{t("common.backHome")}</Link>
      {editing ? (
        <form onSubmit={resubmit}>
          <label htmlFor="edit-prompt">{t("adv.editLabel")}</label>
          <input id="edit-prompt" name="edit-prompt" type="text" defaultValue={prompt} />
          <button type="submit">{t("adv.update")}</button>
          <button type="button" onClick={() => setEditing(false)}>
            {t("adv.cancel")}
          </button>
        </form>
      ) : (
        <>
          <p>{prompt || t("adv.noPrompt")}</p>
          {prompt ? (
            <button type="button" onClick={() => setEditing(true)}>
              {t("adv.edit")}
            </button>
          ) : null}
          <button type="button" onClick={() => setAuthTitle(t("adv.modalShare"))}>
            {t("adv.shareSave")}
          </button>
        </>
      )}

      {hasPrompt && state.status === "loading" && <p>{t("adv.loadingResults")}</p>}
      {(!hasPrompt || state.status === "empty") && <p>{!prompt.trim() ? t("adv.noPromptHint") : t("adv.noResultHint")}</p>}
      {state.status === "error" && (
        <>
          <p>{state.message}</p>
          <button type="button" onClick={() => window.location.reload()}>
            {t("common.retry")}
          </button>
        </>
      )}

      {state.status === "ready" && state.data.cities && selectedCities && (
        <section>
          <h2>{t("adv.locationsTitle")}</h2>
          {cityTotals ? (
            <p>
              {t("adv.citiesSelected", { count: String(cityTotals.count) })} — reach {cityTotals.reach} — eng{" "}
              {cityTotals.engagements}
            </p>
          ) : null}
          <ul>
            {state.data.cities.map((city) => (
              <li key={city.name}>
                <button
                  type="button"
                  aria-pressed={selectedCities.has(city.name)}
                  onClick={() => {
                    setSelectedCities((prev) => {
                      const next = new Set(prev ?? []);
                      if (next.has(city.name)) next.delete(city.name);
                      else next.add(city.name);
                      return next;
                    });
                  }}
                >
                  {city.name}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setAuthTitle(t("adv.modalDrill"))}>
            {t("adv.drillDownNote")}
          </button>
        </section>
      )}

      {state.status === "ready" && (
        <section>
          <h2>{t("adv.formatsTitle")}</h2>
          <ul>
            {state.data.formats.map((format) => (
              <li key={format.name}>
                {format.name} — {format.description}
                <button type="button" onClick={() => setAuthTitle(t("adv.modalCustom"))}>
                  preview
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2>{t("adv.studiesTitle")}</h2>
        <ul>
          {studies.map((study) => (
            <li key={study.title}>
              <button type="button" onClick={() => setAuthTitle(t("adv.modalStudy", { name: study.title }))}>
                {study.title}
              </button>
            </li>
          ))}
        </ul>
      </section>

      {authTitle && <AdvertiserAuthModal title={authTitle} onClose={() => setAuthTitle(null)} />}
    </main>
  );
}

function AdvertisersShell() {
  const searchParams = useSearchParams();
  const prompt = searchParams.get("prompt") ?? "";
  return <AdvertisersContent key={prompt} prompt={prompt} />;
}

export default function AdvertisersPage() {
  const { t } = useLocale();
  return (
    <Suspense fallback={<main><p>{t("common.loading")}</p></main>}>
      <AdvertisersShell />
    </Suspense>
  );
}