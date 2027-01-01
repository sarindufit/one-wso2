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

import type { JSX } from "react";
import { Alert } from "@wso2/oxygen-ui";
import type { LensUnavailableReason } from "@features/sales/cado2/approvals/api/useDealReview";

/** Deal Desk Lens isn't at work (D213), and what that means here. */
export default function LensUnavailable({
  reason,
  children,
}: {
  readonly reason: LensUnavailableReason;
  /** What it means for what is on the screen. */
  readonly children: string;
}): JSX.Element {
  return (
    <Alert severity="info">
      {reason === "NOT_SET_UP" ? "Deal Desk Lens isn't set up yet. Ask an Admin." : "Deal Desk Lens is turned off."} {children}
    </Alert>
  );
}
