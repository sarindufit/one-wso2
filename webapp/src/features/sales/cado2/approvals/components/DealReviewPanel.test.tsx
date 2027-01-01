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
import { act, render, screen, waitFor, within } from "@testing-library/react";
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
  reason: "It names no commercial reason.", target: "justification",
  quote: "A great relationship", names: [], usual: null, evidence: ["Justification: A great relationship"], helpful: null, ...over,
});
const shipTo = finding({
  key: "SHIP_TO", check: "SHIP_TO", source: "CODE", status: "CONFIRMED", title: "The ship-to is the partner, not the customer", quote: "",
  reason: "This is a partner deal, and the ship-to is Cloudbridge (UK) Ltd. It should be the customer.", names: ["Cloudbridge (UK) Ltd"],
  target: "", evidence: [],
});
const make = (over: Partial<DealReview>): DealReview => ({
  status: "DONE", canRun: true, findings: [shipTo, finding({})], progress: [], lastRunFailed: false,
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

  it("shows each finding, and says it is AI and beta", async () => {
    const user = userEvent.setup();
    show();
    expect(screen.getByRole("heading", { name: "2 findings" })).toBeInTheDocument();
    expect(screen.getByText("Beta")).toBeInTheDocument();
    expect(screen.getByText(/AI review agent/)).toBeInTheDocument();

    const rule = within(screen.getByRole("listitem", { name: shipTo.title }));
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
    expect(screen.getByRole("heading", { name: "2 findings" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Run again" })).toBeNull();
    unmount();

    review.data = make({ unavailable: "OFF", canRun: false, status: "NONE", findings: [], checks: [], finishedAt: null });
    show();
    expect(screen.getAllByText(/hasn't been reviewed/)).toHaveLength(1);
    expect(screen.getByText("Deal Desk Lens is turned off. This version hasn't been reviewed.")).toBeInTheDocument();
  });

  it("says in the approval card when it is off or not set up", () => {
    const none = { canRun: false, status: "NONE", findings: [] } as const;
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

  it("drafts a return note to copy, and has none when there is nothing to ask for", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const returnNote = "Thanks for the quote. One thing is needed before this can go ahead.\n\n- Add a support plan for year 2.";
    review.data = make({ returnNote });
    const { unmount } = show();
    const draft = within(screen.getByRole("region", { name: "Draft return note" }));
    expect(draft.getByText(/Add a support plan for year 2\./)).toBeInTheDocument();
    await user.click(draft.getByRole("button", { name: "Copy note" }));
    expect(writeText).toHaveBeenCalledWith(returnNote);
    expect(draft.getByRole("button", { name: "Copied" })).toBeInTheDocument();
    unmount();
    review.data = make({ findings: [], returnNote: "" });
    show();
    expect(screen.queryByRole("region", { name: "Draft return note" })).toBeNull();
  });

  const back = {
    roleLabel: "Deal Desk", versionNumber: 1, note: "Write the real terms. Correct the contact.",
    points: [
      { asked: "Write the real terms", outcome: "NOT_ADDRESSED", detail: "They are still a placeholder." },
      { asked: "Correct the contact", outcome: "ADDRESSED", detail: "The billing contact was changed." },
      { asked: "Attach the offer", outcome: "UNSURE", detail: "Attached documents weren't compared." },
    ],
    changes: ["Term: 12 months → 24 months"],
  } as const;

  it("compares the last return note with a resubmission", () => {
    review.data = make({ findings: [], return: back });
    const { unmount } = show();
    const note = within(screen.getByRole("region", { name: "Return note" }));
    expect(note.getByRole("heading", { name: "Deal Desk's return note, compared with version 2" })).toBeInTheDocument();
    const group = (name: string) => note.getByRole("list", { name });
    expect(group("Not addressed")).toHaveTextContent("Write the real termsThey are still a placeholder.");
    expect(group("Addressed")).toHaveTextContent("The billing contact was changed.");
    expect(group("Not sure, please check")).toHaveTextContent("Attach the offer");
    expect(group("Other changes, not in the note")).toHaveTextContent("Term: 12 months → 24 months");
    expect(note.queryByText(back.note)).toBeNull();
    unmount();
    render(<DealReviewLine quoteId={5} versionNumber={2} onOpen={vi.fn()} />);
    expect(screen.getByText("2 of 3 requests still open")).toBeInTheDocument();
  });

  it("shows the note and the changes without a verdict when the AI didn't compare them", () => {
    review.data = make({ status: "PARTIAL", return: { ...back, points: [] } });
    const { unmount } = show();
    expect(screen.getByText(back.note)).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "What changed" })).toHaveTextContent("Term: 12 months → 24 months");
    expect(screen.queryByText("Not addressed")).toBeNull();
    unmount();
    review.data = make({ status: "PARTIAL", return: { ...back, points: [], changes: [] } });
    show();
    expect(screen.getByText("Nothing in the quote changed.")).toBeInTheDocument();
  });

  it("has no comparison on a first version", () => {
    review.data = make({ return: null });
    show();
    expect(screen.queryByRole("region", { name: "Return note" })).toBeNull();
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
      expect(screen.queryByRole("heading", { name: "2 findings" })).toBeNull();
      act(() => vi.advanceTimersByTime(0));
      expect(screen.getByRole("status")).toHaveTextContent("Reading the quote");
      review.data = make({ progress });
      rerender(panel());
      expect(screen.queryByRole("heading", { name: "2 findings" })).toBeNull(); // it plays to its end
      act(() => vi.advanceTimersByTime(450));
      act(() => vi.advanceTimersByTime(700));
      expect(screen.getByRole("heading", { name: "2 findings" })).toBeInTheDocument();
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
    review.data = make({ status, findings: [] });
    show();
    if (text) expect(screen.getByText(text)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: button }));
    expect(run.mutate).toHaveBeenCalledTimes(1);
  });

  it.each(["PARTIAL", "FAILED"] as const)("doesn't say nothing was found when the AI part is missing (%s)", (status) => {
    review.data = make({ status, findings: [] });
    const { unmount } = show();
    expect(screen.getByText("The rule checks found nothing")).toBeInTheDocument();
    unmount();
    render(<DealReviewLine quoteId={5} versionNumber={2} onOpen={vi.fn()} />);
    expect(screen.getByText(status === "PARTIAL" ? "Only the rule checks ran" : "The review didn't finish")).toBeInTheDocument();
    expect(screen.queryByText("Nothing to point out")).toBeNull();
  });

  it.each(["DONE", "NONE"] as const)("says what it checks, when the review is %s", async (status) => {
    const user = userEvent.setup();
    review.data = make({
      status, findings: [], unavailable: status === "NONE" ? "OFF" : undefined,
      guide: [
        { label: "Support plan", about: "Each year with a subscription has one support plan.", source: "CODE" },
        { label: "Special terms", about: "They agree with the rest of the quote.", source: "AI" },
      ],
    });
    show();
    expect(screen.queryByText("Support plan")).toBeNull();
    await user.click(screen.getByRole("button", { name: "What does it check?" }));
    const rules = within(screen.getByRole("region", { name: "Checked by fixed rules" }));
    expect(rules.getByText("Each year with a subscription has one support plan.")).toBeInTheDocument();
    expect(rules.queryByText("Special terms")).toBeNull();
    expect(within(screen.getByRole("region", { name: "Checked by AI" })).getByText("Special terms")).toBeInTheDocument();
    expect(screen.getByText(/checks only what is listed here/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByText("Support plan")).toBeNull());
  });

  it("still shows what the rules found without the AI", () => {
    review.data = make({ status: "PARTIAL", findings: [shipTo] });
    const { unmount } = show();
    expect(screen.getByRole("listitem", { name: shipTo.title })).toBeInTheDocument();
    unmount();
    render(<DealReviewLine quoteId={5} versionNumber={2} onOpen={vi.fn()} />);
    expect(screen.getByText("Only the rule checks ran: 1 finding")).toBeInTheDocument();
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
    [make({}), "2 findings", "Open"],
    [make({ findings: [] }), "Nothing to point out", "Open"],
    [make({ status: "RUNNING" }), "Reviewing now…", "Watch"],
    [make({ status: "NONE", findings: [] }), "Not reviewed yet", "Open"],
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
