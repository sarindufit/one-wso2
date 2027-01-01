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
import { Box, Stack, Typography } from "@wso2/oxygen-ui";
import { CheckIcon, CircleQuestionMarkIcon, XIcon } from "@wso2/oxygen-ui-icons-react";
import type { DealReviewReturn } from "@features/sales/cado2/approvals/api/useDealReview";

const GROUPS = [
  { outcome: "NOT_ADDRESSED", label: "Not addressed", color: "error.main", Icon: XIcon },
  { outcome: "UNSURE", label: "Not sure, please check", color: "warning.main", Icon: CircleQuestionMarkIcon },
  { outcome: "ADDRESSED", label: "Addressed", color: "success.main", Icon: CheckIcon },
] as const;

/** On a resubmission: what the last return note asked for, and what came of it. */
export default function ReturnNoteCheck({ check: c, versionNumber }: { readonly check: DealReviewReturn; readonly versionNumber: number }): JSX.Element {
  return (
    <>
      <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 700 }}>
        {c.roleLabel}&apos;s return note, compared with version {versionNumber}
      </Typography>
      {c.points.length ? null : (
        <>
          <Typography variant="body2" color="text.secondary">
            The AI didn&apos;t compare them, so here are both.
          </Typography>
          <Typography variant="body2" sx={{ mt: 1.5, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>
            {c.note}
          </Typography>
        </>
      )}
      {GROUPS.map(({ outcome, label, color, Icon }) => {
        const points = c.points.filter((p) => p.outcome === outcome);
        return points.length ? (
          <Group key={outcome} label={label}>
            {points.map((p) => (
              <Stack component="li" key={p.asked} direction="row" spacing={1.25} sx={{ py: 0.75 }}>
                <Box sx={{ color, pt: 0.25, flexShrink: 0 }}>
                  <Icon size={16} aria-hidden />
                </Box>
                <Box sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {p.asked}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {p.detail}
                  </Typography>
                </Box>
              </Stack>
            ))}
          </Group>
        ) : null;
      })}
      {c.changes.length ? (
        <Group label={c.points.length ? "Other changes, not in the note" : "What changed"}>
          {c.changes.map((t) => (
            <Typography component="li" key={t} variant="body2" color="text.secondary" sx={{ py: 0.25, overflowWrap: "anywhere" }}>
              {t}
            </Typography>
          ))}
        </Group>
      ) : c.points.length ? null : (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          Nothing in the quote changed.
        </Typography>
      )}
    </>
  );
}

function Group({ label, children }: { readonly label: string; readonly children: JSX.Element[] }): JSX.Element {
  return (
    <Box sx={{ mt: 2 }}>
      <Typography variant="body2" component="h4" sx={{ fontWeight: 700 }}>
        {label}
      </Typography>
      <Box component="ul" aria-label={label} sx={{ listStyle: "none", m: 0, p: 0 }}>
        {children}
      </Box>
    </Box>
  );
}
