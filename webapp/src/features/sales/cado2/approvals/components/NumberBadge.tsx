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
import { alpha, Box } from "@wso2/oxygen-ui";

/** A number in a tinted circle: which finding or issue something is about. */
export default function NumberBadge({ children, label }: { readonly children: number; readonly label?: string }): JSX.Element {
  return (
    <Box
      component="span"
      aria-label={label}
      role={label ? "img" : undefined}
      sx={(theme) => ({
        width: 26,
        height: 26,
        flexShrink: 0,
        borderRadius: "50%",
        display: "grid",
        placeItems: "center",
        fontSize: 13,
        fontWeight: 700,
        color: "primary.main",
        bgcolor: alpha(theme.palette.primary.main, 0.1),
      })}
    >
      {children}
    </Box>
  );
}
