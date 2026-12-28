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

import type { DealReviewFinding } from "@features/sales/cado2/approvals/api/useDealReview";

/** What each check is about, in a headline. */
const TOPIC: Record<string, string> = {
  DISCOUNT_OUTLIER: "the discount",
  DISCOUNT_JUSTIFICATION: "the discount",
  SPECIAL_TERMS: "the special terms",
  VERSION_CHANGE: "what changed since the last version",
  DEAL_TYPE: "the deal type",
  PARTNER: "the partner",
  LEGAL_ENTITY: "legal names",
  SHIP_TO: "the ship-to",
  SALESFORCE_CHANGED: "Salesforce changes",
  SUPPORT_PLAN: "the support plan",
};

/** "4 points to look at, mostly about the discount": the topic that cost over half the points. */
export function reviewHeadline(findings: readonly DealReviewFinding[]): string {
  if (!findings.length) return "Nothing to point out";
  const count = `${findings.length} ${findings.length === 1 ? "point" : "points"} to look at`;
  const lost = new Map<string, number>();
  for (const f of findings) {
    const topic = TOPIC[f.check];
    if (topic) lost.set(topic, (lost.get(topic) ?? 0) + f.pointsLost);
  }
  const total = findings.reduce((sum, f) => sum + f.pointsLost, 0);
  const [topic, points] = [...lost].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
  if (!topic || points * 2 <= total) return count;
  return `${count}, ${lost.size === 1 ? "about" : "mostly about"} ${topic}`;
}

/** The questions for the account manager, each once, with the number of the finding that asks it first. */
export function reviewQuestions(findings: readonly DealReviewFinding[]): { number: number; text: string }[] {
  const out: { number: number; text: string }[] = [];
  findings.forEach((f, i) => {
    const text = f.followUp.trim();
    if (text && !out.some((q) => q.text === text)) out.push({ number: i + 1, text });
  });
  return out;
}

/** As pasted into an email or a chat. One question needs no number. */
export const questionsText = (questions: readonly { text: string }[]) =>
  questions.length === 1 ? questions[0].text : questions.map((q, i) => `${i + 1}. ${q.text}`).join("\n");
