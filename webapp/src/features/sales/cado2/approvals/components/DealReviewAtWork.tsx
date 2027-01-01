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

import { useEffect, useState, type JSX } from "react";
import { Box, Stack, Typography } from "@wso2/oxygen-ui";
import { CheckIcon } from "@wso2/oxygen-ui-icons-react";

/** One thing a run did; `detail` is what came of it. */
export interface AtWorkStep {
  readonly step: string;
  readonly text: string;
  readonly detail: string;
}
type Place = string;
/** The steps in order: a recorded step's code and its name in the list. */
export type AtWorkPlaces = readonly (readonly [Place, string])[];
const PLACES: AtWorkPlaces = [
  ["QUOTE", "Reading the quote"],
  ["SALESFORCE", "Comparing with Salesforce"],
  ["SIMILAR", "Finding similar deals"],
  ["TEXTS", "Reading the justification and terms"],
  ["CUSTOMER", "Checking customer history"],
  ["RETURNS", "Checking what was asked last time"],
  ["SUMMARY", "Writing the summary"],
];

/** How long each step stays lit: the rule checks take milliseconds. Shorter once the review is ready. */
const STEP_MS = 900;
const CATCH_UP_MS = 450;
const WRITING_MS = 700;

const nothingLeft = () => {};

/**
 * Deal Desk Lens at work: every step in one list, from the start. It plays the
 * steps the backend recorded, one after another, so a step is ticked only if
 * it was really done. A later lookup of something already ticked shows in the
 * headline: the list only moves forward.
 */
export default function DealReviewAtWork({
  steps,
  finished = false,
  incomplete = false,
  onDone = nothingLeft,
  places = PLACES,
  note = "You can keep working on the quote. The review carries on.",
  live = false,
}: {
  readonly steps: readonly AtWorkStep[];
  /** The review is ready: play what is left, then call onDone. */
  readonly finished?: boolean;
  /** It ended without the AI, so a step that wasn't done was missed, not unneeded. */
  readonly incomplete?: boolean;
  readonly onDone?: () => void;
  readonly places?: AtWorkPlaces;
  readonly note?: string;
  /** A step lasts as long as its work, so it stays the current one, with its detail, until the next one. */
  readonly live?: boolean;
}): JSX.Element {
  // The step shown; steps.length is "writing it up".
  const [at, setAt] = useState(-1);
  const [restedAt, setRestedAt] = useState(-1);
  const last = steps.length - 1;
  const writing = finished && at > last;

  useEffect(() => {
    let next: () => void;
    let wait = finished ? CATCH_UP_MS : STEP_MS;
    if (at < last) {
      next = () => setAt(at + 1);
      if (at < 0) wait = 0;
    } else if (finished) {
      next = at > last ? onDone : () => setAt(last + 1);
      if (at > last) wait = WRITING_MS;
    } else {
      next = () => setRestedAt(at);
    }
    const timer = window.setTimeout(next, wait);
    return () => window.clearTimeout(timer);
  }, [at, last, finished, onDone]);

  const now = steps[at];
  // Between lookups the AI is thinking, and nothing is being read.
  const thinking = !live && !writing && at >= 0 && at === last && restedAt === at && now?.step !== "TEXTS";
  const headline = writing ? "Writing the summary" : thinking ? "Weighing up what it found" : (now?.text ?? "Starting the review");
  const shown = steps.slice(0, at + 1);
  const reached = writing ? places.length - 1 : Math.max(-1, ...shown.map((s) => places.findIndex(([p]) => p === s.step)));
  // A step's outcome shows once it is done, and a live one's as it comes.
  const details = new Map((live || thinking || writing ? shown : shown.slice(0, -1)).map((s) => [s.step, s.detail]));
  const done = new Set(shown.map((s) => s.step));
  const state = (p: Place, i: number): State => (i === reached ? "active" : i < reached && done.has(p) ? "seen" : i < reached && writing ? "skipped" : "idle");

  return (
    <Box>
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Lens />
        <div>
          <Typography role="status" variant="h6" component="p">
            {headline}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {note}
          </Typography>
        </div>
      </Stack>
      <Box component="ol" sx={{ listStyle: "none", m: 0, mt: 2, p: 0 }}>
        {places.map(([p, label], i) => {
          const s = state(p, i);
          return (
            <Box
              component="li"
              key={p}
              data-state={s}
              sx={{
                position: "relative",
                display: "grid",
                gridTemplateColumns: { xs: "20px minmax(0,1fr)", sm: "20px minmax(0,1fr) auto" },
                columnGap: 1.5,
                alignItems: "center",
                py: 0.875,
                color: s === "idle" || s === "skipped" ? "text.secondary" : "text.primary",
                // The line from the step before.
                "&:not(:first-of-type)::before": {
                  content: '""',
                  position: "absolute",
                  left: 9,
                  top: -8,
                  height: 16,
                  width: 2,
                  bgcolor: i <= reached ? "primary.main" : "divider",
                },
              }}
            >
              <Mark state={s} />
              <Typography variant="body2" component="span" sx={{ fontWeight: s === "active" ? 600 : 400 }}>
                {label}
              </Typography>
              <Typography variant="caption" component="span" color="text.secondary" sx={{ gridColumn: { xs: 2, sm: 3 }, textAlign: { sm: "right" } }}>
                {s === "skipped" ? (incomplete ? "Not done" : "Not needed") : (details.get(p) ?? "")}
              </Typography>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}

type State = "active" | "seen" | "skipped" | "idle";

/** A tick for a step that is done, a turning arc for the one it is on, a dot for the rest. */
function Mark({ state }: { readonly state: State }): JSX.Element {
  return (
    <Box component="span" aria-hidden sx={{ width: 20, height: 20, display: "grid", placeItems: "center", color: "primary.main" }}>
      {state === "seen" ? (
        <CheckIcon size={16} />
      ) : (
        <Box
          component="span"
          sx={
            state === "active"
              ? {
                  width: 14,
                  height: 14,
                  borderRadius: "50%",
                  border: 2,
                  borderColor: "transparent",
                  borderTopColor: "primary.main",
                  "@keyframes dealReviewTurn": { to: { transform: "rotate(360deg)" } },
                  animation: "dealReviewTurn 1s linear infinite",
                  // Standing still it is a ring, so it still differs from the dot.
                  "@media (prefers-reduced-motion: reduce)": { animation: "none", borderColor: "primary.main" },
                }
              : { width: 5, height: 5, borderRadius: "50%", bgcolor: "text.disabled" }
          }
        />
      )}
    </Box>
  );
}

/** A small lens that looks around while it works. */
function Lens(): JSX.Element {
  return (
    <Box
      component="svg"
      aria-hidden
      viewBox="18 16 66 66"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      sx={{
        width: 28,
        flexShrink: 0,
        color: "primary.main",
        "@keyframes dealReviewLook": { "0%, 100%": { transform: "translateX(-5px)" }, "50%": { transform: "translateX(5px)" } },
        "& .eye": { animation: "dealReviewLook 2.6s ease-in-out infinite", "@media (prefers-reduced-motion: reduce)": { animation: "none" } },
      }}
    >
      <circle cx="46" cy="45" r="21" strokeWidth="7" />
      <path d="M62 61 76 75" strokeWidth="10" />
      <circle className="eye" cx="46" cy="45" r="7" fill="currentColor" stroke="none" />
    </Box>
  );
}
