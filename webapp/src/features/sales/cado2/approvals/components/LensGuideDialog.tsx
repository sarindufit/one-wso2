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
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from "@wso2/oxygen-ui";
import type { DealReviewGuideCheck } from "@features/sales/cado2/approvals/api/useDealReview";

const GROUPS = [
  { source: "CODE", title: "Checked by fixed rules" },
  { source: "AI", title: "Checked by AI" },
] as const;

/**
 * "What does it check?": everything Deal Desk Lens looks at today, so
 * nobody takes it for a check of the whole quote. The list comes from the backend, beside the checks themselves.
 */
export default function LensGuideDialog({
  guide,
  open,
  onClose,
}: {
  readonly guide: readonly DealReviewGuideCheck[];
  readonly open: boolean;
  readonly onClose: () => void;
}): JSX.Element {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="lens-guide-title">
      <DialogTitle id="lens-guide-title">What Deal Desk Lens checks</DialogTitle>
      <DialogContent>
        <Typography variant="body2">It checks only what is listed here. Everything else still needs your review.</Typography>
        {GROUPS.map((g) => (
          <Box component="section" key={g.source} aria-label={g.title} sx={{ mt: 3 }}>
            <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 700 }}>
              {g.title}
            </Typography>
            <Stack component="ul" spacing={1.5} sx={{ listStyle: "none", m: 0, mt: 1, p: 0 }}>
              {guide
                .filter((c) => c.source === g.source)
                .map((c) => (
                  <li key={c.label}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {c.label}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {c.about}
                    </Typography>
                  </li>
                ))}
            </Stack>
          </Box>
        ))}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
