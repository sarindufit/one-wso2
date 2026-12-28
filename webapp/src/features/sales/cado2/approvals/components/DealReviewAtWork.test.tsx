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
import { act, render, screen } from "@testing-library/react";
import type { DealReviewStep } from "@features/sales/cado2/approvals/api/useDealReview";
import DealReviewAtWork from "./DealReviewAtWork";

const quote: DealReviewStep = { step: "QUOTE", text: "Reading the quote", detail: "2 products, 12 months" };
const texts: DealReviewStep = { step: "TEXTS", text: "Reading the justification", detail: "" };
const similar: DealReviewStep = { step: "SIMILAR", text: "Looking up similar deals for API Manager", detail: "8 found, usually 12%" };
const onDone = vi.fn();
const view = (steps: DealReviewStep[], finished = false) => <DealReviewAtWork steps={steps} finished={finished} onDone={onDone} />;
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const place = (name: string) => screen.getByText(name).closest("[data-state]");

describe("Deal Desk Lens at work", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    onDone.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it("plays the recorded steps in turn, and lights up only what was read", () => {
    const { rerender } = render(view([]));
    expect(screen.getByRole("status")).toHaveTextContent("Starting the review");
    rerender(view([quote, texts]));
    pass(0);
    expect(screen.getByRole("status")).toHaveTextContent("Reading the quote");
    expect(place("This quote")).toHaveAttribute("data-state", "active");
    expect(screen.queryByText("2 products, 12 months")).toBeNull();
    pass(900);
    expect(screen.getByText("2 products, 12 months")).toBeInTheDocument();
    // The AI reads for as long as it needs.
    pass(20_000);
    expect(screen.getByRole("status")).toHaveTextContent("Reading the justification");
    rerender(view([quote, texts, similar]));
    pass(900);
    expect(place("Similar deals")).toHaveAttribute("data-state", "active");
    pass(900);
    expect(screen.getByRole("status")).toHaveTextContent("Weighing up what it found");
    expect(screen.getByText("8 found, usually 12%")).toBeInTheDocument();
    expect(place("Customer history")).toHaveAttribute("data-state", "idle");
    expect(onDone).not.toHaveBeenCalled();
  });

  it("plays what is left, writes it up, then shows the review", () => {
    render(view([quote, similar], true));
    pass(0);
    pass(450);
    expect(screen.getByRole("status")).toHaveTextContent("Looking up similar deals");
    pass(450);
    expect(screen.getByRole("status")).toHaveTextContent("Writing up what needs attention");
    expect(onDone).not.toHaveBeenCalled();
    pass(700);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("ends when nothing was recorded", () => {
    render(view([], true));
    pass(450);
    pass(700);
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
