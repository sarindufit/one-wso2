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

import type { DealReviewReturn } from "@features/sales/cado2/approvals/api/useDealReview";

/** "4 findings". */
export const findingCount = (n: number) => `${n} ${n === 1 ? "finding" : "findings"}`;

/** What the last return asked for and wasn't clearly done: "2 of 3 requests still open"; "" without any. */
export function openRequests(r: DealReviewReturn | null | undefined): string {
  const points = r?.points ?? [];
  const open = points.filter((p) => p.outcome !== "ADDRESSED").length;
  return open ? `${open} of ${points.length} ${points.length === 1 ? "request" : "requests"} still open` : "";
}
