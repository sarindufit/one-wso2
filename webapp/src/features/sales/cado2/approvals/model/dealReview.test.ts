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

import { describe, expect, it } from "vitest";
import type { DealReviewReturn } from "@features/sales/cado2/approvals/api/useDealReview";
import { openRequests } from "./dealReview";

describe("what the last return asked for", () => {
  const back = (...outcomes: string[]) => ({ points: outcomes.map((outcome) => ({ outcome })) }) as unknown as DealReviewReturn;

  it("counts what wasn't clearly done", () => {
    expect(openRequests(back("ADDRESSED", "NOT_ADDRESSED", "UNSURE"))).toBe("2 of 3 requests still open");
    expect(openRequests(back("UNSURE"))).toBe("1 of 1 request still open");
    expect(openRequests(back("ADDRESSED"))).toBe("");
    expect(openRequests(back())).toBe("");
    expect(openRequests(null)).toBe("");
  });
});
