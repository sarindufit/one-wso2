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

import { useCallback, useState, type JSX, type ReactNode } from "react";
import { Alert, Box, Button, Chip, CircularProgress, Collapse, IconButton, Link, Paper, Stack, TextField, Tooltip, Typography } from "@wso2/oxygen-ui";
import { CheckIcon, CopyIcon, ThumbsDownIcon, ThumbsUpIcon } from "@wso2/oxygen-ui-icons-react";
import {
  reviewInProgress,
  useDealReview,
  useDealReviewFeedback,
  useRunDealReview,
  type DealReview,
  type DealReviewFinding,
  type DealReviewStep,
} from "@features/sales/cado2/approvals/api/useDealReview";
import { questionsText, reviewHeadline, reviewQuestions } from "@features/sales/cado2/approvals/model/dealReview";
import DealReviewAtWork from "@features/sales/cado2/approvals/components/DealReviewAtWork";
import LensUnavailable from "@features/sales/cado2/approvals/components/LensUnavailable";
import NumberBadge from "@features/sales/cado2/approvals/components/NumberBadge";
import { useCado2Toast } from "@features/sales/cado2/components/toast/toastContext";
import { formatDateTime } from "@features/sales/cado2/quotes/form/draftForm";

const NO_STEPS: readonly DealReviewStep[] = [];

/**
 * Deal Desk Lens, the AI review agent, on the quote's own tab for Deal Desk:
 * at work while it runs, then a score, the reasons for every point lost, and
 * the questions to copy. It only informs: nothing here approves, returns or
 * changes the quote.
 */
export default function DealReviewPanel({
  quoteId,
  versionNumber,
  onShow,
}: {
  readonly quoteId: number;
  readonly versionNumber: number;
  /** Takes the reader to a place in the quote. */
  readonly onShow: (target: string) => void;
}): JSX.Element {
  const review = useDealReview(quoteId, versionNumber);
  const run = useRunDealReview(quoteId, versionNumber);
  const r = review.data;
  const inProgress = reviewInProgress(r);
  // Seen running, it plays to its end even when the review is ready sooner.
  const [playing, setPlaying] = useState(false);
  if (inProgress && !playing) setPlaying(true);
  const played = useCallback(() => setPlaying(false), []);

  return (
    <Stack component="section" aria-label="Deal Desk Lens" spacing={2.5}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1.5}>
        <div>
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="h6" component="h2">
              Deal Desk Lens
            </Typography>
            <Chip size="small" variant="outlined" label="Beta" />
          </Stack>
          <Typography variant="body2" color="text.secondary">
            AI review agent. It can be wrong: you decide.
          </Typography>
        </div>
        {r ? (
          <Stack direction="row" spacing={1.5} alignItems="center">
            {r.finishedAt && !playing ? (
              <Typography variant="body2" color="text.secondary">
                Reviewed {formatDateTime(r.finishedAt)}
              </Typography>
            ) : null}
            {playing || r.canRun ? (
              <Button variant="outlined" disabled={playing || run.isPending} onClick={() => run.mutate()}>
                {playing ? "Running" : r.status === "NONE" ? "Run review" : "Run again"}
              </Button>
            ) : null}
          </Stack>
        ) : null}
      </Stack>

      {r?.unavailable && !playing ? (
        <LensUnavailable reason={r.unavailable}>
          {r.status === "NONE" ? "This version hasn't been reviewed." : "This is the review made before."}
        </LensUnavailable>
      ) : null}
      {run.error ? <Alert severity="error">The review couldn&apos;t be started. Try again in a moment.</Alert> : null}
      {review.isPending ? (
        <Box sx={{ display: "flex", justifyContent: "center", p: 4 }}>
          <CircularProgress aria-label="Loading the review" />
        </Box>
      ) : null}
      {!r && review.error ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void review.refetch()}>
              Try again
            </Button>
          }
        >
          The review couldn&apos;t be loaded.
        </Alert>
      ) : null}
      {r && playing ? (
        <Card>
          <DealReviewAtWork steps={r.progress ?? NO_STEPS} finished={!inProgress} onDone={played} />
        </Card>
      ) : r ? (
        <Result review={r} quoteId={quoteId} versionNumber={versionNumber} onShow={onShow} />
      ) : null}
    </Stack>
  );
}

function Card({ children, label }: { readonly children: ReactNode; readonly label?: string }): JSX.Element {
  return (
    <Paper variant="outlined" component={label ? "section" : "div"} aria-label={label} sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 2, minWidth: 0 }}>
      {children}
    </Paper>
  );
}

function Result({
  review: r,
  quoteId,
  versionNumber,
  onShow,
}: {
  readonly review: DealReview;
  readonly quoteId: number;
  readonly versionNumber: number;
  readonly onShow: (target: string) => void;
}): JSX.Element {
  const questions = reviewQuestions(r.findings);
  const missed = r.checks.filter((c) => c.state === "NOT_CHECKED");
  const problem = r.lastRunFailed
    ? "The last run didn't finish, so this is the review before it."
    : r.status === "NONE"
      ? r.unavailable
        ? null // said already
        : "This version hasn't been reviewed."
      : r.status === "FAILED"
        ? "The review stopped before it finished."
        : r.status === "PARTIAL"
          ? "The AI review is unavailable, so only the rule checks ran."
          : null;
  return (
    <>
      {problem ? <Alert severity={r.status === "NONE" ? "info" : "warning"}>{problem}</Alert> : null}
      {r.score !== null ? (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "minmax(0,1fr)", md: questions.length ? "minmax(0,1.7fr) minmax(0,1fr)" : "minmax(0,1fr)" },
            gap: 2.5,
            alignItems: "start",
          }}
        >
          <Card label="Findings">
            <Stack direction="row" spacing={2} alignItems="center">
              <Typography component="p" aria-label={`Score ${r.score} out of 100`} sx={{ fontSize: 40, fontWeight: 700, lineHeight: 1 }}>
                {r.score}
              </Typography>
              <div>
                <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 700, lineHeight: 1.35 }}>
                  {reviewHeadline(r.findings)}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Score out of 100
                </Typography>
              </div>
            </Stack>
            {r.findings.length ? (
              <Box component="ol" sx={{ listStyle: "none", m: 0, mt: 2, p: 0 }}>
                {r.findings.map((f, i) => (
                  <Finding key={f.key} number={i + 1} finding={f} quoteId={quoteId} versionNumber={versionNumber} onShow={onShow} />
                ))}
              </Box>
            ) : null}
            {missed.length ? (
              <Box sx={{ mt: 2, pt: 1.5, borderTop: 1, borderColor: "divider" }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  Couldn&apos;t be checked
                </Typography>
                {missed.map((c) => (
                  <Typography key={c.check} variant="body2" color="text.secondary">
                    {c.label}
                    {c.note ? `: ${c.note}` : ""}
                  </Typography>
                ))}
              </Box>
            ) : null}
          </Card>
          {questions.length ? <Questions questions={questions} /> : null}
        </Box>
      ) : null}
    </>
  );
}

/** The account manager's questions on their own, to paste into an email or a chat. */
function Questions({ questions }: { readonly questions: readonly { number: number; text: string }[] }): JSX.Element {
  const [copied, setCopied] = useState<"" | "yes" | "failed">("");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(questionsText(questions));
      setCopied("yes");
      window.setTimeout(() => setCopied(""), 2000);
    } catch {
      setCopied("failed");
    }
  };
  return (
    <Box sx={{ position: { md: "sticky" }, top: { md: 16 } }}>
      <Card label="Questions for the account manager">
        <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 700 }}>
          Questions for the account manager
        </Typography>
        <Stack component="ul" spacing={1.5} sx={{ listStyle: "none", m: 0, my: 2, p: 0 }}>
          {questions.map((q) => (
            <Stack component="li" key={q.number} direction="row" spacing={1.5}>
              <NumberBadge>{q.number}</NumberBadge>
              <Typography variant="body2" sx={{ pt: 0.375, overflowWrap: "anywhere" }}>
                {q.text}
              </Typography>
            </Stack>
          ))}
        </Stack>
        <Button variant="contained" startIcon={copied === "yes" ? <CheckIcon size={16} /> : <CopyIcon size={16} />} onClick={() => void copy()}>
          {copied === "yes" ? "Copied" : questions.length === 1 ? "Copy question" : "Copy all questions"}
        </Button>
        {copied === "failed" ? (
          <Typography variant="body2" color="error" role="alert" sx={{ mt: 1 }}>
            Couldn&apos;t copy. Select the questions and copy them.
          </Typography>
        ) : null}
      </Card>
    </Box>
  );
}

function Finding({
  number,
  finding: f,
  quoteId,
  versionNumber,
  onShow,
}: {
  readonly number: number;
  readonly finding: DealReviewFinding;
  readonly quoteId: number;
  readonly versionNumber: number;
  readonly onShow: (target: string) => void;
}): JSX.Element {
  const [based, setBased] = useState(false);
  return (
    <Stack component="li" aria-label={f.title} direction="row" spacing={1.75} sx={{ py: 1.75, borderTop: 1, borderColor: "divider" }}>
      <NumberBadge>{number}</NumberBadge>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack direction="row" spacing={1.5} justifyContent="space-between" alignItems="baseline">
          {f.target ? (
            <Tooltip describeChild title="See it in the quote" placement="top-start">
              <Link
                component="button"
                type="button"
                variant="subtitle1"
                color="inherit"
                underline="hover"
                onClick={() => onShow(f.target)}
                sx={{ fontWeight: 600, lineHeight: 1.45, textAlign: "left" }}
              >
                {f.title}
              </Link>
            </Tooltip>
          ) : (
            <Typography variant="subtitle1" component="span" sx={{ fontWeight: 600, lineHeight: 1.45 }}>
              {f.title}
            </Typography>
          )}
          {f.pointsLost ? (
            <Typography variant="body2" aria-label={`${f.pointsLost} points lost`} sx={{ fontWeight: 700, color: "primary.main", whiteSpace: "nowrap" }}>
              −{f.pointsLost}
            </Typography>
          ) : null}
        </Stack>
        {f.usual ? <UsualScale {...f.usual} /> : null}
        <Typography variant="body2" sx={{ mt: 0.5, maxWidth: "72ch", overflowWrap: "anywhere" }}>
          {f.quote ? `“${f.quote}” ` : ""}
          <WithNames text={f.reason} names={f.names ?? []} />
        </Typography>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 0.5 }}>
          <Typography variant="caption" color="text.secondary">
            {f.source === "AI" ? "The AI's view" : "Worked out by a rule"}
            {f.evidence.length ? (
              <>
                {" · "}
                <Link component="button" type="button" variant="caption" color="inherit" onClick={() => setBased((b) => !b)} aria-expanded={based}>
                  Based on
                </Link>
              </>
            ) : null}
          </Typography>
          <Feedback finding={f} quoteId={quoteId} versionNumber={versionNumber} />
        </Stack>
        <Collapse in={based} unmountOnExit>
          <Box component="ul" sx={{ m: 0, pl: 2 }}>
            {f.evidence.map((e) => (
              <Typography component="li" key={e} variant="caption" color="text.secondary" sx={{ display: "list-item", overflowWrap: "anywhere" }}>
                {e}
              </Typography>
            ))}
          </Box>
        </Collapse>
      </Box>
    </Stack>
  );
}

/** A reason with its names in bold. */
function WithNames({ text, names }: { readonly text: string; readonly names: readonly string[] }): JSX.Element {
  // The longest first: "Contoso Ltd" before "Contoso".
  const wanted = names.filter(Boolean).sort((a, b) => b.length - a.length);
  if (!wanted.length) return <>{text}</>;
  const parts = text.split(new RegExp(`(${wanted.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`));
  // Split on one group: every second part is a name.
  return <>{parts.map((p, i) => (i % 2 ? <strong key={i}>{p}</strong> : p))}</>;
}

/** This discount beside what similar deals usually got. The words below it say the same. */
function UsualScale({ low, high, discount }: { readonly low: number; readonly high: number; readonly discount: number }): JSX.Element {
  // Room to the right of the largest, up to 100%.
  const end = Math.min(100, Math.max(discount, high) * 1.3) || 1;
  const at = (n: number) => `${(Math.min(n, end) / end) * 100}%`;
  return (
    <Box aria-hidden sx={{ position: "relative", width: 200, maxWidth: "100%", height: 6, my: 1.25, borderRadius: 3, bgcolor: "action.selected" }}>
      <Box sx={{ position: "absolute", left: at(low), width: `max(4px, calc(${at(high)} - ${at(low)}))`, height: 6, borderRadius: 3, bgcolor: "text.secondary" }} />
      <Box sx={{ position: "absolute", left: at(discount), top: -4, ml: "-7px", width: 14, height: 14, borderRadius: "50%", bgcolor: "primary.main" }} />
    </Box>
  );
}

/** Thumbs up or down; a thumbs down may say why. It never changes the score. */
function Feedback({
  finding: f,
  quoteId,
  versionNumber,
}: {
  readonly finding: DealReviewFinding;
  readonly quoteId: number;
  readonly versionNumber: number;
}): JSX.Element {
  const feedback = useDealReviewFeedback(quoteId, versionNumber);
  const notify = useCado2Toast();
  const [why, setWhy] = useState<string | null>(null);
  const send = (helpful: boolean, comment = "") =>
    feedback.mutate(
      { findingKey: f.key, helpful, comment },
      {
        onSuccess: () => {
          setWhy(helpful || comment ? null : "");
          if (helpful || comment) notify("Thanks for the feedback");
        },
      },
    );
  return (
    <Box sx={{ textAlign: "right" }}>
      {([true, false] as const).map((helpful) => (
        <Tooltip key={String(helpful)} title={helpful ? "Helpful" : "Not helpful"}>
          <IconButton
            size="small"
            aria-label={helpful ? "Helpful" : "Not helpful"}
            aria-pressed={f.helpful === helpful}
            color={f.helpful === helpful ? "primary" : "default"}
            disabled={feedback.isPending}
            onClick={() => send(helpful)}
          >
            {helpful ? <ThumbsUpIcon size={14} /> : <ThumbsDownIcon size={14} />}
          </IconButton>
        </Tooltip>
      ))}
      {feedback.error ? (
        <Typography variant="caption" color="error" role="alert" display="block">
          Couldn&apos;t save. Try again.
        </Typography>
      ) : null}
      {why !== null ? (
        <Stack direction="row" spacing={0.5} sx={{ mt: 0.5 }}>
          <TextField
            size="small"
            placeholder="What was wrong? (optional)"
            value={why}
            onChange={(e) => setWhy(e.target.value)}
            slotProps={{ htmlInput: { "aria-label": "What was wrong?", maxLength: 1000 } }}
          />
          <Button size="small" disabled={!why.trim() || feedback.isPending} onClick={() => send(false, why.trim())} sx={{ textTransform: "none" }}>
            Send
          </Button>
        </Stack>
      ) : null}
    </Box>
  );
}
