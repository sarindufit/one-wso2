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
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DealDeskLensPage from "./DealDeskLensPage";

const setting = { data: undefined as unknown, error: null as unknown, isPending: false, isFetching: false, refetch: vi.fn() };
const save = { mutate: vi.fn(), isPending: false, error: null as unknown };
vi.mock("../api/useDealDeskLensSetting", () => ({
  useDealDeskLensSetting: () => setting,
  useSaveDealDeskLensSetting: () => save,
}));

const toggle = () => screen.getByRole("switch", { name: "Use Deal Desk Lens" });

describe("DealDeskLensPage (D213)", () => {
  beforeEach(() => save.mutate.mockReset());

  it("turns it on, and off again", async () => {
    const user = userEvent.setup();
    setting.data = { enabled: false, configured: true, updatedByEmail: null, updatedAt: null };
    const { unmount } = render(<DealDeskLensPage />);
    expect(toggle()).not.toBeChecked();
    expect(screen.queryByRole("alert")).toBeNull();
    await user.click(toggle());
    expect(save.mutate).toHaveBeenCalledWith(true, expect.anything());
    unmount();

    setting.data = { enabled: true, configured: true, updatedByEmail: "admin@wso2.com", updatedAt: "2026-10-15T10:00:00Z" };
    render(<DealDeskLensPage />);
    expect(screen.getByText("Last changed 15 Oct 2026 · admin@wso2.com")).toBeInTheDocument();
    await user.click(toggle());
    expect(save.mutate).toHaveBeenLastCalledWith(false, expect.anything());
  });

  it("warns where it isn't set up, and can still be switched", () => {
    setting.data = { enabled: true, configured: false, updatedByEmail: null, updatedAt: null };
    render(<DealDeskLensPage />);
    expect(screen.getByRole("alert")).toHaveTextContent("isn't set up in this environment");
    expect(toggle()).toBeEnabled();
  });
});
