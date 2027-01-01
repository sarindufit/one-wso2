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

import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import type { ReturnsReport, ReturnsReports } from "../api/useReturnsReports";
import DeskPage from "./DeskPage";

const q3: ReturnsReport = {
  quarter: "2026-Q3", from: "2026-08-03", to: "2026-09-30", status: "READY", returned: 14, submitted: 40, previous: null, progress: [],
  startedAt: "2026-10-01T00:01:00Z", finishedAt: "2026-10-01T00:02:00Z", runBy: null, summary: "Discounts nobody explained.",
  issues: [
    {
      title: "Discount without a reason", count: 9,
      returns: [1, 2, 3, 4, 5].map((n) => ({ quoteId: n, versionNumber: 2, quoteNumber: `Q-26-0100${n}`, accountName: `Customer ${n}`, role: "DEAL_DESK", reason: `Why this one? ${n}` })),
    },
    { title: "Old company name", count: 3, returns: [{ quoteId: 9, versionNumber: 1, quoteNumber: "Q-26-01009", accountName: "Customer 9", role: "CFO", reason: "Renamed." }] },
  ],
  other: 2, notRead: 1, tell: [{ issue: 1, text: "Name the competing offer." }], train: [{ issue: 2, text: "Finding a registered name." }],
};
const q4: ReturnsReport = { ...q3, quarter: "2026-Q4", from: "2026-10-01", to: "2026-12-31", status: "FAILED", returned: null, submitted: null, summary: "", issues: [], tell: [], train: [] };

const reports = vi.hoisted(() => ({ data: undefined as unknown, error: null as Error | null, isError: false, refetch: vi.fn() }));
const run = vi.hoisted(() => ({ mutate: vi.fn(), isPending: false, error: null as Error | null }));
const asked = vi.hoisted(() => ({ quarter: "", times: 0 }));
vi.mock("../api/useReturnsReports", () => ({
  useReturnsReports: (quarter: string) => {
    asked.quarter = quarter;
    asked.times++;
    const data = reports.data as ReturnsReports | undefined;
    const all = [q4Now, q3];
    return { ...reports, data: data && { ...data, shown: data.shown && (all.find((r) => r.quarter === quarter) ?? data.shown) } };
  },
  useRunReturnsReport: () => run,
}));
let q4Now: ReturnsReport = q4;
vi.mock("./DeskBoardPage", () => ({ default: ({ tabs }: { tabs?: unknown }) => <div>The board{tabs as never}</div> }));

const show = (path = "/sales/quickquote/desk/lens") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/sales/quickquote/desk" element={<DeskPage tab="board" />} />
        <Route path="/sales/quickquote/desk/lens" element={<DeskPage tab="lens" />} />
      </Routes>
    </MemoryRouter>,
  );
const list = () => within(screen.getByRole("navigation", { name: "Reports" }));

describe("Deal Desk Lens's reports", () => {
  beforeEach(() => {
    q4Now = q4;
    Object.assign(reports, { data: { reports: [q4, q3], shown: q3 }, error: null, isError: false });
    Object.assign(run, { isPending: false, error: null });
    run.mutate.mockReset();
  });

  it("is a tab beside the board", async () => {
    const user = userEvent.setup();
    asked.times = 0;
    show("/sales/quickquote/desk");
    expect(screen.getByText("The board")).toBeInTheDocument();
    expect(asked.times).toBe(0); // the board loads no report
    await user.click(screen.getByRole("tab", { name: "Deal Desk Lens" }));
    expect(screen.getByRole("heading", { name: "Why quotes were returned" })).toBeInTheDocument();
  });

  // D213
  it("keeps the earlier reports while Deal Desk Lens is off, with nothing to run", () => {
    reports.data = { unavailable: "OFF", reports: [q4, q3], shown: q3 };
    show();
    expect(screen.getByText("Deal Desk Lens is turned off. No new reports are made. Earlier ones are below.")).toBeInTheDocument();
    expect(screen.getByText("Discounts nobody explained.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Run the/ })).toBeNull();
  });

  it("says so when it isn't set up and there is no report", () => {
    reports.data = { unavailable: "NOT_SET_UP", reports: [], shown: null };
    show();
    expect(screen.getByText("Deal Desk Lens isn't set up yet. Ask an Admin. No reports are made.")).toBeInTheDocument();
    expect(screen.queryByText(/There is no report yet/)).toBeNull();
  });

  it("keeps the board when Deal Desk Lens can't be asked", () => {
    Object.assign(reports, { data: undefined, error: new Error("down"), isError: true });
    show("/sales/quickquote/desk");
    expect(screen.getByText("The board")).toBeInTheDocument();
  });

  it("opens on the latest ready report: summary, issues with their quotes, advice", async () => {
    const user = userEvent.setup();
    show();
    expect(list().getByRole("link", { name: /Q3 2026/ })).toHaveAttribute("aria-current", "page");
    expect(list().getByRole("link", { name: /Q3 2026/ })).toHaveTextContent("Ready3 Aug – 30 Sept 2026 · 14 returned");
    expect(list().getByRole("link", { name: /Q4 2026/ })).toHaveTextContent("FailedOct – Dec 2026");
    expect(within(screen.getByRole("region", { name: "Summary" })).getByText("Discounts nobody explained.")).toBeInTheDocument();

    const issues = within(screen.getByRole("region", { name: "Common issues" }));
    expect(issues.getByRole("link", { name: "Q-26-01001 v2" })).toHaveAttribute("href", "/sales/quickquote/quotes/1/quote?version=2");
    expect(issues.queryByText(/Customer 4/)).toBeNull();
    await user.click(issues.getByRole("button", { name: "Show 2 more" }));
    expect(issues.getByText(/Customer 5/)).toBeInTheDocument();
    expect(issues.getByText("and 4 more")).toBeInTheDocument();
    await user.click(issues.getByRole("button", { name: "Old company name, 3 returns" }));
    expect(issues.getByText(/returned by CFO/)).toBeInTheDocument();
    expect(issues.getByText(/2 returns fit none of these/)).toBeInTheDocument();
    expect(issues.getByText(/1 return wasn't sent to the AI/)).toBeInTheDocument();

    expect(within(screen.getByRole("region", { name: "Advice for account managers" })).getByLabelText("Issue 2")).toBeInTheDocument();
    expect(screen.getByText(/^Created automatically on/)).toBeInTheDocument();
  });

  it("copies the advice alone, or the whole report", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    show();
    const advice = "Tell account managers\n- Name the competing offer.\n\nAdd to their training\n- Finding a registered name.";
    await user.click(screen.getByRole("button", { name: "Copy advice" }));
    expect(writeText).toHaveBeenLastCalledWith(advice);
    await user.click(screen.getByRole("button", { name: "Copy report" }));
    expect(writeText).toHaveBeenLastCalledWith(
      `Why quotes were returned, Q3 2026\n\n14 returns, 40 submitted\n\nDiscounts nobody explained.\n\nCommon issues\n1. Discount without a reason (9 returns)\n2. Old company name (3 returns)\n\n${advice}`,
    );
  });

  it("runs only a failed report by hand, and shows it", async () => {
    const user = userEvent.setup();
    show();
    expect(screen.getAllByRole("button", { name: /^Run the/ })).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Run the Q4 2026 report now" }));
    expect(run.mutate).toHaveBeenCalledWith("2026-Q4");
    expect(asked.quarter).toBe("2026-Q4");
    expect(screen.getByRole("status")).toHaveTextContent("The Q4 2026 report couldn't be created");
  });

  it("shows a running one at work, with nothing to run", () => {
    q4Now = { ...q4, status: "RUNNING", progress: [{ step: "RETURNED", text: "Finding the returned quotes", detail: "33 returns" }] };
    reports.data = { reports: [q4Now, q3], shown: q3 };
    show("/sales/quickquote/desk/lens?quarter=2026-Q4");
    expect(screen.getByText("Reading what approvers wrote")).toBeInTheDocument();
    expect(screen.getByText(/You can leave this page/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Run the/ })).toBeNull();
  });
});
