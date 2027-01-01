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

import { Component, type ErrorInfo, type ReactNode } from "react";
import { Alert } from "@wso2/oxygen-ui";

/**
 * Keeps a crash in Deal Desk Lens to its own part of the quote page. Without
 * it, the page's own boundary would take the quote, Approve and Return away too.
 */
export default class LensBoundary extends Component<{ readonly children: ReactNode }, { readonly failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error("Deal Desk Lens crashed while rendering", error, info.componentStack);
  }

  render(): ReactNode {
    return this.state.failed ? (
      <Alert severity="warning">Deal Desk Lens couldn&apos;t be shown. The rest of the quote works as usual.</Alert>
    ) : (
      this.props.children
    );
  }
}
