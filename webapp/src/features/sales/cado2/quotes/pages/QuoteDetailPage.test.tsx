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

import Cado2ToastProvider from "@features/sales/cado2/components/toast/Cado2ToastProvider";
import { useSyncExternalStore } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import type { DraftResponse, QuoteView } from "@features/sales/cado2/quotes/api/quoteTypes";
import type { ApprovalStep, ApprovalWorkflow, Review } from "@features/sales/cado2/approvals/api/approvalTypes";
import { ready, submitted } from "@features/sales/cado2/quotes/testing/fixtures";
import QuoteDetailPage from "./QuoteDetailPage";

/** Opens the header's "⋯ More actions" menu, where every action but the main one is (2026-10-12). */
async function openMenu(user: ReturnType<typeof userEvent.setup>): Promise<void> {
  await user.click(screen.getByRole("button", { name: "More actions" }));
}
const menuItems = () => screen.getAllByRole("menuitem").map((m) => m.textContent);

const query = (data: unknown) => ({ data, error: null as unknown, errorUpdatedAt: 0, isPending: false, isFetching: false, refetch: vi.fn() });
// D164: the opportunity's state in Salesforce, open unless a test closes it.
const opportunityState = query({ found: true, open: true, state: "" });
const quote = query(undefined as unknown);
const versions = new Map<number, DraftResponse>();
const history = query([] as unknown);
/** Versions whose load fails, for the error cases. */
const failingVersions = new Set<number>();
const mutation = () => ({ mutate: vi.fn(), reset: vi.fn(), isPending: false, error: null as Error | null });
const recall = mutation();
const revise = mutation();
const clone = mutation();
const close = mutation();
const del = mutation();

const decide = mutation();
const workflow = { data: null as ApprovalWorkflow | null, isPending: false, error: null, refetch: vi.fn() };
// D129: the caller's lenses; none unless a test sets them.
const review = { data: { lenses: [] } as Review | undefined };
// The drawing needs a real browser (layout, ResizeObserver); its text companion stands in.
vi.mock("@features/sales/cado2/approvals/components/LazyApprovalDiagram", async () => ({
  default: (await import("@features/sales/cado2/approvals/components/ApprovalReasons")).default,
}));
vi.mock("@features/sales/cado2/approvals/api/useApprovalApi", () => ({
  useApprovalWorkflow: () => workflow,
  useStoredApprovalPreview: () => ({ data: undefined, isPending: false, isFetching: false, error: null }),
  useDecideStep: () => decide,
  useReview: () => review,
  useApproveOnBehalf: () => ({ mutate: vi.fn(), reset: vi.fn(), isPending: false, error: null }),
}));

const me = { data: { sub: "s", email: "approver@wso2.com", roles: [] as string[], approverRoles: ["DEAL_DESK"] as string[] } };
// Deal Desk Lens: only asked for when `review` says it is on.
const dealReview = {
  data: {
    status: "DONE", checks: [], canRun: true, finishedAt: null,
    findings: [{ key: "J.1", check: "DISCOUNT_JUSTIFICATION", source: "AI", status: "NEEDS_VERIFICATION", title: "No commercial reason", reason: "None is given.",
      target: "justification", evidence: [], helpful: null }],
  },
  error: null, isPending: false, refetch: vi.fn(),
};
vi.mock("@features/sales/cado2/approvals/api/useDealReview", async (actual) => ({
  ...(await actual<typeof import("@features/sales/cado2/approvals/api/useDealReview")>()),
  useDealReview: () => dealReview,
  useRunDealReview: () => ({ mutate: vi.fn(), isPending: false, error: null }),
  useDealReviewFeedback: () => ({ mutate: vi.fn(), isPending: false, error: null }),
}));

vi.mock("@features/sales/cado2/api/useCado2Me", async (actual) => ({
  ...(await actual<typeof import("@features/sales/cado2/api/useCado2Me")>()),
  useCado2Me: () => me,
}));

const documents = query(undefined as unknown);
// A change to `documents` mid-test (e.g. a retry that worked) re-renders whoever reads it.
const documentsStore = { tick: 0, listeners: new Set<() => void>() };
function documentsChanged(next: Partial<typeof documents>) {
  Object.assign(documents, next);
  documentsStore.tick++;
  documentsStore.listeners.forEach((l) => l());
}
function useDocumentsMock(enabled: boolean) {
  useSyncExternalStore(
    (l) => {
      documentsStore.listeners.add(l);
      return () => documentsStore.listeners.delete(l);
    },
    () => documentsStore.tick,
  );
  return enabled ? documents : query(undefined);
}
const issue = { ...mutation(), mutateAsync: vi.fn() };
const attach = { ...mutation(), mutateAsync: vi.fn() };
const files = { preview: vi.fn(), download: vi.fn() };
const setPrimary = { mutate: vi.fn(), reset: vi.fn(), isPending: false, error: null };
const opportunityQuotes = { data: [] as unknown[], error: null, isPending: false, isFetching: false, refetch: vi.fn() };
// No supporting documents in the library (DGD-10) unless a test says so; tested on their own.
const supporting = { has: false, data: undefined as unknown, library: [] as unknown[] };
vi.mock("@features/sales/cado2/quotes/api/useSupportingDocuments", async (actual) => ({
  ...(await actual<typeof import("@features/sales/cado2/quotes/api/useSupportingDocuments")>()),
  useSupportingDocumentLibrary: () => ({ data: supporting.library, isPending: false, error: null }),
  useQuoteSupportingDocuments: () => ({ data: supporting.data, isPending: false, error: null }),
  useSetQuoteSupportingDocuments: () => ({ mutate: vi.fn(), reset: vi.fn(), isPending: false, error: null }),
  useHasSupportingDocuments: () => supporting.has,
}));
vi.mock("@features/sales/cado2/quotes/api/useQuoteApi", () => ({
  useQuote: () => quote,
  useQuoteVersion: (_id: number, n: number) =>
    failingVersions.has(n) ? { ...query(undefined), error: new Error("down") } : query(versions.get(n)),
  useAuditEvents: () => history,
  useRecallVersion: () => recall,
  useReviseQuote: () => revise,
  useCloneQuote: () => clone,
  useCloseQuote: () => close,
  useSetPrimary: () => setPrimary,
  useOpportunityQuotes: () => opportunityQuotes,
  useOpportunityState: () => opportunityState,
  useDeleteDraft: () => del,
  useDocuments: (_q: number, _v: number, enabled: boolean) => useDocumentsMock(enabled),
  useIssueOrderForm: () => issue,
  useAttachOrderForm: () => attach,
  useDocumentFiles: () => files,
  useWriteSpecialTerms: () => writeSpecial,
  useWriteLegalTerms: () => writeLegal,
}));
const writeSpecial = mutation();
const writeLegal = mutation();

/** The submitted quote. */
const allMapped: DraftResponse = submitted;

// D139: the AM's special terms, with no override yet.
const withSpecialTerms: DraftResponse = {
  ...allMapped,
  version: {
    ...allMapped.version,
    specialTerms: { enabled: true, text: "<p>40% on signature, 60% on go-live.</p>" },
    legal: {
      onPrem: true, saas: false, onPremNonStandard: false, saasNonStandard: false, contractName: "", partnerName: "", contractDate: null,
      sections: { blocks: [{ kind: "ONPREM", nonStandard: false, text: "Standard terms." }], notices: [], contractName: "" },
      specialTerms: "<p>40% on signature, 60% on go-live.</p>", specialTermsBy: "AM", specialTermsByLegal: false,
      amSpecialTerms: "<p>40% on signature, 60% on go-live.</p>", deskSpecialTerms: null, deskSpecialTermsByEmail: null,
      legalSpecialTermsByEmail: null, frozen: true,
    },
  },
};

const recalledV1: DraftResponse = {
  ...submitted,
  quote: { ...submitted.quote, status: "RECALLED", actions: ["REVISE", "CLOSE"] },
  version: { ...submitted.version, status: "RECALLED" },
};

function show(q: QuoteView, ...vs: DraftResponse[]) {
  showFrom(undefined, q, ...vs);
}

/** Opens the quote page as if from another page, e.g. My Approvals. */
function showFrom(from: string | undefined, q: QuoteView, ...vs: DraftResponse[]) {
  showAt(`/sales/quickquote/quotes/5/quote${from === "approvals" ? "?from=approvals" : ""}`, q, ...vs);
}

function showAt(url: string, q: QuoteView, ...vs: DraftResponse[]) {
  Object.assign(quote, { data: q });
  versions.clear();
  for (const v of vs) versions.set(v.version.versionNumber, v);
  render(
    <Cado2ToastProvider>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="sales/quickquote/quotes/:quoteId/:tab" element={<QuoteDetailPage />} />
          <Route path="sales/quickquote/quotes/:quoteId/versions/:version/edit" element={<p>wizard</p>} />
          <Route path="sales/quickquote/quotes" element={<p>My Quotes page</p>} />
        </Routes>
      </MemoryRouter>
    </Cado2ToastProvider>,
  );
}

beforeEach(() => {
  opportunityState.data = { found: true, open: true, state: "" };
  Object.assign(setPrimary, mutation());
  opportunityQuotes.data = [];
  Object.assign(decide, mutation());
  workflow.data = null;
  me.data.approverRoles = ["DEAL_DESK"];
  review.data = { lenses: [] };
  supporting.has = false;
  supporting.data = undefined;
  supporting.library = [];
  me.data.roles = [];
  Object.assign(clone, mutation());
  Object.assign(recall, mutation());
  Object.assign(revise, mutation());
  Object.assign(close, mutation());
  Object.assign(del, mutation());
  Object.assign(history, query([]));
  failingVersions.clear();
  Object.assign(opportunityQuotes, { error: null });
  Object.assign(documents, { error: null, errorUpdatedAt: 0, isFetching: false });
  Object.assign(attach, { ...mutation(), mutateAsync: vi.fn() });
});

// D68: primary is a setting of the quote, changed in any status.
describe("QuoteDetailPage — primary quote", () => {
  const oq = (quoteId: number, isPrimary: boolean, quoteNumber: string) => ({
    quoteId, quoteNumber, ownerEmail: "nimesha@wso2.com", isPrimary, status: "APPROVED", versionNumber: 1,
    currencyIsoCode: "USD", tcv: "1000.00", createdAt: "2026-10-02T08:00:00Z", updatedAt: "2026-10-02T08:00:00Z",
  });

  it("shows a pure approver none of the side panels: no timeline, order form or opportunity's quotes", () => {
    me.data.approverRoles = ["CFO"];
    opportunityQuotes.data = [oq(3, true, "Q-26-00031")];
    show(submitted.quote, submitted);
    expect(screen.queryByRole("region", { name: "This Opportunity's Quotes" })).toBeNull();
    // D187: the owner is in the header, for everyone, approvers too.
    expect(within(screen.getByRole("banner", { name: "About this quote" })).getByText(`Owner: ${submitted.quote.ownerEmail}`)).toBeInTheDocument();
    expect(screen.queryByText(/^Owner · /)).toBeNull(); // no longer in the timeline panel
  });

  it("makes a quote in approval primary, releasing the current one, after asking", async () => {
    const user = userEvent.setup();
    opportunityQuotes.data = [oq(3, true, "Q-26-00031"), oq(submitted.quote.id, false, "Q-26-00005")];
    show(submitted.quote, submitted);

    const panel = screen.getByRole("region", { name: "This Opportunity's Quotes" });
    expect(within(panel).getByRole("link", { name: "Q-26-00031" })).toHaveAttribute("href", "/sales/quickquote/quotes/3/quote");
    // The current quote: a shaded row, not a link, "This quote" under its number (2026-10-14).
    const rows = within(panel).getAllByRole("listitem");
    expect(rows[1]).toHaveAttribute("aria-current", "true");
    expect(within(rows[1]).queryByRole("link")).toBeNull();
    expect(rows[1]).toHaveTextContent(/Q-26-00005This quote · /);
    expect(rows[0]).not.toHaveAttribute("aria-current");

    await openMenu(user);
    await user.click(screen.getByRole("menuitem", { name: "Make primary" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Q-26-00031 (nimesha@wso2.com) is the primary quote for this opportunity. Making this quote primary releases it.");
    // D168: in approval, it is written to the opportunity now.
    expect(dialog).toHaveTextContent("Its products are written to the opportunity in Salesforce now, if syncing to Salesforce is on.");
    await user.click(within(dialog).getByRole("button", { name: "Make primary" }));
    expect(setPrimary.mutate).toHaveBeenCalledWith({ quoteId: submitted.quote.id, primary: true }, expect.anything());
  });

  // D189, D194 (temporary): a multi-year quote isn't written to Salesforce; the dialog says who updates it.
  it("says a multi-year quote made primary isn't written to Salesforce", async () => {
    const user = userEvent.setup();
    opportunityQuotes.data = [oq(submitted.quote.id, false, "Q-26-00005")];
    const twoYears = { ...submitted, version: { ...submitted.version, yearCount: 2 } };
    show({ ...submitted.quote, multiYearSyncOff: true }, twoYears);
    await openMenu(user);
    await user.click(screen.getByRole("menuitem", { name: "Make primary" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent(
      "QuickQuote doesn't write multi-year quotes to Salesforce for now; RevOps updates the opportunity.",
    );
    expect(dialog).not.toHaveTextContent("Its products are written to the opportunity");
  });

  it("marks the primary quote and lets it be released", async () => {
    const user = userEvent.setup();
    show({ ...submitted.quote, isPrimary: true }, submitted);

    expect(screen.getByText("Primary")).toBeInTheDocument();
    await openMenu(user);
    await user.click(screen.getByRole("menuitem", { name: "Remove primary" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Remove primary" }));
    expect(setPrimary.mutate).toHaveBeenCalledWith({ quoteId: submitted.quote.id, primary: false }, expect.anything());
  });
});

describe("QuoteDetailPage — lifecycle", () => {
  it("goes back to My Approvals when opened from there, else to Quotes", () => {
    showFrom("approvals", submitted.quote, submitted);
    expect(screen.getByRole("link", { name: /My Approvals/ })).toHaveAttribute("href", "/sales/quickquote/approvals");
    cleanup();
    show(submitted.quote, submitted);
    expect(screen.getByRole("link", { name: /Quotes/ })).toHaveAttribute("href", "/sales/quickquote/quotes");
  });

  it("goes back to the Quote Report, with its filters, when opened from there", () => {
    const back = "/sales/quickquote/insights/report?q=north&status=SUBMITTED";
    showAt(`/sales/quickquote/quotes/5/quote?${new URLSearchParams({ from: "insights", back })}`, submitted.quote, submitted);
    expect(screen.getByRole("link", { name: /Quote Report/ })).toHaveAttribute("href", back);
    cleanup();
    // Only an Insights address is accepted as the way back.
    showAt(`/sales/quickquote/quotes/5/quote?${new URLSearchParams({ from: "insights", back: "https://evil.example" })}`, submitted.quote, submitted);
    expect(screen.getByRole("link", { name: /Quotes/ })).toHaveAttribute("href", "/sales/quickquote/quotes");
  });

  it("offers Recall in the menu on a submitted quote, with no main button", async () => {
    show(submitted.quote, submitted);
    const user = userEvent.setup();

    // The account is the title; the quote number sits on the line above it.
    expect(screen.getByRole("heading", { level: 1, name: /^Acme Corp/ })).toBeInTheDocument();
    expect(screen.getByText("Q-26-00005 · Version 1")).toBeInTheDocument();
    expect(screen.queryByText("Acme APIM renewal · Acme Corp")).toBeNull(); // nothing under the title
    // In approval the AM waits: no main button, the rest under "⋯".
    expect(screen.queryByRole("button", { name: "Revise" })).toBeNull();
    expect(screen.queryByRole("link", { name: /Edit draft/ })).toBeNull();
    await openMenu(user);
    expect(menuItems()).toEqual(["Recall", "Make primary"]); // no Close or Delete draft here

    await user.click(screen.getByRole("menuitem", { name: "Recall" }));
    const dialog = screen.getByRole("dialog", { name: "Recall version 1?" });
    await user.type(within(dialog).getByLabelText(/Why are you recalling it/), "Customer wants 30 gateways");
    await user.click(within(dialog).getByRole("button", { name: "Recall" }));

    expect(recall.mutate).toHaveBeenCalledWith({ quoteId: 5, version: 1, reason: "Customer wants 30 gateways" }, expect.anything());
    act(() => recall.mutate.mock.calls[0][1].onSuccess());
    expect(await screen.findByRole("status")).toHaveTextContent("Version 1 recalled");
  });

  // D174: at the Admin's version limit, Clone takes Revise's place.
  it("offers Clone instead of Revise once the quote has all its versions", () => {
    me.data.roles = ["SALES"]; // an AM, who may clone
    const atLimit = { ...recalledV1.quote, actions: ["CLOSE"], atVersionLimit: true, maxVersions: 10 } as QuoteView;
    show(atLimit, { ...recalledV1, quote: atLimit });

    expect(screen.queryByRole("button", { name: "Revise" })).toBeNull();
    expect(screen.getByText(/reached its limit of 10 versions, so it can.t be revised/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Clone quote" })).toBeInTheDocument();
  });

  it("revises a recalled version and opens the new draft", async () => {
    revise.mutate.mockImplementation((_vars, opts) => opts.onSuccess({ ...ready, version: { ...ready.version, versionNumber: 2 } }));
    show(recalledV1.quote, recalledV1);
    const user = userEvent.setup();

    expect(screen.getByText("Recalled")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Revise" }));
    const dialog = within(screen.getByRole("dialog", { name: "Revise to version 2?" }));
    await user.click(dialog.getByRole("button", { name: "Revise" }));

    expect(revise.mutate).toHaveBeenCalledWith({ quoteId: 5 }, expect.anything());
    expect(await screen.findByText("wizard")).toBeInTheDocument();
  });

  // D108: any AM clones the version shown into a new quote on the same opportunity.
  it("clones the version into a new draft quote", async () => {
    me.data.roles = ["SALES"];
    clone.mutate.mockImplementation((_vars, opts) => opts.onSuccess({ ...ready, quote: { ...ready.quote, id: 9 } }));
    show(submitted.quote, submitted);
    const user = userEvent.setup();

    await openMenu(user);
    expect(menuItems()).toEqual(["Recall", "Make primary", "Clone quote"]);
    await user.click(screen.getByRole("menuitem", { name: "Clone quote" }));
    const dialog = within(screen.getByRole("dialog", { name: "Clone Q-26-00005 v1?" }));
    expect(dialog.getByText(/same account and opportunity/)).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Clone" }));

    expect(clone.mutate).toHaveBeenCalledWith({ quoteId: 5, version: 1 }, expect.anything());
    expect(await screen.findByText("wizard")).toBeInTheDocument();
  });

  it("offers no Clone without the AM role", async () => {
    show(submitted.quote, submitted);
    await openMenu(userEvent.setup());
    expect(menuItems()).not.toContain("Clone quote");
  });

  it("needs a reason to close, and warns that it is permanent", async () => {
    show(recalledV1.quote, recalledV1);
    const user = userEvent.setup();

    await openMenu(user);
    await user.click(screen.getByRole("menuitem", { name: "Close quote" }));
    const dialog = screen.getByRole("dialog", { name: "Close Q-26-00005?" });
    expect(within(dialog).getByText(/This is permanent/)).toBeInTheDocument();
    const confirm = within(dialog).getByRole("button", { name: "Close quote" });
    expect(confirm).toBeDisabled();

    await user.type(within(dialog).getByLabelText(/Why is the quote closing/), "Customer chose a competitor");
    await user.click(confirm);

    expect(close.mutate).toHaveBeenCalledWith({ quoteId: 5, reason: "Customer chose a competitor" }, expect.anything());
  });

  it("deletes a quote's only draft, and with it the quote", async () => {
    show(ready.quote, ready);
    const user = userEvent.setup();
    // Never submitted, so it has no number: it is named by customer and deal.
    expect(screen.getByRole("heading", { level: 1, name: /^Acme Corp/ })).toBeInTheDocument();
    expect(screen.getByText("Draft · Version 1")).toBeInTheDocument();
    await openMenu(user);
    await user.click(screen.getByRole("menuitem", { name: "Delete draft" }));
    const dialog = screen.getByRole("dialog", { name: "Delete this draft quote?" });
    expect(within(dialog).getByText(/only has a draft, so Acme Corp · Acme APIM renewal is removed completely\. This can't be undone/)).toBeInTheDocument();

    del.mutate.mockImplementation((_vars, opts) => opts.onSuccess({ quoteDeleted: true, latest: null }));
    await user.click(within(dialog).getByRole("button", { name: "Delete quote" }));
    expect(del.mutate).toHaveBeenCalledWith({ quoteId: 5, version: 1, expectedUpdatedAt: ready.version.updatedAt }, expect.anything());
    expect(await screen.findByText("My Quotes page")).toBeInTheDocument();
  });

  // 2026-11-11: a draft synced to Salesforce can't be deleted; the quote is closed instead.
  it("doesn't delete a draft that was synced to Salesforce", async () => {
    show({ ...ready.quote, sfSyncedAt: "2026-11-10T12:14:54Z", sfSyncedVersion: 1 }, ready);
    const user = userEvent.setup();
    await openMenu(user);
    const item = screen.getByRole("menuitem", { name: /Delete draft/ });
    expect(item).toHaveAttribute("aria-disabled", "true");
    expect(item).toHaveTextContent("Synced to Salesforce: close the quote instead");
    expect(screen.getByRole("menuitem", { name: /Close quote/ })).not.toHaveAttribute("aria-disabled");
  });

  it("deletes a later draft, and the version before it is the latest again", async () => {
    const v2: DraftResponse = { ...ready, version: { ...ready.version, versionNumber: 2 } };
    const q: QuoteView = {
      ...ready.quote,
      versions: [
        { versionNumber: 1, status: "RECALLED", tcv: "0.00", submittedAt: null, updatedAt: "2026-09-25T09:00:00Z" },
        { versionNumber: 2, status: "DRAFT", tcv: "0.00", submittedAt: null, updatedAt: v2.version.updatedAt },
      ],
    };
    show(q, recalledV1, v2);
    const user = userEvent.setup();
    await openMenu(user);
    await user.click(screen.getByRole("menuitem", { name: "Delete draft" }));
    const dialog = screen.getByRole("dialog", { name: "Delete draft v2?" });
    expect(within(dialog).getByText(/Version 1 \(Recalled\) becomes the latest again\. This can't be undone/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Delete draft" }));
    expect(del.mutate).toHaveBeenCalledWith({ quoteId: 5, version: 2, expectedUpdatedAt: v2.version.updatedAt }, expect.anything());
    act(() => del.mutate.mock.calls[0][1].onSuccess({ quoteDeleted: false }));
    expect(await screen.findByRole("status")).toHaveTextContent("Draft v2 deleted");
  });

  it("gives a draft one main button, Edit draft, and puts the destructive actions last in the menu", async () => {
    show(ready.quote, ready);
    const user = userEvent.setup();
    expect(screen.getByRole("link", { name: "Edit draft" })).toHaveAttribute("href", "/sales/quickquote/quotes/5/versions/1/edit");
    // The status is with the title, not among the actions.
    expect(within(screen.getByLabelText("About this quote")).queryByRole("button", { name: "Close quote" })).toBeNull();
    await openMenu(user);
    expect(menuItems()).toEqual(["Make primary", "Delete draft", "Close quote"]);
    expect(screen.getByRole("separator")).toBeInTheDocument(); // between everyday and destructive
  });

  it("gives an Admin (no actions) a read-only page with the whole quote", () => {
    show({ ...submitted.quote, actions: [], canEdit: false }, submitted);
    expect(screen.queryByRole("button", { name: "More actions" })).toBeNull(); // nothing to offer
    // The customer is in the page's header band, and not repeated in the deal.
    const header = screen.getByLabelText("About this quote");
    expect(within(header).getByRole("heading", { level: 1, name: /^Acme Corp/ })).toBeInTheDocument();
    expect(header).toHaveTextContent("Acme APIM renewal");
    expect(screen.queryByRole("region", { name: "Customer" })).toBeNull();
    expect(screen.getByRole("table", { name: "Products" })).toBeInTheDocument();
  });

  it("lets an approver decide their step, with a comment to send it back", async () => {
    const user = userEvent.setup();
    const step = (role: ApprovalStep["role"], roleLabel: string, over: Partial<ApprovalStep> = {}): ApprovalStep => ({
      stepId: role === "DEAL_DESK" ? 11 : 12, role, roleLabel, branches: role === "DEAL_DESK" ? [] : ["DISCOUNT"],
      dependsOn: role === "DEAL_DESK" ? [] : ["DEAL_DESK"], status: "WAITING", requestedAt: null, actedAt: null,
      actedByEmail: null, comment: null, canAct: false, cantActReason: null,
      triggers: [{ rule: "DISCOUNT", branch: "DISCOUNT", lineNumber: 1, reason: "Line 1: 10% discount is above the Account Manager's 5% limit" }],
      ...over,
    });
    workflow.data = {
      status: "IN_PROGRESS", createdAt: "2026-10-01T09:00:00Z", completedAt: null,
      steps: [
        // Waiting 26 h on a 24 h SLA.
        step("DEAL_DESK", "Deal Desk", { status: "PENDING", canAct: true, requestedAt: new Date(Date.now() - 26 * 3_600_000).toISOString(),
          dueAt: new Date(Date.now() - 2 * 3_600_000).toISOString(), slaState: "BREACHED" }),
        step("REGIONAL_DIRECTOR", "Regional Director"),
      ],
    };
    show({ ...submitted.quote, actions: [] }, submitted);

    // Approvals live on their tab only, not in the side panel (2026-10-13).
    expect(screen.queryByRole("region", { name: "Approval summary" })).toBeNull();

    await user.click(await screen.findByRole("tab", { name: "Approvals" }));
    const chain = screen.getByRole("list", { name: "Approval chain" });
    expect(within(chain).getByRole("listitem", { name: "Deal Desk" })).toHaveTextContent("Your turn");
    expect(within(chain).getByRole("listitem", { name: "Deal Desk" })).toHaveTextContent("Overdue by 2 h"); // its deadline
    expect(within(chain).getByRole("listitem", { name: "Regional Director" })).toHaveTextContent("above the Account Manager's 5% limit");

    // From another tab, the header's "Your approval" goes back to the Quote tab's panel.
    await user.click(screen.getByRole("button", { name: "Your approval" }));
    const panel = await screen.findByRole("region", { name: "Your approval as Deal Desk" });
    await user.click(within(panel).getByRole("button", { name: "Return" }));
    const dialog = screen.getByRole("dialog");
    const send = within(dialog).getByRole("button", { name: "Return" });
    expect(send).toBeDisabled();
    await user.type(within(dialog).getByRole("textbox"), "Use the FY26 price book");
    await user.click(send);
    expect(decide.mutate).toHaveBeenCalledWith(
      { quoteId: 5, version: 1, stepId: 11, outcome: "return", comment: "Use the FY26 price book" },
      expect.anything(),
    );
  });

  const reasonStep = (role: ApprovalStep["role"], stepId: number, over: Partial<ApprovalStep> = {}): ApprovalStep => ({
    stepId, role, roleLabel: role === "DEAL_DESK" ? "Deal Desk" : role, branches: ["DISCOUNT"], dependsOn: [], triggers: [],
    status: "WAITING", requestedAt: null, actedAt: null, actedByEmail: null, comment: null, canAct: false, cantActReason: null, ...over,
  });
  const because = (reason: string) => [{ rule: "DISCOUNT", branch: "DISCOUNT" as const, lineNumber: 2, reason }];

  it("tells an approver why their role is asked, and confirms each decision in place", async () => {
    const user = userEvent.setup();
    me.data.approverRoles = ["CRO", "CFO", "CEO"];
    workflow.data = {
      status: "IN_PROGRESS", createdAt: "2026-10-06T09:00:00Z", completedAt: null,
      steps: [
        reasonStep("CRO", 2, { status: "PENDING", canAct: true, triggers: because("Line 2 · WSO2 API Control Plane (APIM): 35% discount is above the Area GM's 30% limit") }),
        reasonStep("CFO", 3, { triggers: because("Line 2 · WSO2 API Control Plane (APIM): 35% discount is above the CRO's 32% limit") }),
      ],
    };
    show({ ...submitted.quote, actions: [] }, submitted);

    const panel = screen.getByRole("region", { name: "Your approval as CRO" });
    // Each reason as a row: the line and product, its group, the discount and the limit it passes.
    const reason = within(within(panel).getByRole("list", { name: "Why CRO approves" })).getByRole("listitem");
    expect(reason).toHaveTextContent("Line 2 · WSO2 API Control Plane");
    expect(within(reason).getByText("APIM")).toBeInTheDocument();
    expect(within(reason).getByText(/^35% discount/)).toBeInTheDocument();
    expect(reason).toHaveTextContent("Above the Area GM's 30% limit");
    expect(panel).not.toHaveTextContent("CRO's 32% limit"); // the CFO's reason is for the CFO
    expect(screen.getByRole("button", { name: "Return" })).toBeInTheDocument(); // short labels
    expect(screen.queryByRole("button", { name: "Reject" })).toBeNull(); // merged into Return (2026-10-12)

    await user.click(screen.getByRole("button", { name: "Approve" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Approve" }));
    const [vars, opts] = decide.mutate.mock.calls[0] as [unknown, { onSuccess: (wf: ApprovalWorkflow) => void }];
    expect(vars).toMatchObject({ quoteId: 5, version: 1, stepId: 2, outcome: "approve" });

    // Saved: CFO is the viewer's turn now; the note confirms CRO above the CFO panel.
    const after: ApprovalWorkflow = { ...workflow.data, steps: [reasonStep("CRO", 2, { status: "APPROVED" }),
      reasonStep("CFO", 3, { status: "PENDING", canAct: true, triggers: because("Line 2 · WSO2 API Control Plane (APIM): 35% discount is above the CRO's 32% limit") })] };
    workflow.data = after;
    act(() => opts.onSuccess(after));
    expect(await screen.findByRole("status")).toHaveTextContent("Approved as CRO.");
    expect(screen.getByRole("region", { name: "Your approval as CFO" })).toHaveTextContent("Above the CRO's 32% limit");
  });

  it("gives Deal Desk a summary of what's non-standard, each point once with the approvals it needs", () => {
    const line = "Line 2 · WSO2 API Control Plane (APIM): 45% discount";
    workflow.data = {
      status: "IN_PROGRESS", createdAt: "2026-10-06T09:00:00Z", completedAt: null,
      steps: [reasonStep("DEAL_DESK", 11, { status: "PENDING", canAct: true }),
        reasonStep("CRO", 12, { triggers: because(`${line} is above the Area GM's 30% limit`) }),
        reasonStep("CFO", 13, { triggers: because(`${line} is above the CRO's 40% limit`) })],
    };
    show({ ...submitted.quote, actions: [] }, allMapped);
    const panel = screen.getByRole("region", { name: "Your approval as Deal Desk" });
    // The decision is its own full-width section above the deal; the account stays the page title.
    expect(within(screen.getByRole("region", { name: "Your approval" })).getByRole("region", { name: "Your approval as Deal Desk" })).toBe(panel);
    expect(within(screen.getByRole("region", { name: "The deal" })).queryByRole("region", { name: /Your approval/ })).toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: /^Acme Corp/ })).toBeInTheDocument();
    expect(panel).not.toHaveTextContent("After you"); // who approves is in the Approvals tab
    const points = within(within(panel).getByRole("list", { name: "What's non-standard" })).getAllByRole("listitem");
    expect(points).toHaveLength(1);
    expect(points[0]).toHaveTextContent("Line 2 · WSO2 API Control Plane");
    expect(points[0]).toHaveTextContent("45% discount");
    expect(points[0]).toHaveTextContent("Above the Area GM's 30% limit · needs CRO and CFO");
  });

  it("tells Deal Desk when nothing is non-standard", () => {
    workflow.data = {
      status: "IN_PROGRESS", createdAt: "2026-10-06T09:00:00Z", completedAt: null,
      steps: [reasonStep("DEAL_DESK", 11, { status: "PENDING", canAct: true })],
    };
    show({ ...submitted.quote, actions: [] }, allMapped);
    expect(screen.getByRole("region", { name: "Your approval as Deal Desk" })).toHaveTextContent(
      "Standard quote: your approval is the only one needed.",
    );
  });

  it("doesn't tell Deal Desk nothing follows when later approvals have no points to show", () => {
    workflow.data = {
      status: "IN_PROGRESS", createdAt: "2026-10-06T09:00:00Z", completedAt: null,
      steps: [reasonStep("DEAL_DESK", 11, { status: "PENDING", canAct: true }), reasonStep("CFO", 12)],
    };
    show({ ...submitted.quote, actions: [] }, allMapped);
    const panel = screen.getByRole("region", { name: "Your approval as Deal Desk" });
    expect(panel).toHaveTextContent("Further approvals follow, with no specific points recorded.");
    expect(panel).not.toHaveTextContent("your approval is the only one needed");
  });

  // D128: Deal Desk writes the special terms in its panel, sees why the
  // earlier version came back, and can't approve "See Special Terms" billing
  // before describing it.
  it("lets Deal Desk override the AM's special terms, with the earlier return in view", () => {
    workflow.data = {
      status: "IN_PROGRESS", createdAt: "2026-10-06T09:00:00Z", completedAt: null,
      steps: [reasonStep("DEAL_DESK", 11, { status: "PENDING", canAct: true })],
      previousReturn: { versionNumber: 1, roleLabel: "Legal", byEmail: "legal@example.com", at: null, comment: "Did the customer agree to 60 days?" },
    };
    show({ ...submitted.quote, actions: [], actingAs: "DEAL_DESK" }, withSpecialTerms);
    expect(screen.getByText("As Deal Desk")).toBeInTheDocument(); // D127: someone else's quote
    const panel = screen.getByRole("region", { name: "Your approval as Deal Desk" });
    expect(panel).toHaveTextContent("Returned by Legal on v1 (legal@example.com): “Did the customer agree to 60 days?”");
    expect(panel).toHaveTextContent("Written by the AM");
    // D139: nothing to write before approving; the override is optional.
    expect(within(panel).getByRole("button", { name: "Approve" })).toBeEnabled();
    expect(within(panel).getByRole("button", { name: "Override special terms" })).toBeInTheDocument();
  });

  // The decision note is a toast now (2026-10-13), so it no longer belongs to a quote.

  it("shows an approver's first three reasons, and the rest on request", async () => {
    const user = userEvent.setup();
    me.data.approverRoles = ["LEGAL"];
    const triggers = [1, 2, 3, 4, 5].map((n) => ({ rule: "REQUIRED_REVIEW", branch: "DISCOUNT" as const, lineNumber: n,
      reason: `Line ${n} · WSO2 Identity Server (IAM): Legal reviews every IAM line` }));
    workflow.data = {
      status: "IN_PROGRESS", createdAt: "2026-10-06T09:00:00Z", completedAt: null,
      steps: [reasonStep("LEGAL", 1, { status: "PENDING", canAct: true, roleLabel: "Legal", triggers })],
    };
    show({ ...submitted.quote, actions: [] }, submitted);
    const list = () => screen.getByRole("list", { name: "Why Legal approves" });
    expect(within(list()).getAllByRole("listitem")).toHaveLength(3);
    await user.click(screen.getByRole("button", { name: "Show 2 more" }));
    expect(within(list()).getAllByRole("listitem")).toHaveLength(5);
  });

  it("keeps the header short with two open steps: each role decides in its own card", async () => {
    const user = userEvent.setup();
    me.data.approverRoles = ["LEGAL", "REGIONAL_DIRECTOR"];
    workflow.data = {
      status: "IN_PROGRESS", createdAt: "2026-10-06T09:00:00Z", completedAt: null,
      steps: [reasonStep("LEGAL", 1, { status: "PENDING", canAct: true, roleLabel: "Legal" }),
        reasonStep("REGIONAL_DIRECTOR", 2, { status: "PENDING", canAct: true, roleLabel: "Regional Director" })],
    };
    show({ ...submitted.quote, actions: [] }, submitted);

    // On the Quote tab the cards are beside the deal, so no jump button; from another tab it leads back.
    expect(screen.queryByRole("button", { name: "Your approvals (2)" })).toBeNull();
    await user.click(screen.getByRole("tab", { name: "Versions (1)" }));
    await user.click(screen.getByRole("button", { name: "Your approvals (2)" }));
    expect(screen.queryByRole("button", { name: /as Legal|as Regional Director/ })).toBeNull();
    // One short set of buttons per role, inside its card.
    const rd = screen.getByRole("region", { name: "Your approval as Regional Director" });
    await user.click(within(rd).getByRole("button", { name: "Return" }));
    expect(within(screen.getByRole("dialog")).getByRole("heading")).toHaveTextContent("Return as Regional Director?");
    await user.type(within(screen.getByRole("dialog")).getByRole("textbox"), "Too deep");
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Return" }));
    expect(decide.mutate).toHaveBeenCalledWith(expect.objectContaining({ stepId: 2, outcome: "return" }), expect.anything());
  });

  it("explains a closed quote", () => {
    const closed: DraftResponse = {
      ...ready,
      quote: { ...ready.quote, status: "CLOSED", actions: [] },
      version: { ...ready.version, status: "CLOSED", closedReason: "Customer chose a competitor", closedByEmail: "rep@wso2.com", closedAt: "2026-10-05T09:00:00Z" },
    };
    show(closed.quote, closed);
    expect(screen.getAllByText("Closed").length).toBeGreaterThan(0);
    const lifecycle = screen.getByRole("list", { name: "Lifecycle" });
    expect(within(lifecycle).getByText("Quote closed")).toBeInTheDocument();
    expect(within(lifecycle).getByText("“Customer chose a competitor”")).toBeInTheDocument();
    expect(within(lifecycle).getByText(/5 Oct 2026 · rep@wso2.com/)).toBeInTheDocument();
  });
});

describe("QuoteDetailPage — versions and history", () => {
  const v2: DraftResponse = {
    ...ready,
    quote: {
      ...recalledV1.quote,
      status: "DRAFT",
      actions: ["CLOSE"],
      versions: [
        { versionNumber: 1, status: "RECALLED", tcv: "6480.00", submittedAt: "2026-10-01T09:30:00Z", updatedAt: "2026-10-02T09:30:00Z" },
        { versionNumber: 2, status: "DRAFT", tcv: "9720.00", submittedAt: null, updatedAt: "2026-10-03T09:30:00Z" },
      ],
    },
    version: { ...ready.version, versionNumber: 2, copiedFromVersion: 1, lines: [{ ...ready.version.lines[0], quantity: 30 }] },
  };

  it("lists the versions and compares the last two, changes only", async () => {
    show(v2.quote, recalledV1, v2);
    const user = userEvent.setup();
    await user.click(screen.getByRole("tab", { name: "Versions (2)" }));

    const table = screen.getByRole("table", { name: "Versions" });
    // The draft opens in edit mode; any other version is viewed here (2026-10-13).
    expect(within(table).getByRole("link", { name: "Edit draft" })).toHaveAttribute("href", "/sales/quickquote/quotes/5/versions/2/edit");
    expect(within(table).getByRole("link", { name: "View" })).toHaveAttribute("href", "/sales/quickquote/quotes/5/quote?version=1");

    const diff = screen.getByRole("table", { name: "Comparison" });
    expect(within(diff).getByText("WSO2 Gateway · Quantity")).toBeInTheDocument();
    expect(within(diff).queryByText("Currency")).toBeNull();

    await user.click(screen.getByRole("button", { name: "All fields" }));
    expect(within(screen.getByRole("table", { name: "Comparison" })).getByText("Currency")).toBeInTheDocument();
  });

  // View mode (2026-10-13): an older version is shown here, read-only, with no actions.
  it("shows an older version with a way back to the latest, and no actions", () => {
    showAt("/sales/quickquote/quotes/5/quote?version=1", v2.quote, recalledV1, v2);

    expect(screen.getByText("Q-26-00005 · Version 1")).toBeInTheDocument();
    expect(screen.getByText("Recalled")).toBeInTheDocument();
    expect(screen.getByText(/You're viewing version 1\. The latest is version 2\. Clone copies this version; other actions apply to the latest\./)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View latest version" })).toHaveAttribute("href", "/sales/quickquote/quotes/5/quote");
    expect(screen.queryByRole("button", { name: "More actions" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Edit draft" })).toBeNull();
  });

  it("ignores a version that doesn't exist and shows the latest", () => {
    showAt("/sales/quickquote/quotes/5/quote?version=9", v2.quote, recalledV1, v2);

    expect(screen.getByRole("link", { name: "Edit draft" })).toBeInTheDocument();
    expect(screen.queryByText(/You're viewing version/)).toBeNull();
  });

  it("says so when there is no history yet", async () => {
    Object.assign(history, query([]));
    show(recalledV1.quote, recalledV1);
    await userEvent.setup().click(screen.getByRole("tab", { name: "History (0)" }));
    expect(screen.getByText("No history yet")).toBeInTheDocument();
  });

  it("shows the history newest first, with grouped saves and reasons", async () => {
    const e = (id: number, eventType: string, extra = {}) => ({
      id, eventType, versionNumber: 1, actorEmail: "rep@wso2.com", occurredAt: `2026-10-0${id}T09:00:00Z`,
      fromStatus: null, toStatus: null, comment: null, metadata: null, ...extra,
    });
    Object.assign(history, query([
      e(1, "QUOTE_CREATED"), e(2, "DRAFT_SAVED"), e(3, "DRAFT_SAVED"),
      e(4, "VERSION_RECALLED", { comment: "Customer wants 30 gateways" }),
    ]));
    show(recalledV1.quote, recalledV1);
    await userEvent.setup().click(screen.getByRole("tab", { name: "History (4)" }));

    const items = within(screen.getByRole("list", { name: "History" })).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent("Version 1 recalled");
    expect(items[0]).toHaveTextContent("“Customer wants 30 gateways”");
    expect(items[1]).toHaveTextContent("Version 1 draft saved ×2");
  });
});

describe("QuoteDetailPage — order form", () => {
  const approved: DraftResponse = {
    ...submitted,
    quote: { ...submitted.quote, status: "APPROVED", actions: ["CLOSE"] },
    version: { ...submitted.version, status: "APPROVED" },
  };
  const quoteOf = (r: DraftResponse): QuoteView => ({ ...r.quote, versions: [{ versionNumber: 1, status: r.version.status, tcv: "6480.00", submittedAt: null, updatedAt: r.version.updatedAt }] }) as unknown as QuoteView;
  const panel = () => within(screen.getByRole("region", { name: "Order Form" }));

  it("previews, then issues once, confirming the dates it will set", async () => {
    Object.assign(documents, { data: { canPreview: true, canIssue: true, issueDate: "2026-10-12", expiryDate: "2026-11-11", documents: [] } });
    issue.mutateAsync.mockResolvedValue({});
    show(quoteOf(approved), approved);
    const user = userEvent.setup();

    expect(panel().getByText(/ready to issue/)).toBeInTheDocument();
    expect(panel().getByRole("button", { name: "Preview PDF" })).toBeInTheDocument();
    await user.click(panel().getByRole("button", { name: "Issue order form" }));
    const dialog = within(screen.getByRole("dialog", { name: "Issue the order form?" }));
    expect(dialog.getByText("12 Oct 2026")).toBeInTheDocument();
    expect(dialog.getByText("11 Nov 2026")).toBeInTheDocument();
    // D122: issuing ends the chance to recall; the way out is close and clone.
    expect(dialog.getByText(/no going back/)).toBeInTheDocument();
    expect(dialog.getByRole("button", { name: "Open the preview" })).toBeInTheDocument();
    expect(dialog.getByText(/close this quote and clone it/)).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Issue order form" }));
    expect(issue.mutateAsync).toHaveBeenCalledWith({ quoteId: approved.quote.id, version: 1 });
  });

  // A preview opened from the Issue confirmation that fails says so there.
  it("shows a failed preview inside the issue confirmation", async () => {
    Object.assign(documents, { data: { canPreview: true, canIssue: true, issueDate: "2026-10-12", expiryDate: "2026-11-11", documents: [] } });
    files.preview.mockRejectedValueOnce(new Error("Service unavailable"));
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    show(quoteOf(approved), approved);
    const user = userEvent.setup();
    await user.click(panel().getByRole("button", { name: "Issue order form" }));
    const dialog = within(screen.getByRole("dialog", { name: "Issue the order form?" }));
    await user.click(dialog.getByRole("button", { name: "Open the preview" }));
    expect(await dialog.findByText(/Couldn't open the preview/)).toBeInTheDocument();
    open.mockRestore();
  });

  // D122: an approved quote can be recalled until its order form is issued.
  it("recalls an approved quote that isn't issued yet, saying only changed approvals are asked again", async () => {
    Object.assign(documents, { data: { canPreview: true, canIssue: true, issueDate: "2026-10-12", expiryDate: "2026-11-11", documents: [] } });
    const recallable = { ...approved, quote: { ...approved.quote, actions: ["RECALL", "CLOSE"] } } as DraftResponse;
    show(quoteOf(recallable), recallable);
    const user = userEvent.setup();
    await openMenu(user);
    await user.click(screen.getByRole("menuitem", { name: "Recall" }));
    const dialog = within(screen.getByRole("dialog", { name: "Recall version 1?" }));
    expect(dialog.getByText(/is approved, but its order form isn.t issued yet/)).toBeInTheDocument();
    expect(dialog.getByText(/Only the approvals your change affects are asked again/)).toBeInTheDocument();
  });

  it("offers the issued file for download", () => {
    Object.assign(documents, {
      data: {
        canPreview: false, canIssue: false, issueDate: "2026-10-13", expiryDate: "2026-11-12",
        documents: [{ id: 9, documentNumber: 1, documentType: "ORDER_FORM", layout: "DIRECT", status: "ACTIVE", fileName: "Q-26-00005-v1-d1.pdf",
          sizeBytes: 70000, sha256: "a".repeat(64), issueDate: "2026-10-12", expiryDate: "2026-11-11", generatedAt: "2026-10-12T09:00:00Z", generatedByEmail: "rep@wso2.com" }],
      },
    });
    show(quoteOf(approved), approved);
    expect(panel().getByText("Issued 12 Oct 2026")).toBeInTheDocument();
    expect(panel().getByRole("button", { name: "Download PDF" })).toBeInTheDocument();
    expect(panel().queryByRole("button", { name: "Issue order form" })).toBeNull();
  });

  // D111: the primary quote's order form on its Salesforce opportunity.
  const issued = (extra: object) => ({
    data: {
      canPreview: false, canIssue: false, issueDate: "2026-10-13", expiryDate: "2026-11-12",
      documents: [{ id: 9, documentNumber: 1, documentType: "ORDER_FORM", layout: "DIRECT", status: "ACTIVE", fileName: "Q-26-00005-v1-d1.pdf",
        sizeBytes: 70000, sha256: "a".repeat(64), issueDate: "2026-10-12", expiryDate: "2026-11-11", generatedAt: "2026-10-12T09:00:00Z",
        generatedByEmail: "rep@wso2.com", salesforceStatus: "", salesforceAt: null, canAttach: false, ...extra }],
    },
  });

  it("says the order form is attached to Salesforce, or was replaced there", () => {
    Object.assign(documents, issued({ salesforceStatus: "ATTACHED", salesforceAt: "2026-10-12T09:01:00Z" }));
    show(quoteOf(approved), approved);
    expect(panel().getByText(/^Attached to Salesforce · /)).toBeInTheDocument();
  });

  it("says when another quote's order form replaced it in Salesforce", () => {
    Object.assign(documents, issued({ salesforceStatus: "REMOVED", salesforceAt: "2026-10-14T09:01:00Z" }));
    show(quoteOf(approved), approved);
    expect(panel().getByText(/another quote's order form replaced it/)).toBeInTheDocument();
  });

  it("retries a failed attach", async () => {
    Object.assign(documents, issued({ salesforceStatus: "NOT_ATTACHED", canAttach: true }));
    attach.mutateAsync.mockResolvedValue({});
    show(quoteOf(approved), approved);

    expect(panel().getByText("Not attached to Salesforce")).toBeInTheDocument();
    await userEvent.setup().click(panel().getByRole("button", { name: "Retry" }));
    expect(attach.mutateAsync).toHaveBeenCalledWith({ quoteId: approved.quote.id, documentId: 9 });
    expect(await screen.findByRole("status")).toHaveTextContent("Order form attached to Salesforce");
  });

  it("says nothing about Salesforce for a secondary quote", () => {
    Object.assign(documents, issued({}));
    show(quoteOf(approved), approved);
    expect(panel().queryByText(/Salesforce/)).toBeNull();
  });

  it("says a failed issue in the shared error notice, with what failed", async () => {
    Object.assign(documents, { data: { canPreview: true, canIssue: true, issueDate: "2026-10-12", expiryDate: "2026-11-11", documents: [] } });
    issue.mutateAsync.mockRejectedValue(new Error("down"));
    show(quoteOf(approved), approved);
    const user = userEvent.setup();

    await user.click(panel().getByRole("button", { name: "Issue order form" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Issue order form" }));
    // findBy on screen: the page is aria-hidden until the dialog's closing transition ends.
    expect(await screen.findByText(/Couldn't issue the order form\./)).toBeInTheDocument();
  });

  // D190: in approval the order form is previewed, not issued; the supporting documents sit under it.
  it("previews the order form in approval, with the supporting documents under it", async () => {
    Object.assign(documents, { data: { canPreview: true, canIssue: false, issueDate: "2026-10-12", expiryDate: "2026-11-11", documents: [] } });
    supporting.has = true;
    supporting.data = { documents: [{ id: 3, title: "Support Policy", pageCount: 12 }], retired: [], issued: false, canChange: false };
    files.preview.mockResolvedValue(new Blob(["%PDF"]));
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    const tab = { location: { href: "" }, close: vi.fn() };
    const open = vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    show(quoteOf(submitted), submitted);

    expect(panel().getByText(/Preview of the submitted version\. For internal review only/)).toBeInTheDocument();
    expect(panel().queryByRole("button", { name: "Issue order form" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Supporting Documents" })).toBeNull();
    expect(panel().getByText("Support Policy")).toBeInTheDocument();
    await userEvent.setup().click(panel().getByRole("button", { name: "Preview PDF" }));
    expect(files.preview).toHaveBeenCalledWith(submitted.quote.id, 1);
    expect(tab.location.href).toBe("blob:x");
    open.mockRestore();
  });

  // D190: a draft is previewed once it has reached Review, not while a step before it is unfinished.
  it("previews a draft that has reached Review", () => {
    Object.assign(documents, { data: { canPreview: true, canIssue: false, issueDate: "2026-10-12", expiryDate: "2026-11-11", documents: [] } });
    show(quoteOf(ready), ready);
    expect(panel().getByText(/Preview of the saved draft\. For internal review only/)).toBeInTheDocument();
    expect(panel().getByRole("button", { name: "Preview PDF" })).toBeInTheDocument();
  });

  it("doesn't preview a draft still short of Review", () => {
    Object.assign(documents, { data: { canPreview: true, canIssue: false, issueDate: "2026-10-12", expiryDate: "2026-11-11", documents: [] } });
    const unfinished: DraftResponse = { ...ready, version: { ...ready.version, netTermsDays: null } } as unknown as DraftResponse;
    show(quoteOf(unfinished), unfinished);
    expect(screen.queryByRole("region", { name: "Order Form" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Preview PDF" })).toBeNull();
  });

  // A failed load before approval says so, with a retry, rather than hiding the preview.
  // The supporting documents don't depend on the order form: they stay, with the error and its retry above them.
  it("says when the order form couldn't be loaded before approval, keeping the supporting documents", async () => {
    const refetch = vi.fn();
    Object.assign(documents, { data: undefined, error: new Error("down"), refetch });
    supporting.has = true;
    supporting.data = { documents: [{ id: 3, title: "Support Policy", pageCount: 12 }], retired: [], issued: false, canChange: false };
    show(quoteOf(submitted), submitted);
    const card = within(screen.getByRole("region", { name: "Supporting Documents" }));
    expect(card.getByText(/Couldn't load the order form\./)).toBeInTheDocument();
    expect(card.getByText("Support Policy")).toBeInTheDocument();
    await userEvent.setup().click(card.getByRole("button", { name: /retry/i }));
    expect(refetch).toHaveBeenCalled();
  });

  // The card stays the same when a retry brings the preview: an edit begun in the supporting documents is kept.
  it("keeps a supporting documents edit when a retried load brings the preview", async () => {
    Object.assign(documents, { data: undefined, error: new Error("down"), refetch: vi.fn() });
    supporting.has = true;
    supporting.library = [
      { id: 3, title: "Support Policy", pageCount: 12 },
      { id: 4, title: "Security Overview", pageCount: 4 },
    ];
    supporting.data = { documents: [{ id: 3, title: "Support Policy", pageCount: 12 }], retired: [], issued: false, canChange: true };
    show(quoteOf(submitted), submitted);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Change" }));
    await user.click(screen.getByRole("checkbox", { name: "Security Overview" }));

    // The retry runs: TanStack Query clears the error until it answers, with no data yet.
    act(() => documentsChanged({ data: undefined, error: null, errorUpdatedAt: 1, isFetching: true }));
    expect(screen.getByRole("region", { name: "Supporting Documents" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Security Overview" })).toBeChecked();

    act(() => documentsChanged({ data: { canPreview: true, canIssue: false, issueDate: "2026-10-12", expiryDate: "2026-11-11", documents: [] }, error: null, isFetching: false }));

    expect(panel().getByRole("button", { name: "Preview PDF" })).toBeInTheDocument();
    expect(panel().queryByText(/Couldn't load the order form/)).toBeNull();
    expect(panel().getByRole("checkbox", { name: "Security Overview" })).toBeChecked();
    expect(panel().getByRole("checkbox", { name: "Support Policy" })).toBeChecked();
  });

  it("shows only the error when there are no supporting documents", () => {
    Object.assign(documents, { data: undefined, error: new Error("down"), refetch: vi.fn() });
    supporting.has = false;
    show(quoteOf(submitted), submitted);
    expect(screen.getByText(/Couldn't load the order form\./)).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Supporting Documents" })).toBeNull();
  });

  // A version that never shows a preview doesn't load the order form, so a failed load shows no error.
  it.each([
    ["a draft short of Review", { ...ready, version: { ...ready.version, netTermsDays: null } } as unknown as DraftResponse],
    ["a recalled version", recalledV1],
  ])("shows no order form error on %s, only its supporting documents", (_, r) => {
    Object.assign(documents, { data: undefined, error: new Error("down"), refetch: vi.fn() });
    supporting.has = true;
    show(quoteOf(r), r);
    expect(screen.queryByText(/Couldn't load the order form/)).toBeNull();
    expect(screen.getByRole("region", { name: "Supporting Documents" })).toBeInTheDocument();
  });

  it("shows an approver who doesn't work on quotes nothing on a recalled version, even when the load fails", () => {
    me.data.approverRoles = ["CFO"];
    Object.assign(documents, { data: undefined, error: new Error("down"), refetch: vi.fn() });
    show(quoteOf(recalledV1), recalledV1);
    expect(screen.queryByText(/Couldn't load the order form/)).toBeNull();
    expect(screen.queryByRole("region", { name: "Order Form" })).toBeNull();
  });

  // The supporting documents move into the preview card: nothing shows until it's known which card it is,
  // so an edit begun in one card isn't lost when the other replaces it.
  it("waits for the order form before showing the supporting documents", () => {
    Object.assign(documents, { data: undefined, error: null });
    supporting.has = true;
    show(quoteOf(submitted), submitted);
    expect(screen.queryByRole("region", { name: "Supporting Documents" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Order Form" })).toBeNull();
  });

  // 2026-11-07: a version that can't be previewed shows only the attachments.
  it("calls the card Supporting Documents when the version can't be previewed", () => {
    Object.assign(documents, { data: { canPreview: false, canIssue: false, issueDate: "2026-10-12", expiryDate: "2026-11-11", documents: [] } });
    supporting.has = true;
    show(quoteOf(submitted), submitted);
    expect(screen.queryByRole("region", { name: "Order Form" })).toBeNull();
    expect(screen.getByRole("region", { name: "Supporting Documents" })).toHaveTextContent(/Added after the order form/);
  });

  // 2026-11-07: once issued, any approver who may open the quote downloads it.
  it("lets an approver who doesn't work on quotes download the issued order form, and nothing else", async () => {
    me.data.approverRoles = ["CFO"];
    const doc = { id: 9, fileName: "Q-26-00005-v1.pdf", issueDate: "2026-10-12", status: "ACTIVE" };
    Object.assign(documents, { data: { canPreview: false, canIssue: false, issueDate: null, expiryDate: null, documents: [doc] } });
    files.download.mockResolvedValue(new Blob(["%PDF"]));
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    show(quoteOf(approved), approved);
    expect(panel().getByText("Issued 12 Oct 2026")).toBeInTheDocument();
    expect(panel().queryByRole("button", { name: "Preview PDF" })).toBeNull();
    expect(panel().queryByRole("button", { name: "Issue order form" })).toBeNull();
    await userEvent.setup().click(panel().getByRole("button", { name: "Download PDF" }));
    expect(files.download).toHaveBeenCalledWith(approved.quote.id, 9);
  });

  // D190: until it is issued, such an approver previews it, in approval too.
  it.each([
    ["in approval", submitted],
    ["approved", approved],
  ])("lets such an approver preview the order form %s, before it is issued", (_, r) => {
    me.data.approverRoles = ["CFO"];
    Object.assign(documents, { data: { canPreview: true, canIssue: false, issueDate: "2026-10-12", expiryDate: "2026-11-11", documents: [] } });
    show(quoteOf(r), r);
    expect(panel().getByRole("button", { name: "Preview PDF" })).toBeInTheDocument();
    expect(panel().queryByRole("button", { name: "Issue order form" })).toBeNull();
  });

  it("shows such an approver nothing when the version can't be previewed", () => {
    me.data.approverRoles = ["CFO"];
    Object.assign(documents, { data: { canPreview: false, canIssue: false, issueDate: "2026-10-12", expiryDate: "2026-11-11", documents: [] } });
    show(quoteOf(approved), approved);
    expect(screen.queryByRole("region", { name: "Order Form" })).toBeNull();
  });

  // D190: an approved quote someone else owns: previewed, issued by its owner.
  it("lets someone who can't issue preview an approved order form", () => {
    Object.assign(documents, { data: { canPreview: true, canIssue: false, issueDate: "2026-10-12", expiryDate: "2026-11-11", documents: [] } });
    show(quoteOf(approved), approved);
    expect(panel().getByText(/Preview of the approved version\. For internal review only/)).toBeInTheDocument();
    expect(panel().getByRole("button", { name: "Preview PDF" })).toBeInTheDocument();
  });
});

// A failed load is an error on screen, never a wrong answer or a missing card (2026-10-13).
describe("QuoteDetailPage — load errors say so", () => {
  const v2: DraftResponse = { ...ready, version: { ...ready.version, versionNumber: 2 } };
  const twoVersions: QuoteView = {
    ...ready.quote,
    versions: [
      { versionNumber: 1, status: "RECALLED", tcv: "0.00", submittedAt: null, updatedAt: "2026-10-02T09:30:00Z" },
      { versionNumber: 2, status: "DRAFT", tcv: "0.00", submittedAt: null, updatedAt: "2026-10-03T09:30:00Z" },
    ],
  };

  it("says Compare couldn't load, not 'No differences.'", async () => {
    failingVersions.add(1);
    show(twoVersions, submitted, v2);
    await userEvent.setup().click(screen.getByRole("tab", { name: "Versions (2)" }));
    expect(screen.getByText(/^Couldn't load the versions to compare\./)).toBeInTheDocument();
    expect(screen.queryByText("No differences.")).toBeNull();
  });

  it("says when this opportunity's quotes or the history couldn't load", () => {
    Object.assign(opportunityQuotes, { error: new Error("down") });
    Object.assign(history, { ...query(undefined), error: new Error("down") });
    show(submitted.quote, submitted);
    expect(screen.getByText(/^Couldn't load this opportunity's quotes\./)).toBeInTheDocument();
    expect(screen.getByText(/this timeline may be incomplete/)).toBeInTheDocument();
  });

  it("says when an approved quote's order form couldn't load", () => {
    const approved: DraftResponse = {
      ...submitted,
      quote: { ...submitted.quote, status: "APPROVED", actions: ["CLOSE"] },
      version: { ...submitted.version, status: "APPROVED" },
    };
    Object.assign(documents, { data: undefined, error: new Error("down") });
    show({ ...approved.quote, versions: [{ versionNumber: 1, status: "APPROVED", tcv: "6480.00", submittedAt: null, updatedAt: approved.version.updatedAt }] } as unknown as QuoteView, approved);
    expect(screen.getByText(/^Couldn't load the order form\./)).toBeInTheDocument();
  });

  // D164: closed in Salesforce since it was picked: the order form can't be issued.
  it("says when an approved quote's opportunity is closed in Salesforce", () => {
    const approved: DraftResponse = {
      ...submitted,
      quote: { ...submitted.quote, status: "APPROVED", actions: ["CLOSE"] },
      version: { ...submitted.version, status: "APPROVED" },
    };
    opportunityState.data = { found: true, open: false, state: "Closed Won" };
    show({ ...approved.quote, versions: [{ versionNumber: 1, status: "APPROVED", tcv: "6480.00", submittedAt: null, updatedAt: approved.version.updatedAt }] } as unknown as QuoteView, approved);
    expect(screen.getByLabelText("Opportunity closed")).toHaveTextContent(
      "This opportunity is Closed Won in Salesforce. This quote can't be issued while it is. Close the quote, or reopen the opportunity in Salesforce.",
    );
    cleanup();

    // In approval nothing is said: approvers aren't asked to act on it.
    show(submitted.quote, submitted);
    expect(screen.queryByLabelText("Opportunity closed")).toBeNull();
  });
});

// D129: Deal Desk sees the quote through its lens: notes beside what they
// point at, its writing in place, its decision in a bar of its own.
describe("QuoteDetailPage — lenses", () => {
  const step = (role: ApprovalStep["role"], stepId: number, over: Partial<ApprovalStep> = {}): ApprovalStep => ({
    stepId, role, roleLabel: role === "DEAL_DESK" ? "Deal Desk" : role, branches: ["DISCOUNT"], dependsOn: [], triggers: [],
    status: "WAITING", requestedAt: null, actedAt: null, actedByEmail: null, comment: null, canAct: false, cantActReason: null, ...over,
  });
  const note = (over: Partial<Review["lenses"][number]["notes"][number]>): Review["lenses"][number]["notes"][number] => ({
    key: "DISCOUNT.L1", rule: "DISCOUNT", lineNumber: 1,
    reasons: ["Year 1 · line 1 · WSO2 API Manager (APIM): 18% discount is above the Account Manager's 15% limit"],
    roles: ["Regional Director · NA"], target: "line:1", yoursToWrite: false, state: "OPEN", ...over,
  });
  const deskLens = (notes: Review["lenses"][number]["notes"]) => {
    review.data = { lenses: [{ role: "DEAL_DESK", roleLabel: "Deal Desk", notes }] };
  };

  it("shows an approver the decision and the approval notes beside the quote, with no switch", () => {
    workflow.data = {
      status: "IN_PROGRESS", createdAt: "2026-10-06T09:00:00Z", completedAt: null,
      steps: [step("DEAL_DESK", 11, { status: "PENDING", canAct: true }), step("REGIONAL_DIRECTOR", 12, { roleLabel: "Regional Director · NA" })],
    };
    deskLens([note({}), note({ key: "RENEWAL_START", rule: "RENEWAL_START", reasons: ["Starts 2 Feb 2027, not 1 Feb 2027, the day after Acme 2026 ends"], roles: [] })]);
    show({ ...submitted.quote, actions: [] }, allMapped);

    expect(screen.queryByRole("button", { name: "As Submitted" })).toBeNull();
    expect(screen.queryByRole("tablist", { name: "Your roles on this quote" })).toBeNull(); // one role: no tabs
    const notes = screen.getByRole("complementary", { name: "Deal Desk approval notes" });
    const discount = within(notes).getByRole("article", { name: "18% discount" });
    expect(discount).toHaveTextContent("Above the Account Manager's 15% limit");
    expect(discount).toHaveTextContent("Regional Director · NA approves after you");
    expect(within(notes).getByRole("article", { name: "Start date" })).toHaveTextContent("Only Deal Desk checks this");
    // The decision is a card of its own; the old "Your approval" box is gone.
    const decision = screen.getByRole("region", { name: "Your decision as Deal Desk" });
    expect(decision).not.toHaveTextContent("After you");
    expect(within(decision).getByRole("button", { name: "Approve" })).toBeEnabled();
    expect(screen.queryByRole("region", { name: "Your approval" })).toBeNull();
    // D140: nothing to mark.
    expect(within(notes).queryByRole("button", { name: "Looks fine" })).toBeNull();
  });

  // 2026-11-07: once approved, the order form leads and the notes fold away.
  it("puts the order form first once approved, with the approval notes folded", async () => {
    const user = userEvent.setup();
    const approvedV: DraftResponse = {
      ...allMapped,
      quote: { ...allMapped.quote, status: "APPROVED", actions: ["CLOSE"] },
      version: { ...allMapped.version, status: "APPROVED" },
    };
    Object.assign(documents, { data: { canPreview: true, canIssue: true, issueDate: "2026-10-12", expiryDate: "2026-11-11", documents: [] } });
    workflow.data = {
      status: "APPROVED", createdAt: "2026-10-06T09:00:00Z", completedAt: "2026-10-07T09:00:00Z",
      steps: [step("DEAL_DESK", 11, { status: "APPROVED", actedByEmail: "arjun@wso2.com", actedAt: "2026-10-07T09:00:00Z" })],
    };
    deskLens([note({})]);
    show({ ...approvedV.quote, versions: [{ versionNumber: 1, status: "APPROVED", tcv: "6480.00", submittedAt: null, updatedAt: approvedV.version.updatedAt }] } as unknown as QuoteView, approvedV);

    const orderForm = screen.getByRole("region", { name: "Order Form" });
    const approval = screen.getByRole("region", { name: "Approval" });
    expect(orderForm.compareDocumentPosition(approval) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole("complementary", { name: "Deal Desk approval notes" })).toBeNull();
    await user.click(within(approval).getByRole("button", { name: "Approval notes (1)" }));
    expect(screen.getByRole("complementary", { name: "Deal Desk approval notes" })).toHaveTextContent("18% discount");
  });

  it("gives someone with several roles on the quote a tab per role, opening on the one whose turn it is", async () => {
    const user = userEvent.setup();
    me.data.approverRoles = ["DEAL_DESK", "CFO"];
    workflow.data = {
      status: "IN_PROGRESS", createdAt: "2026-10-06T09:00:00Z", completedAt: null,
      steps: [
        step("DEAL_DESK", 11, { status: "APPROVED", actedByEmail: "arjun@wso2.com", actedAt: "2026-11-03T09:00:00Z" }),
        step("CFO", 12, { status: "PENDING", canAct: true }),
      ],
    };
    review.data = {
      lenses: [
        { role: "DEAL_DESK", roleLabel: "Deal Desk", notes: [note({})] },
        { role: "CFO", roleLabel: "CFO", notes: [note({ key: "PAYMENT_TERMS", rule: "PAYMENT_TERMS", lineNumber: 0, target: "paymentTerms", roles: [], reasons: ["Net 60 payment terms"] })] },
      ],
    };
    show({ ...submitted.quote, actions: [] }, allMapped);
    // One card holds it all: the roles, the decision or how it stands, the notes.
    const card = screen.getByRole("region", { name: "Approval" });
    const tabs = within(card).getByRole("tablist", { name: "Your roles on this quote" });
    expect(within(card).getByRole("complementary", { name: "CFO approval notes" })).toBeInTheDocument();
    expect(within(tabs).getByRole("tab", { name: /CFO/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("region", { name: "Your decision as CFO" })).toBeInTheDocument();
    expect(screen.getByRole("complementary", { name: "CFO approval notes" })).toHaveTextContent("Net 60 payment terms");

    // Deal Desk already approved: its status, and its notes as they are.
    await user.click(within(tabs).getByRole("tab", { name: /Deal Desk/ }));
    expect(screen.getByRole("region", { name: "Deal Desk approval: Approved" })).toHaveTextContent("By arjun@wso2.com");
    expect(screen.getByRole("article", { name: "18% discount" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Your decision as CFO" })).toBeNull();
  });

  // D211: the AI review has a tab of its own, for Deal Desk.
  it("gives Deal Desk Lens a tab and one line in the approval card, and shows a finding's place in the quote", async () => {
    const user = userEvent.setup();
    const scroll = vi.fn();
    const rects = vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
    const scrollBefore = HTMLElement.prototype.scrollIntoView;
    HTMLElement.prototype.scrollIntoView = function (this: HTMLElement) {
      scroll(this.dataset.noteTarget);
    };
    try {
      workflow.data = { status: "IN_PROGRESS", createdAt: "2026-10-06T09:00:00Z", completedAt: null, steps: [step("DEAL_DESK", 11, { status: "PENDING", canAct: true })] };
      deskLens([]);
      review.data = { ...(review.data as Review), dealDeskLens: true };
      show({ ...submitted.quote, actions: [] }, allMapped);
      const sections = within(screen.getByRole("tablist", { name: "Quote sections" }));
      expect(sections.getAllByRole("tab").map((t) => t.textContent?.replace(/ \(.*/, ""))).toEqual(["Quote", "Deal Desk Lens", "Approvals", "Versions", "History"]);

      await user.click(within(screen.getByRole("region", { name: "Approval" })).getByRole("button", { name: /Deal Desk Lens/ }));
      expect(sections.getByRole("tab", { name: "Deal Desk Lens" })).toHaveAttribute("aria-selected", "true");
      await user.click(screen.getByRole("button", { name: "No commercial reason" }));
      expect(sections.getByRole("tab", { name: "Quote" })).toHaveAttribute("aria-selected", "true");
      expect(scroll).toHaveBeenCalledWith("justification");
    } finally {
      rects.mockRestore();
      HTMLElement.prototype.scrollIntoView = scrollBefore;
    }
  });

  it("keeps the quote and Approve when Deal Desk Lens crashes, on both its places", async () => {
    const user = userEvent.setup();
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const good = dealReview.data;
    try {
      dealReview.data = { ...good, findings: null as never };
      workflow.data = { status: "IN_PROGRESS", createdAt: "2026-10-06T09:00:00Z", completedAt: null, steps: [step("DEAL_DESK", 11, { status: "PENDING", canAct: true })] };
      deskLens([]);
      review.data = { ...(review.data as Review), dealDeskLens: true };
      show({ ...submitted.quote, actions: [] }, allMapped);
      expect(screen.getByText(/Deal Desk Lens couldn't be shown/)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Approve/ })).toBeEnabled();

      await user.click(screen.getByRole("tab", { name: "Deal Desk Lens" }));
      expect(screen.getByText(/Deal Desk Lens couldn't be shown/)).toBeInTheDocument();
      await user.click(screen.getByRole("tab", { name: "Quote" }));
      expect(screen.getByRole("button", { name: /Approve/ })).toBeEnabled();
    } finally {
      dealReview.data = good;
      logged.mockRestore();
    }
  });

  it("has no Deal Desk Lens tab for anyone else, and sends its address to the quote", () => {
    deskLens([]);
    showAt("/sales/quickquote/quotes/7/lens", { ...submitted.quote, actions: [] }, allMapped);
    expect(screen.queryByRole("tab", { name: "Deal Desk Lens" })).toBeNull();
    expect(screen.getByRole("tab", { name: "Quote" })).toHaveAttribute("aria-selected", "true");
  });

  it("says in the notes panel that a standard quote needs only Deal Desk", () => {
    workflow.data = { status: "IN_PROGRESS", createdAt: "2026-10-06T09:00:00Z", completedAt: null, steps: [step("DEAL_DESK", 11, { status: "PENDING", canAct: true })] };
    deskLens([]);
    show({ ...submitted.quote, actions: [] }, allMapped);
    expect(screen.getByRole("complementary", { name: "Deal Desk approval notes" })).toHaveTextContent(
      "Standard quote. No approval rules apply, so your approval is the only one needed.",
    );
    expect(within(screen.getByRole("region", { name: "Your decision as Deal Desk" })).getByRole("button", { name: "Approve" })).toBeEnabled();
  });

  // D139: the AM's special terms, in place, for Deal Desk to check and maybe override.
  it("puts the AM's special terms in the quote for Deal Desk to review, without holding Approve", () => {
    workflow.data = { status: "IN_PROGRESS", createdAt: "2026-10-06T09:00:00Z", completedAt: null, steps: [step("DEAL_DESK", 11, { status: "PENDING", canAct: true })] };
    deskLens([note({ key: "SPECIAL_TERMS", rule: "SPECIAL_TERMS", lineNumber: 0, target: "specialTerms", roles: ["Legal"],
      reasons: ["The quote includes special terms", "The AM added special terms. Check them, override if needed"] })]);
    show({ ...submitted.quote, actions: [] }, withSpecialTerms);
    expect(screen.getByRole("region", { name: /^Special terms/ })).toHaveTextContent("Override special terms");
    const card = screen.getByRole("article", { name: "Special terms from the AM" });
    expect(card).toHaveTextContent("Check them, override if needed");
    const bar = screen.getByRole("region", { name: "Your decision as Deal Desk" });
    expect(within(bar).getByRole("button", { name: "Approve" })).toBeEnabled();
  });

  // D204: only Legal, while their step is the acting one, gets Edit and Add
  // special terms; an all-standard quote still shows them.
  describe("Legal's editing", () => {
    const allStandard: DraftResponse = {
      ...withSpecialTerms,
      version: {
        ...withSpecialTerms.version,
        specialTerms: { enabled: false, text: null },
        legal: { ...withSpecialTerms.version.legal!, specialTerms: null, amSpecialTerms: null },
      },
    };
    const legalLens = () => {
      review.data = { lenses: [{ role: "LEGAL", roleLabel: "Legal", notes: [] }] };
    };
    const editing = () => ({
      edit: screen.queryByRole("button", { name: "Edit" }),
      add: screen.queryByRole("button", { name: "Add special terms" }),
    });

    it("offers Legal Edit and Add special terms on an all-standard quote while Legal can act", () => {
      workflow.data = { status: "IN_PROGRESS", createdAt: "2026-10-06T09:00:00Z", completedAt: null,
        steps: [step("LEGAL", 21, { roleLabel: "Legal", status: "PENDING", canAct: true })] };
      legalLens();
      show({ ...submitted.quote, actions: [] }, allStandard);
      expect(editing().edit).toBeInTheDocument();
      expect(editing().add).toBeInTheDocument();
    });

    it("offers nothing to edit when Legal can't act yet", () => {
      workflow.data = { status: "IN_PROGRESS", createdAt: "2026-10-06T09:00:00Z", completedAt: null,
        steps: [step("DEAL_DESK", 11, { status: "PENDING", canAct: true }), step("LEGAL", 21, { roleLabel: "Legal", status: "WAITING", canAct: false })] };
      legalLens();
      show({ ...submitted.quote, actions: [] }, allStandard);
      expect(editing()).toEqual({ edit: null, add: null });
    });

    it("offers nothing to edit under another role's lens", () => {
      workflow.data = { status: "IN_PROGRESS", createdAt: "2026-10-06T09:00:00Z", completedAt: null,
        steps: [step("DEAL_DESK", 11, { status: "PENDING", canAct: true })] };
      deskLens([]);
      show({ ...submitted.quote, actions: [] }, allStandard);
      expect(editing()).toEqual({ edit: null, add: null });
    });
  });

  // D120 on the Quote tab: Deal Desk, having approved, may step in for an away approver.
  it("offers Deal Desk Approve on behalf in the approval card once it has approved", () => {
    workflow.data = {
      status: "IN_PROGRESS", createdAt: "2026-10-06T09:00:00Z", completedAt: null,
      steps: [
        step("DEAL_DESK", 11, { status: "APPROVED", actedByEmail: "arjun@wso2.com", actedAt: "2026-11-03T09:00:00Z" }),
        step("REGIONAL_DIRECTOR", 12, { roleLabel: "Regional Director · NA", status: "PENDING", canApproveOnBehalf: true }),
        step("CFO", 13, { status: "PENDING" }),
      ],
    };
    deskLens([note({})]);
    show({ ...submitted.quote, actions: [] }, allMapped);
    const card = screen.getByRole("region", { name: "Approval" });
    const stepIn = within(card).getByRole("region", { name: "Approve on behalf" });
    const rows = within(stepIn).getAllByRole("listitem");
    expect(rows).toHaveLength(1); // not the CFO
    expect(rows[0]).toHaveTextContent("Regional Director · NA");
    expect(within(stepIn).getByRole("button", { name: "Approve on behalf…" })).toBeInTheDocument();
  });

  // D130: "Recall as Deal Desk" on the board opens the quote with its Recall confirmation, once.
  it("opens the confirmation the board asked for, with a Deal Desk back link", async () => {
    const user = userEvent.setup();
    showAt("/sales/quickquote/quotes/5/quote?from=desk&do=recall", { ...submitted.quote, actions: ["RECALL"] }, submitted);
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent(/Recall version 1\?/);
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull(); // once, not again
    expect(screen.getByRole("link", { name: /Deal Desk/ })).toHaveAttribute("href", "/sales/quickquote/desk");
  });
});
