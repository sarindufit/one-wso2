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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import type { DealReviewStep } from "@features/sales/cado2/approvals/api/useDealReview";
import DealReviewAtWork from "./DealReviewAtWork";

const quote: DealReviewStep = { step: "QUOTE", text: "Reading the quote", detail: "2 products, 12 months" };
const texts: DealReviewStep = { step: "TEXTS", text: "Reading the justification", detail: "" };
const similar: DealReviewStep = { step: "SIMILAR", text: "Looking up similar deals for API Manager", detail: "8 found, usually 12%" };
const onDone = vi.fn();
const customer: DealReviewStep = { step: "CUSTOMER", text: "Looking up this customer's earlier deals", detail: "None yet" };
const view = (steps: DealReviewStep[], finished = false, incomplete = false) => (
  <DealReviewAtWork steps={steps} finished={finished} incomplete={incomplete} onDone={onDone} />
);
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const place = (name: string) => within(screen.getByRole("list")).getByText(name).closest("[data-state]");

describe("Deal Desk Lens at work", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    onDone.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it("lists every step from the start, and plays the recorded ones in turn", () => {
    const { rerender } = render(view([]));
    expect(screen.getByRole("status")).toHaveTextContent("Starting the review");
    expect(screen.getAllByRole("listitem").map((l) => l.textContent)).toEqual([
      "Reading the quote", "Comparing with Salesforce", "Finding similar deals", "Reading the justification and terms",
      "Checking customer history", "Checking what was asked last time", "Writing the summary",
    ]);
    rerender(view([quote, texts]));
    pass(0);
    expect(screen.getByRole("status")).toHaveTextContent("Reading the quote");
    expect(place("Reading the quote")).toHaveAttribute("data-state", "active");
    expect(screen.queryByText("2 products, 12 months")).toBeNull();
    pass(900);
    expect(screen.getByText("2 products, 12 months")).toBeInTheDocument();
    // The AI reads for as long as it needs.
    pass(20_000);
    expect(screen.getByRole("status")).toHaveTextContent("Reading the justification");
    rerender(view([quote, texts, similar]));
    pass(900);
    expect(screen.getByRole("status")).toHaveTextContent("Looking up similar deals for API Manager");
    expect(place("Reading the justification and terms")).toHaveAttribute("data-state", "active"); // never back up the list
    expect(place("Finding similar deals")).toHaveAttribute("data-state", "seen");
    pass(900);
    expect(screen.getByRole("status")).toHaveTextContent("Weighing up what it found");
    expect(screen.getByText("8 found, usually 12%")).toBeInTheDocument();
    expect(place("Checking customer history")).toHaveAttribute("data-state", "idle");
    expect(onDone).not.toHaveBeenCalled();
  });

  it("plays what is left, writes it up, then shows the review", () => {
    render(view([quote, similar], true));
    pass(0);
    pass(450);
    expect(screen.getByRole("status")).toHaveTextContent("Looking up similar deals");
    pass(450);
    expect(screen.getByRole("status")).toHaveTextContent("Writing the summary");
    expect(onDone).not.toHaveBeenCalled();
    pass(700);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it.each([[false, "Not needed"], [true, "Not done"]])("says at the end which steps it didn't take (without the AI: %s)", (incomplete, text) => {
    render(view([quote, customer], true, incomplete));
    pass(0);
    pass(450);
    expect(screen.queryByText(text)).toBeNull(); // it may still come to them
    pass(450);
    expect(place("Checking customer history")).toHaveTextContent("None yet");
    expect(place("Checking what was asked last time")).toHaveTextContent(text);
    expect(place("Writing the summary")).toHaveAttribute("data-state", "active");
  });

  it("ends when nothing was recorded", () => {
    render(view([], true));
    pass(450);
    pass(700);
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
