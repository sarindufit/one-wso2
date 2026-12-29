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
/** What the agent works on, in the usual order: a step's code and its label. */
export type AtWorkPlaces = readonly (readonly [Place, string])[];
const PLACES: AtWorkPlaces = [
  ["QUOTE", "This quote"],
  ["SALESFORCE", "Salesforce"],
  ["SIMILAR", "Similar deals"],
  ["TEXTS", "Justification and terms"],
  ["CUSTOMER", "Customer history"],
  ["RETURNS", "Earlier returns"],
];

/** How long each step stays lit: the rule checks take milliseconds. Shorter once the review is ready. */
const STEP_MS = 900;
const CATCH_UP_MS = 450;
const WRITING_MS = 700;

const nothingLeft = () => {};

/**
 * Deal Desk Lens at work: the step it is on, and a small list of what it
 * reads. It plays the steps the backend recorded, one after another, so a
 * place is ticked only if the agent really went there.
 */
export default function DealReviewAtWork({
  steps,
  finished = false,
  onDone = nothingLeft,
  places = PLACES,
  note = "You can keep working on the quote. The review carries on.",
  live = false,
}: {
  readonly steps: readonly AtWorkStep[];
  /** The review is ready: play what is left, then call onDone. */
  readonly finished?: boolean;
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
  const active = thinking || writing ? null : (now?.step ?? null);
  const headline = writing ? "Writing up what needs attention" : thinking ? "Weighing up what it found" : (now?.text ?? "Starting the review");
  const seen = new Map(steps.slice(0, active && !live ? at : at + 1).map((s) => [s.step, s.detail]));
  const state = (p: Place) => (p === active ? "active" : seen.has(p) ? "seen" : "idle");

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
      <Box
        component="ul"
        sx={{ listStyle: "none", m: 0, mt: 2, p: 0, display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(2, minmax(0,1fr))" }, columnGap: 4, rowGap: 1 }}
      >
        {places.map(([p, label]) => {
          const s = state(p);
          return (
            <Box
              component="li"
              key={p}
              data-state={s}
              sx={{ display: "grid", gridTemplateColumns: "18px auto minmax(0,1fr)", gap: 1, alignItems: "center", color: s === "idle" ? "text.secondary" : "text.primary" }}
            >
              <Mark state={s} />
              <Typography variant="body2" component="span" sx={{ fontWeight: s === "active" ? 600 : 400 }}>
                {label}
              </Typography>
              <Typography variant="caption" component="span" color="text.secondary" sx={{ textAlign: "right" }}>
                {seen.get(p) ?? ""}
              </Typography>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}

type State = "active" | "seen" | "idle";

/** A tick for what was read, a turning arc for what is being read, a dot for the rest. */
function Mark({ state }: { readonly state: State }): JSX.Element {
  return (
    <Box component="span" aria-hidden sx={{ width: 18, height: 18, display: "grid", placeItems: "center", color: "primary.main" }}>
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
