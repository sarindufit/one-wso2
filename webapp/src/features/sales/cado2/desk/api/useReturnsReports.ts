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

// Deal Desk Lens's reports on why quotes were returned: one per finished
// quarter, made by the backend on its own. Deal Desk only.

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authedGet } from "@api/http";
import { httpRetry } from "@api/errors";
import { cado2ServiceUrls } from "@config/apiConfig";
import { useCado2Basis } from "@features/sales/cado2/api/cado2Basis";
import { cado2Send } from "@features/sales/cado2/api/cado2Http";
import type { AtWorkStep } from "@features/sales/cado2/approvals/components/DealReviewAtWork";

/** READY is final. Only a FAILED one can be run by hand. */
export type ReturnsReportStatus = "RUNNING" | "READY" | "FAILED";

export interface ReturnsReportItem {
  /** "2026-Q3" */
  readonly quarter: string;
  /** The first day it covers: later than the quarter's own when quotes began part-way. */
  readonly from: string;
  readonly to: string;
  readonly status: ReturnsReportStatus;
  /** Null until it is ready. */
  readonly returned: number | null;
}

export interface ReturnsIssue {
  readonly title: string;
  readonly count: number;
  /** The first of its returns. */
  readonly returns: readonly {
    readonly quoteId: number;
    readonly versionNumber: number;
    readonly quoteNumber: string;
    readonly accountName: string;
    readonly role: string;
    readonly reason: string;
  }[];
}

/** `issue` is the number, from 1, of the issue it is about. */
export interface ReturnsAdvice {
  readonly issue: number;
  readonly text: string;
}

export interface ReturnsReport extends ReturnsReportItem {
  readonly submitted: number | null;
  readonly previous: { readonly quarter: string; readonly returned: number; readonly submitted: number } | null;
  readonly progress: readonly AtWorkStep[];
  readonly startedAt: string;
  readonly finishedAt: string | null;
  /** Who ran it by hand; null when it ran automatically. */
  readonly runBy: string | null;
  readonly summary: string;
  /** The most returns first. */
  readonly issues: readonly ReturnsIssue[];
  /** Returns under no issue; `notRead` of them never reached the AI. */
  readonly other: number;
  readonly notRead: number;
  readonly tell: readonly ReturnsAdvice[];
  readonly train: readonly ReturnsAdvice[];
}

export interface ReturnsReports {
  /** Deal Desk Lens is switched on. */
  readonly enabled: boolean;
  /** The latest first. */
  readonly reports: readonly ReturnsReportItem[];
  /** The one asked for, else the latest that is ready. */
  readonly shown: ReturnsReport | null;
}

const POLL_MS = 2000;

/** Whether Deal Desk Lens is on, for the board to show its tab. It loads no report. */
export function useDeskLens() {
  const { getToken, ready, key } = useCado2Basis();
  return useQuery<{ readonly enabled: boolean }, Error>({
    queryKey: key("desk", "lens"),
    queryFn: async () => authedGet<{ readonly enabled: boolean }>(cado2ServiceUrls.deskLens, await getToken()),
    enabled: ready,
    staleTime: 5 * 60 * 1000,
    retry: httpRetry,
  });
}

export function useReturnsReports(quarter: string) {
  const { getToken, ready, key } = useCado2Basis();
  return useQuery<ReturnsReports, Error>({
    queryKey: key("desk", "returns-reports", quarter),
    queryFn: async () => authedGet<ReturnsReports>(cado2ServiceUrls.returnsReports(quarter), await getToken()),
    enabled: ready,
    placeholderData: keepPreviousData,
    refetchOnMount: "always",
    refetchInterval: (q) => (q.state.data?.reports.some((r) => r.status === "RUNNING") ? POLL_MS : false),
    retry: httpRetry,
  });
}

export function useRunReturnsReport() {
  const { getToken, key } = useCado2Basis();
  const queryClient = useQueryClient();
  return useMutation<ReturnsReports, Error, string>({
    mutationFn: async (quarter) => cado2Send<ReturnsReports>("POST", cado2ServiceUrls.returnsReportRun(quarter), await getToken(), {}),
    onSuccess: (r, quarter) => queryClient.setQueryData(key("desk", "returns-reports", quarter), r),
    // Refused: someone else ran it meanwhile.
    onError: () => queryClient.invalidateQueries({ queryKey: key("desk", "returns-reports") }),
  });
}
