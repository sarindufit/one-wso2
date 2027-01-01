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

import type { ReactNode } from "react";
import { expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useWriteLegalTerms, useWriteSpecialTerms } from "@features/sales/cado2/quotes/api/useQuoteApi";
import { useDealReview } from "./useDealReview";

const lens = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@features/sales/cado2/api/cado2Basis", () => ({
  useCado2Basis: () => ({ getToken: async () => "token", ready: true, key: (...parts: unknown[]) => ["cado2", "user-1", ...parts] }),
}));
vi.mock("@features/sales/cado2/api/cado2Http", () => ({ cado2Send: async () => ({}) }));
vi.mock("@api/http", async (actual) => ({ ...(await actual<typeof import("@api/http")>()), authedGet: lens.get }));

it("saving the special or legal terms doesn't wait for Deal Desk Lens", async () => {
  lens.get.mockResolvedValueOnce({ status: "DONE", findings: [] });
  const client = new QueryClient();
  const wrapper = ({ children }: { readonly children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const { result } = renderHook(() => ({ review: useDealReview(5, 2), special: useWriteSpecialTerms(5, 2), legal: useWriteLegalTerms(5, 2) }), { wrapper });
  await waitFor(() => expect(result.current.review.data).toBeDefined());

  lens.get.mockReturnValue(new Promise(() => {})); // never answers again
  await act(async () => {
    await result.current.special.mutateAsync({ specialTerms: "40% on signature" });
    await result.current.legal.mutateAsync({});
  });
  expect(lens.get).toHaveBeenCalledTimes(1);
});
