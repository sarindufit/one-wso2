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

import type { ReturnsReport, ReturnsReportItem } from "../api/useReturnsReports";

/** "2026-Q3" → "Q3 2026". */
export const quarterLabel = (quarter: string): string => quarter.split("-").reverse().join(" ");

const part = (date: string, options: Intl.DateTimeFormatOptions): string =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });

/** "Jul – Sep 2026", or "3 Aug – 30 Sep 2026" when quotes began part-way. */
export function periodLabel({ quarter, from, to }: Pick<ReturnsReportItem, "quarter" | "from" | "to">): string {
  const firstMonth = Number(quarter.slice(-1)) * 3 - 2;
  const whole = from.endsWith(`-${String(firstMonth).padStart(2, "0")}-01`);
  const days: Intl.DateTimeFormatOptions = whole ? { month: "short" } : { day: "numeric", month: "short" };
  return `${part(from, days)} – ${part(to, { ...days, year: "numeric" })}`;
}

export const returns = (n: number): string => `${n} ${n === 1 ? "return" : "returns"}`;

type Advice = Pick<ReturnsReport, "tell" | "train">;

/** The advice alone, to paste into an email. */
export function adviceText({ tell, train }: Advice): string {
  const block = (title: string, list: Advice["tell"]) => (list.length ? [[title, ...list.map((a) => `- ${a.text}`)].join("\n")] : []);
  return [...block("Tell account managers", tell), ...block("Add to their training", train)].join("\n\n");
}

/** The whole report as plain text. */
export function reportText(r: ReturnsReport): string {
  const issues = r.issues.map((x, i) => `${i + 1}. ${x.title} (${returns(x.count)})`);
  return [
    `Why quotes were returned, ${quarterLabel(r.quarter)}`,
    `${returns(r.returned ?? 0)}, ${r.submitted ?? 0} submitted`,
    r.summary,
    issues.length ? ["Common issues", ...issues].join("\n") : "",
    adviceText(r),
  ]
    .filter(Boolean)
    .join("\n\n");
}
