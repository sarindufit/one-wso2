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
import type { DealReviewFinding } from "@features/sales/cado2/approvals/api/useDealReview";
import { questionsText, reviewHeadline, reviewQuestions } from "./dealReview";

const f = (check: string, pointsLost: number, followUp = "") => ({ check, pointsLost, followUp }) as DealReviewFinding;

describe("Deal Desk Lens headline", () => {
  it("names the topic that cost over half the points", () => {
    expect(reviewHeadline([])).toBe("Nothing to point out");
    expect(reviewHeadline([f("SHIP_TO", 8)])).toBe("1 point to look at, about the ship-to");
    expect(reviewHeadline([f("DISCOUNT_OUTLIER", 10), f("DISCOUNT_JUSTIFICATION", 10), f("SHIP_TO", 8), f("SPECIAL_TERMS", 4)])).toBe(
      "4 points to look at, mostly about the discount",
    );
    expect(reviewHeadline([f("SHIP_TO", 8), f("DISCOUNT_OUTLIER", 8)])).toBe("2 points to look at");
    expect(reviewHeadline([f("A_NEW_CHECK", 8)])).toBe("1 point to look at");
  });
});

describe("Deal Desk Lens questions", () => {
  it("lists each question once, with its finding's number", () => {
    const questions = reviewQuestions([f("A", 1, "Why?"), f("B", 1), f("C", 1, "Who?"), f("D", 1, " Why? ")]);
    expect(questions).toEqual([{ number: 1, text: "Why?" }, { number: 3, text: "Who?" }]);
    expect(questionsText(questions)).toBe("1. Why?\n2. Who?");
    expect(questionsText([{ text: "Why?" }])).toBe("Why?");
  });
});
