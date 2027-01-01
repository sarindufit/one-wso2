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
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { DealReview, DealReviewFinding } from "@features/sales/cado2/approvals/api/useDealReview";
import DealReviewLine from "./DealReviewLine";
import DealReviewPanel from "./DealReviewPanel";

const review = { data: undefined as DealReview | undefined, error: null as Error | null, isPending: false, refetch: vi.fn() };
const run = { mutate: vi.fn(), isPending: false, error: null as Error | null };
const feedback = { mutate: vi.fn(), isPending: false, error: null as Error | null };
vi.mock("@features/sales/cado2/approvals/api/useDealReview", async (actual) => ({
  ...(await actual<typeof import("@features/sales/cado2/approvals/api/useDealReview")>()),
  useDealReview: () => review,
  useRunDealReview: () => run,
  useDealReviewFeedback: () => feedback,
}));

const finding = (over: Partial<DealReviewFinding>): DealReviewFinding => ({
  key: "DISCOUNT_JUSTIFICATION.1", check: "DISCOUNT_JUSTIFICATION", source: "AI", status: "NEEDS_VERIFICATION", title: "The justification doesn't explain 32%",
  reason: "It names no commercial reason.", followUp: "What is the 32% based on?", target: "justification", pointsLost: 4,
  quote: "A great relationship", names: [], usual: null, evidence: ["Justification: A great relationship"], helpful: null, ...over,
});
const shipTo = finding({
  key: "SHIP_TO", check: "SHIP_TO", source: "CODE", status: "CONFIRMED", title: "The ship-to is the partner, not the customer", quote: "",
  reason: "This is a partner deal, and the ship-to is Cloudbridge (UK) Ltd. It should be the customer.", names: ["Cloudbridge (UK) Ltd"],
  followUp: "Which company will use the product?", target: "", pointsLost: 8, evidence: [],
});
const make = (over: Partial<DealReview>): DealReview => ({
  status: "DONE", score: 88, checksRan: 9, checksTotal: 10, canRun: true, findings: [shipTo, finding({})], progress: [], lastRunFailed: false,
  finishedAt: "2026-12-28T07:19:01Z",
  checks: [{ check: "DISCOUNT_OUTLIER", label: "Discount compared with past deals", state: "NOT_CHECKED", note: "Not enough similar deals: 2 found" }],
  ...over,
});
const onShow = vi.fn();
const panel = () => <DealReviewPanel quoteId={5} versionNumber={2} onShow={onShow} />;
const show = () => render(panel());

describe("Deal Desk Lens tab", () => {
  beforeEach(() => {
    Object.assign(review, { data: make({}), error: null, isPending: false });
    Object.assign(run, { isPending: false, error: null });
    Object.assign(feedback, { isPending: false, error: null });
    [onShow, run.mutate, feedback.mutate, review.refetch].forEach((f) => f.mockReset());
  });

  it("shows the score, a headline and each finding with its points, and says it is AI and beta", async () => {
    const user = userEvent.setup();
    show();
    expect(screen.getByLabelText("Score 88 out of 100")).toBeInTheDocument();
    expect(screen.getByText("2 points to look at, mostly about the ship-to")).toBeInTheDocument();
    expect(screen.getByText("Beta")).toBeInTheDocument();
    expect(screen.getByText(/AI review agent/)).toBeInTheDocument();

    const rule = within(screen.getByRole("listitem", { name: shipTo.title }));
    expect(rule.getByLabelText("8 points lost")).toBeInTheDocument();
    expect(rule.getByText("Cloudbridge (UK) Ltd").tagName).toBe("STRONG");
    expect(rule.getByText("Worked out by a rule")).toBeInTheDocument();
    expect(rule.queryByRole("button", { name: shipTo.title })).toBeNull(); // no place to show

    const ai = within(screen.getByRole("listitem", { name: "The justification doesn't explain 32%" }));
    expect(ai.getByText(/“A great relationship” It names no commercial reason\./)).toBeInTheDocument();
    expect(ai.getByText(/The AI's view/)).toBeInTheDocument();
    await user.click(ai.getByRole("button", { name: "The justification doesn't explain 32%" }));
    expect(onShow).toHaveBeenCalledWith("justification");
    await user.click(ai.getByRole("button", { name: "Based on" }));
    expect(ai.getByText("Justification: A great relationship")).toBeInTheDocument();
  });

  // D213: the tab stays while Deal Desk Lens is off.
  it("says it is turned off, and keeps a review made before", () => {
    review.data = make({ unavailable: "OFF", canRun: false });
    const { unmount } = show();
    expect(screen.getByText("Deal Desk Lens is turned off. This is the review made before.")).toBeInTheDocument();
    expect(screen.getByLabelText("Score 88 out of 100")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Run again" })).toBeNull();
    unmount();

    review.data = make({ unavailable: "OFF", canRun: false, status: "NONE", score: null, findings: [], checks: [], finishedAt: null });
    show();
    expect(screen.getAllByText(/hasn't been reviewed/)).toHaveLength(1);
    expect(screen.getByText("Deal Desk Lens is turned off. This version hasn't been reviewed.")).toBeInTheDocument();
  });

  it("says in the approval card when it is off or not set up", () => {
    const none = { canRun: false, status: "NONE", score: null, findings: [] } as const;
    review.data = make({ ...none, unavailable: "OFF" });
    const { unmount } = render(<DealReviewLine quoteId={5} versionNumber={2} onOpen={vi.fn()} />);
    expect(screen.getByText("Turned off")).toBeInTheDocument();
    unmount();
    review.data = make({ ...none, unavailable: "NOT_SET_UP" });
    render(<DealReviewLine quoteId={5} versionNumber={2} onOpen={vi.fn()} />);
    expect(screen.getByText("Not set up yet")).toBeInTheDocument();
  });

  it("says only what couldn't be checked, never a list of what was", () => {
    show();
    expect(screen.getByText("Discount compared with past deals: Not enough similar deals: 2 found")).toBeInTheDocument();
    expect(screen.queryByText(/checks ran/)).toBeNull();
  });

  it("copies all the questions at once", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    show();
    const questions = within(screen.getByRole("region", { name: "Questions for the account manager" }));
    expect(questions.getAllByRole("listitem")).toHaveLength(2);
    await user.click(questions.getByRole("button", { name: "Copy all questions" }));
    expect(writeText).toHaveBeenCalledWith("1. Which company will use the product?\n2. What is the 32% based on?");
    expect(questions.getByRole("button", { name: "Copied" })).toBeInTheDocument();
  });

  it("sends a thumbs up, and asks why after a thumbs down", async () => {
    const user = userEvent.setup();
    review.data = make({ findings: [finding({})] });
    feedback.mutate.mockImplementation((_: unknown, o: { onSuccess: () => void }) => o.onSuccess());
    show();
    await user.click(screen.getByRole("button", { name: "Helpful" }));
    expect(feedback.mutate.mock.calls[0][0]).toEqual({ findingKey: "DISCOUNT_JUSTIFICATION.1", helpful: true, comment: "" });
    expect(screen.queryByLabelText("What was wrong?")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Not helpful" }));
    await user.type(screen.getByLabelText("What was wrong?"), "It does explain it");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(feedback.mutate.mock.calls[2][0]).toEqual({ findingKey: "DISCOUNT_JUSTIFICATION.1", helpful: false, comment: "It does explain it" });
  });

  it("shows the agent at work, then the review", () => {
    vi.useFakeTimers();
    try {
      const progress = [{ step: "QUOTE", text: "Reading the quote", detail: "1 product" }] as const;
      review.data = make({ status: "RUNNING", canRun: false, progress });
      const { rerender } = show();
      expect(screen.getByRole("button", { name: "Running" })).toBeDisabled();
      expect(screen.queryByLabelText(/^Score/)).toBeNull();
      act(() => vi.advanceTimersByTime(0));
      expect(screen.getByRole("status")).toHaveTextContent("Reading the quote");
      review.data = make({ progress });
      rerender(panel());
      expect(screen.queryByLabelText(/^Score/)).toBeNull(); // it plays to its end
      act(() => vi.advanceTimersByTime(450));
      act(() => vi.advanceTimersByTime(700));
      expect(screen.getByLabelText("Score 88 out of 100")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([
    ["DONE", "Run again", null],
    ["PARTIAL", "Run again", /only the rule checks ran/],
    ["FAILED", "Run again", /stopped before it finished/],
    ["NONE", "Run review", /hasn't been reviewed/],
  ] as const)("offers a run when the review is %s", async (status, button, text) => {
    const user = userEvent.setup();
    review.data = make({ status, findings: [], score: status === "DONE" || status === "PARTIAL" ? 96 : null });
    show();
    if (text) expect(screen.getByText(text)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: button }));
    expect(run.mutate).toHaveBeenCalledTimes(1);
  });

  it("offers no run once the backend refuses one, and says when the last run failed", () => {
    review.data = make({ canRun: false, lastRunFailed: true });
    show();
    expect(screen.queryByRole("button", { name: /Run/ })).toBeNull();
    expect(screen.getByText(/The last run didn't finish/)).toBeInTheDocument();
  });

  it("says when it couldn't be loaded", async () => {
    const user = userEvent.setup();
    Object.assign(review, { data: undefined, error: new Error("down") });
    show();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(review.refetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    [make({}), "2 points, 2 questions", "88 / 100"],
    [make({ findings: [], score: 100 }), "Nothing to point out", "100 / 100"],
    [make({ status: "RUNNING" }), "Reviewing now…", "Watch"],
    [make({ status: "NONE", score: null, findings: [] }), "Not reviewed yet", "Open"],
  ])("says how it stands in one line of the approval card", async (data, text, end) => {
    const onOpen = vi.fn();
    review.data = data;
    render(<DealReviewLine quoteId={5} versionNumber={2} onOpen={onOpen} />);
    const line = screen.getByRole("button", { name: /Deal Desk Lens/ });
    expect(line).toHaveTextContent(text);
    expect(line).toHaveTextContent(end);
    await userEvent.setup().click(line);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
