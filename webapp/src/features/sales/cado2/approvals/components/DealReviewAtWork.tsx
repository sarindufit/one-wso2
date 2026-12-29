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
import { alpha, Box, Typography, useTheme } from "@wso2/oxygen-ui";

/** One thing a run did; `detail` is what came of it. */
export interface AtWorkStep {
  readonly step: string;
  readonly text: string;
  readonly detail: string;
}
type Place = string;
/** What the agent works on: a step's code and its label. */
export type AtWorkPlaces = readonly (readonly [Place, string])[];
const LEFT: AtWorkPlaces = [
  ["QUOTE", "This quote"],
  ["SALESFORCE", "Salesforce"],
  ["TEXTS", "Justification and terms"],
];
const RIGHT: AtWorkPlaces = [
  ["SIMILAR", "Similar deals"],
  ["CUSTOMER", "Customer history"],
  ["RETURNS", "Earlier returns"],
];

/** How long each step stays lit: the rule checks take milliseconds. Shorter once the review is ready. */
const STEP_MS = 900;
const CATCH_UP_MS = 450;
const WRITING_MS = 700;

const nothingLeft = () => {};

const stillWhenAsked = { "@media (prefers-reduced-motion: reduce)": { animation: "none", transition: "none" } };

/**
 * Deal Desk Lens at work: the agent in the middle, joined to what it reads.
 * It plays the steps the backend recorded, one after another, so a place
 * lights up only if the agent really went there.
 */
export default function DealReviewAtWork({
  steps,
  finished = false,
  onDone = nothingLeft,
  left = LEFT,
  right = RIGHT,
  note = "You can keep working on the quote. The review carries on.",
  live = false,
}: {
  readonly steps: readonly AtWorkStep[];
  /** The review is ready: play what is left, then call onDone. */
  readonly finished?: boolean;
  readonly onDone?: () => void;
  readonly left?: AtWorkPlaces;
  readonly right?: AtWorkPlaces;
  readonly note?: string;
  /** A step lasts as long as its work, so it stays lit, with its detail, until the next one. */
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
      <Typography role="status" variant="h6" component="p" sx={{ textAlign: "center", minHeight: 32 }}>
        {headline}
      </Typography>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0,1fr) 20px 72px 20px minmax(0,1fr)", md: "minmax(0,1fr) 64px 168px 64px minmax(0,1fr)" },
          alignItems: "center",
          my: 3,
        }}
      >
        <Places places={left} state={state} detail={(p) => seen.get(p) ?? ""} />
        <Wires places={left} state={state} />
        <Agent />
        <Wires places={right} state={state} mirrored />
        <Places places={right} state={state} detail={(p) => seen.get(p) ?? ""} />
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ textAlign: "center" }}>
        {note}
      </Typography>
    </Box>
  );
}

type State = "active" | "seen" | "idle";

function Places({
  places,
  state,
  detail,
}: {
  readonly places: AtWorkPlaces;
  readonly state: (p: Place) => State;
  readonly detail: (p: Place) => string;
}): JSX.Element {
  return (
    // Rows of one height, so the wires meet each place at its middle.
    <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gridAutoRows: "1fr", height: "100%" }}>
      {places.map(([p, label]) => {
        const s = state(p);
        return (
          <Box component="li" key={p} sx={{ py: 0.75, display: "grid" }}>
            <Box
              data-state={s}
              sx={(theme) => ({
                border: 1,
                borderColor: s === "active" ? "primary.main" : "divider",
                bgcolor: s === "active" ? alpha(theme.palette.primary.main, 0.1) : "background.paper",
                opacity: s === "idle" ? 0.6 : 1,
                borderRadius: 1.5,
                px: { xs: 1, md: 1.75 },
                py: 1,
                transition: "background-color .3s, border-color .3s, opacity .3s",
                ...stillWhenAsked,
              })}
            >
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {label}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", minHeight: 20 }}>
                {detail(p)}
              </Typography>
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}

/** Lines from the places to the agent; the active one moves towards it. */
function Wires({
  places,
  state,
  mirrored = false,
}: {
  readonly places: AtWorkPlaces;
  readonly state: (p: Place) => State;
  readonly mirrored?: boolean;
}): JSX.Element {
  const { palette } = useTheme();
  return (
    <Box
      component="svg"
      aria-hidden
      viewBox={`0 0 100 ${places.length * 100}`}
      preserveAspectRatio="none"
      sx={{
        width: "100%",
        height: "100%",
        transform: mirrored ? "scaleX(-1)" : undefined,
        "@keyframes dealReviewFlow": { to: { strokeDashoffset: -14 } },
        "& path[data-state='active']": { animation: "dealReviewFlow .7s linear infinite", ...stillWhenAsked },
      }}
    >
      {places.map(([p], i) => {
        const s = state(p);
        return (
          <path
            key={p}
            data-state={s}
            d={`M0 ${50 + i * 100}C50 ${50 + i * 100} 50 ${places.length * 50} 100 ${places.length * 50}`}
            fill="none"
            stroke={s === "idle" ? palette.divider : palette.primary.main}
            strokeOpacity={s === "seen" ? 0.45 : 1}
            strokeWidth={s === "active" ? 3 : 2}
            strokeDasharray={s === "active" ? "3 11" : undefined}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        );
      })}
    </Box>
  );
}

/** The agent: a lens that looks around while it works. */
function Agent(): JSX.Element {
  const { palette } = useTheme();
  const main = palette.primary.main;
  return (
    <Box sx={{ aspectRatio: "1", borderRadius: "50%", bgcolor: alpha(main, 0.1), display: "grid", placeItems: "center" }}>
      <Box
        component="svg"
        aria-hidden
        viewBox="0 0 100 100"
        fill="none"
        stroke={main}
        strokeLinecap="round"
        sx={{
          width: "64%",
          "@keyframes dealReviewTurn": { to: { transform: "rotate(360deg)" } },
          "@keyframes dealReviewLook": { "0%, 100%": { transform: "translateX(-5px)" }, "50%": { transform: "translateX(5px)" } },
          "& .ring": { transformOrigin: "50px 50px", animation: "dealReviewTurn 2.4s linear infinite", ...stillWhenAsked },
          "& .eye": { animation: "dealReviewLook 3.2s ease-in-out infinite", ...stillWhenAsked },
        }}
      >
        <circle cx="50" cy="50" r="46" strokeWidth="3" strokeOpacity=".2" />
        <path className="ring" d="M50 4a46 46 0 0 1 46 46" strokeWidth="3" />
        <circle cx="46" cy="45" r="21" strokeWidth="5" />
        <path d="M62 61 76 75" strokeWidth="8" />
        <circle className="eye" cx="46" cy="45" r="7" fill={main} stroke="none" />
      </Box>
    </Box>
  );
}
