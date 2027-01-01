// Copyright (c) 2026 WSO2 LLC. (https://www.wso2.com).
//
// WSO2 LLC. licenses this file to you under the Apache License,
// Version 2.0 (the "License"); you may not use this file except
// in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing,
// software distributed under the License is distributed on an
// "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
// KIND, either express or implied.  See the License for the
// specific language governing permissions and limitations
// under the License.

// Deal Desk Lens, the AI review agent: its review of a submitted version.
// Deal Desk only (Review.dealDeskLens).

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authedGet } from "@api/http";
import { httpRetry } from "@api/errors";
import { cado2ServiceUrls } from "@config/apiConfig";
import { useCado2Basis, type Cado2Key } from "@features/sales/cado2/api/cado2Basis";
import { cado2Send } from "@features/sales/cado2/api/cado2Http";

/** NONE: never reviewed. PARTIAL: only the rule checks finished. FAILED: it stopped part-way. */
export type DealReviewStatus = "NONE" | "QUEUED" | "RUNNING" | "DONE" | "PARTIAL" | "FAILED";

export interface DealReviewCheck {
  readonly check: string;
  readonly label: string;
  readonly state: "FOUND" | "CLEAR" | "NOT_CHECKED";
  /** Why it couldn't be checked, or what it was compared with. */
  readonly note: string;
}

/** One thing a run did; `detail` is what came of it. */
export interface DealReviewStep {
  readonly step: "QUOTE" | "SALESFORCE" | "TEXTS" | "SIMILAR" | "CUSTOMER" | "RETURNS";
  readonly text: string;
  readonly detail: string;
}

export interface DealReviewFinding {
  readonly key: string;
  readonly check: string;
  readonly source: "CODE" | "AI";
  /** Only the rule checks may confirm. */
  readonly status: "CONFIRMED" | "NEEDS_VERIFICATION";
  readonly title: string;
  readonly reason: string;
  /** Its place in the quote, as a review note's; "" for none. */
  readonly target: string;
  /** What similar deals got, beside this discount; null without enough of them. */
  readonly usual?: { readonly low: number; readonly high: number; readonly discount: number } | null;
  /** The typed text it is about; "" for none. */
  readonly quote?: string;
  /** Names in the reason, to set in bold. */
  readonly names?: readonly string[];
  /** What an AI finding rests on, in words. */
  readonly evidence: readonly string[];
  /** The caller's own feedback; null for none yet. */
  readonly helpful: boolean | null;
}

/** Why Deal Desk Lens isn't at work: an Admin turned it off, or this environment has none. */
export type LensUnavailableReason = "OFF" | "NOT_SET_UP";

/** One thing the last return note asked for. */
export interface DealReviewReturnPoint {
  readonly asked: string;
  readonly outcome: "ADDRESSED" | "NOT_ADDRESSED" | "UNSURE";
  readonly detail: string;
}

/** The last return note beside what changed since. */
export interface DealReviewReturn {
  /** Who returned it, such as Deal Desk. */
  readonly roleLabel: string;
  readonly versionNumber: number;
  readonly note: string;
  /** Empty when the AI didn't compare it. */
  readonly points: readonly DealReviewReturnPoint[];
  /** What no point is about; every change without points. */
  readonly changes: readonly string[];
}

/** One check it makes today, explained by the backend that makes it. */
export interface DealReviewGuideCheck {
  readonly label: string;
  readonly about: string;
  readonly source: "CODE" | "AI";
}

export interface DealReview {
  readonly guide?: readonly DealReviewGuideCheck[];
  /** Set while it isn't at work; the rest is then the review made before, if any. */
  readonly unavailable?: LensUnavailableReason;
  readonly status: DealReviewStatus;
  /** Empty until the rule checks have run. */
  readonly checks: readonly DealReviewCheck[];
  /** The most serious first. */
  readonly findings: readonly DealReviewFinding[];
  /** Null unless the last version was returned. */
  readonly return?: DealReviewReturn | null;
  /** A draft to return the quote with; "" when there is nothing to ask for. */
  readonly returnNote?: string;
  /** What the latest run has done so far. */
  readonly progress?: readonly DealReviewStep[];
  /** The latest run didn't finish: this is the one before it. */
  readonly lastRunFailed?: boolean;
  readonly canRun: boolean;
  readonly finishedAt: string | null;
}

/** It is on its way: ask again soon. */
export const reviewInProgress = (r: DealReview | undefined) => r?.status === "QUEUED" || r?.status === "RUNNING";

/** It ended without the AI's part. */
export const reviewIncomplete = (r: DealReview | undefined) => r?.status === "PARTIAL" || r?.status === "FAILED";

/** There is something to show: the rule checks ran, at least. */
export const reviewHasResult = (r: DealReview) => r.status === "DONE" || r.status === "PARTIAL" || (r.status !== "NONE" && r.checks.length > 0);

const POLL_MS = 1000;

/**
 * Kept apart from QuickQuote's own keys: saving the special terms refreshes
 * all of those and waits for them, and must not wait for Deal Desk Lens.
 */
export const dealReviewKey = (key: (...parts: readonly unknown[]) => Cado2Key, ...version: readonly number[]): Cado2Key => [
  "deal-desk-lens",
  ...key("deal-review", ...version),
];

export function useDealReview(quoteId: number, version: number) {
  const { getToken, ready, key } = useCado2Basis();
  return useQuery<DealReview, Error>({
    queryKey: dealReviewKey(key, quoteId, version),
    queryFn: async () => authedGet<DealReview>(cado2ServiceUrls.dealReview(quoteId, version), await getToken()),
    enabled: ready,
    staleTime: 0,
    refetchOnMount: "always",
    refetchInterval: (q) => (reviewInProgress(q.state.data) ? POLL_MS : false),
    retry: httpRetry,
  });
}

export function useRunDealReview(quoteId: number, version: number) {
  const { getToken, key } = useCado2Basis();
  const queryClient = useQueryClient();
  return useMutation<DealReview, Error, void>({
    mutationFn: async () => cado2Send<DealReview>("POST", cado2ServiceUrls.dealReviewRun(quoteId, version), await getToken(), {}),
    onSuccess: (r) => queryClient.setQueryData(dealReviewKey(key, quoteId, version), r),
  });
}

export function useDealReviewFeedback(quoteId: number, version: number) {
  const { getToken, key } = useCado2Basis();
  const queryClient = useQueryClient();
  return useMutation<unknown, Error, { findingKey: string; helpful: boolean; comment?: string }>({
    mutationFn: async (body) => cado2Send<unknown>("POST", cado2ServiceUrls.dealReviewFeedback(quoteId, version), await getToken(), body),
    onSuccess: (_, { findingKey, helpful }) =>
      queryClient.setQueryData<DealReview>(dealReviewKey(key, quoteId, version), (r) =>
        r ? { ...r, findings: r.findings.map((f) => (f.key === findingKey ? { ...f, helpful } : f)) } : r,
      ),
  });
}
