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

import type { JSX } from "react";
import { ButtonBase, Stack, Typography } from "@wso2/oxygen-ui";
import { ChevronRightIcon } from "@wso2/oxygen-ui-icons-react";
import { reviewHasResult, reviewInProgress, reviewIncomplete, useDealReview } from "@features/sales/cado2/approvals/api/useDealReview";
import { findingCount, openRequests } from "@features/sales/cado2/approvals/model/dealReview";

/** Deal Desk Lens in Deal Desk's approval card: one line that opens its tab. */
export default function DealReviewLine({
  quoteId,
  versionNumber,
  onOpen,
}: {
  readonly quoteId: number;
  readonly versionNumber: number;
  readonly onOpen: () => void;
}): JSX.Element {
  const { data: r, error } = useDealReview(quoteId, versionNumber);
  const working = reviewInProgress(r);
  const incomplete = reviewIncomplete(r);
  const found = [r?.findings.length ? findingCount(r.findings.length) : "", openRequests(r?.return)].filter(Boolean).join(", ");
  const text = !r
    ? error
      ? "Couldn't be loaded"
      : "Loading…"
    : working
      ? "Reviewing now…"
      : !reviewHasResult(r)
        ? r.unavailable === "OFF"
          ? "Turned off"
          : r.unavailable
            ? "Not set up yet"
            : "Not reviewed yet"
        : incomplete
          ? `${r.status === "FAILED" ? "The review didn't finish" : "Only the rule checks ran"}${found ? `: ${found}` : ""}`
          : found || "Nothing to point out";
  return (
    <ButtonBase onClick={onOpen} sx={{ width: "100%", px: 2, py: 1.5, justifyContent: "space-between", gap: 1, textAlign: "left", "&:hover": { bgcolor: "action.hover" } }}>
      <span>
        <Typography component="span" variant="subtitle2" sx={{ display: "block", fontWeight: 700 }}>
          Deal Desk Lens
        </Typography>
        <Typography component="span" variant="body2" color="text.secondary">
          {text}
        </Typography>
      </span>
      <Stack component="span" direction="row" spacing={0.5} alignItems="center" sx={{ color: "primary.main", flexShrink: 0 }}>
        <Typography component="span" variant="body2" sx={{ fontWeight: 700 }}>
          {working ? "Watch" : "Open"}
        </Typography>
        <ChevronRightIcon size={16} aria-hidden />
      </Stack>
    </ButtonBase>
  );
}
