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

import { useState, type JSX, type ReactNode } from "react";
import { Link as RouterLink, useNavigate } from "react-router";
import { Alert, Box, Button, ButtonBase, Chip, Link, Paper, Skeleton, Stack, Typography } from "@wso2/oxygen-ui";
import { CheckIcon, CopyIcon } from "@wso2/oxygen-ui-icons-react";
import { cado2Paths } from "@features/sales/cado2/cado2Paths";
import DealReviewAtWork, { type AtWorkPlaces } from "@features/sales/cado2/approvals/components/DealReviewAtWork";
import LensUnavailable from "@features/sales/cado2/approvals/components/LensUnavailable";
import NumberBadge from "@features/sales/cado2/approvals/components/NumberBadge";
import { roleLabel } from "@features/sales/cado2/approvals/model/approvalText";
import { formatDateTime } from "@features/sales/cado2/quotes/form/draftForm";
import {
  useRunReturnsReport,
  type ReturnsAdvice,
  type ReturnsIssue,
  type ReturnsReport,
  type ReturnsReportItem,
  type ReturnsReports as Reports,
  type ReturnsReportStatus,
} from "../api/useReturnsReports";
import { adviceText, periodLabel, quarterLabel, reportText, returns } from "../utils/returnsReport";

const PLACES: AtWorkPlaces = [
  ["RETURNED", "Finding the returned quotes"],
  ["REASONS", "Reading what approvers wrote"],
  ["ISSUES", "Looking for common issues"],
  ["ADVICE", "Writing the summary and advice"],
];

const STATUS: Record<ReturnsReportStatus, { label: string; color: string }> = {
  READY: { label: "Ready", color: "success.main" },
  RUNNING: { label: "Running", color: "primary.main" },
  FAILED: { label: "Failed", color: "error.main" },
};

/**
 * Why quotes were returned, a report per finished quarter: the list with each
 * one's status on the left, the chosen report beside it. They are made on
 * their own; only a failed one offers "Run it now".
 */
export default function ReturnsReports({
  data,
  quarter,
  failed,
}: {
  readonly data: Reports;
  /** The one asked for; "" for the latest that is ready. */
  readonly quarter: string;
  /** The last request didn't succeed. */
  readonly failed: boolean;
}): JSX.Element {
  const navigate = useNavigate();
  const run = useRunReturnsReport();
  const selected = quarter || data.shown?.quarter;
  const shown = data.shown?.quarter === selected ? data.shown : null;
  const start = (q: string) => {
    run.mutate(q);
    void navigate(cado2Paths.deskLens(q));
  };
  return (
    <>
      <div>
        <Stack direction="row" spacing={1} alignItems="center">
          <Typography variant="h5" component="h2" sx={{ fontWeight: 700 }}>
            Why quotes were returned
          </Typography>
          <Chip size="small" variant="outlined" label="Beta" />
        </Stack>
        <Typography variant="body2" color="text.secondary">
          Deal Desk Lens reads the approvers&apos; reasons every quarter. It can be wrong: check the quotes.
        </Typography>
      </div>
      {data.unavailable ? (
        <LensUnavailable reason={data.unavailable}>
          {data.reports.length ? "No new reports are made. Earlier ones are below." : "No reports are made."}
        </LensUnavailable>
      ) : null}
      {run.error ? <Alert severity="error">The report couldn&apos;t be started. {run.error.message}</Alert> : null}
      {data.reports.length === 0 ? (
        data.unavailable ? null : (
          <Card>
            <Typography>There is no report yet. The first is made when a quarter with submitted quotes has ended.</Typography>
          </Card>
        )
      ) : (
        <Box sx={{ display: "grid", gap: 2.5, alignItems: "start", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "270px minmax(0,1fr)" } }}>
          <Paper component="nav" aria-label="Reports" variant="outlined" sx={{ borderRadius: 2, p: 1.25, pt: 2 }}>
            <Typography variant="h6" component="h3" sx={{ fontWeight: 700, px: 1.25, pb: 1 }}>
              Reports
            </Typography>
            <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
              {data.reports.map((r) => (
                <ListItem
                  key={r.quarter}
                  item={r}
                  selected={r.quarter === selected}
                  starting={run.isPending}
                  onRun={data.unavailable ? undefined : () => start(r.quarter)}
                />
              ))}
            </Box>
          </Paper>
          <Stack spacing={2.5} sx={{ minWidth: 0 }}>
            {shown ? (
              <Body key={shown.quarter} report={shown} canRun={!data.unavailable} />
            ) : failed ? (
              <Alert severity="error">This report couldn&apos;t be loaded.</Alert>
            ) : (
              <Skeleton variant="rounded" height={240} />
            )}
          </Stack>
        </Box>
      )}
    </>
  );
}

function ListItem({
  item,
  selected,
  starting,
  onRun,
}: {
  readonly item: ReturnsReportItem;
  readonly selected: boolean;
  readonly starting: boolean;
  /** Absent while Deal Desk Lens isn't at work. */
  readonly onRun?: () => void;
}): JSX.Element {
  const status = STATUS[item.status];
  const name = quarterLabel(item.quarter);
  return (
    <Box component="li" sx={{ borderRadius: 1.5, bgcolor: selected ? "action.selected" : undefined }}>
      <ButtonBase
        component={RouterLink}
        to={cado2Paths.deskLens(item.quarter)}
        aria-current={selected ? "page" : undefined}
        sx={{ width: "100%", p: 1.25, borderRadius: 1.5, display: "block", textAlign: "left" }}
      >
        <Stack component="span" direction="row" justifyContent="space-between" alignItems="center">
          <Typography component="span" sx={{ fontWeight: 600, color: selected ? "primary.main" : undefined }}>
            {name}
          </Typography>
          <Stack component="span" direction="row" spacing={0.75} alignItems="center">
            <Box component="span" aria-hidden sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: status.color }} />
            <Typography component="span" variant="body2" sx={{ fontWeight: 600, color: item.status === "READY" ? undefined : status.color }}>
              {status.label}
            </Typography>
          </Stack>
        </Stack>
        <Typography component="span" variant="body2" color="text.secondary" sx={{ display: "block" }}>
          {periodLabel(item)}
          {item.returned === null ? "" : ` · ${item.returned} returned`}
        </Typography>
      </ButtonBase>
      {item.status === "FAILED" && onRun ? (
        <Box sx={{ px: 1.25, pb: 1.25 }}>
          <Button fullWidth size="small" variant="outlined" aria-label={`Run the ${name} report now`} disabled={starting} onClick={onRun}>
            Run it now
          </Button>
        </Box>
      ) : null}
    </Box>
  );
}

function Body({ report: r, canRun }: { readonly report: ReturnsReport; readonly canRun: boolean }): JSX.Element {
  const name = quarterLabel(r.quarter);
  if (r.status === "RUNNING") {
    return (
      <Card label={`The ${name} report is being made`}>
        {/* A new try starts from the beginning. */}
        <DealReviewAtWork
          key={r.progress[0]?.step === "WAITING" ? "waiting" : "running"}
          steps={r.progress}
          places={PLACES}
          live
          note="You can leave this page. The report will be here when it is ready."
        />
      </Card>
    );
  }
  if (r.status === "FAILED") {
    return (
      <Card label={`The ${name} report failed`}>
        <Typography variant="h6" component="h3" role="status" sx={{ fontWeight: 700 }}>
          The {name} report couldn&apos;t be created
        </Typography>
        <Typography sx={{ mt: 1 }}>
          {r.runBy ? `${r.runBy} ran it` : "It ran automatically"} on {formatDateTime(r.startedAt)} and it failed, as did 3 retries.
          {canRun ? " Use Run it now in the list. Once it succeeds, it can't be run again." : ""}
        </Typography>
      </Card>
    );
  }
  return (
    <>
      <Card label="Summary" title="Summary" action={<CopyButton label="Copy report" text={() => reportText(r)} />}>
        <Stack direction="row" spacing={2.5} alignItems="flex-start">
          <Typography component="p" aria-label={returns(r.returned ?? 0)} sx={{ fontSize: 40, fontWeight: 700, lineHeight: 1 }}>
            {r.returned}
          </Typography>
          <div>
            <Typography variant="body2" color="text.secondary">
              returned, and {r.submitted} submitted.
              {r.previous ? ` ${quarterLabel(r.previous.quarter)}: ${r.previous.returned} returned, ${r.previous.submitted} submitted.` : ""}
            </Typography>
            <Typography sx={{ mt: 0.75, maxWidth: "75ch" }}>{r.returned === 0 ? "No quote was returned in this quarter." : r.summary}</Typography>
          </div>
        </Stack>
      </Card>
      {r.returned ? <Issues report={r} /> : null}
      {r.tell.length || r.train.length ? (
        <Card
          label="Advice for account managers"
          title="Advice for account managers"
          subtitle="The AI's suggestions. The number is the issue each one is about."
          action={<CopyButton label="Copy advice" text={() => adviceText(r)} />}
        >
          <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "minmax(0,1fr)", lg: "repeat(2, minmax(0,1fr))" } }}>
            <Advice title="Tell account managers" list={r.tell} />
            <Advice title="Add to their training" list={r.train} />
          </Box>
        </Card>
      ) : null}
      {r.finishedAt ? (
        <Typography variant="body2" color="text.secondary">
          {r.runBy ? `Run by ${r.runBy}` : "Created automatically"} on {formatDateTime(r.finishedAt)}
        </Typography>
      ) : null}
    </>
  );
}

function Issues({ report: r }: { readonly report: ReturnsReport }): JSX.Element {
  const [open, setOpen] = useState(0);
  const most = r.issues[0]?.count ?? 1;
  return (
    <Card label="Common issues" title="Common issues" subtitle={r.issues.length ? "Click one to see the quotes behind it" : undefined}>
      {r.issues.length ? (
        <Box component="ol" sx={{ listStyle: "none", m: 0, p: 0, borderBottom: 1, borderColor: "divider" }}>
          {r.issues.map((x, i) => (
            <Issue key={x.title} number={i + 1} issue={x} share={x.count / most} open={open === i} onToggle={() => setOpen(open === i ? -1 : i)} />
          ))}
        </Box>
      ) : (
        <Typography>The returns had nothing in common.</Typography>
      )}
      {r.issues.length ? (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1.75 }}>
          {r.other ? `${returns(r.other)} ${r.other === 1 ? "fits" : "fit"} none of these. ` : ""}A return can be under more than one issue.
        </Typography>
      ) : null}
      {r.notRead ? (
        <Typography variant="body2" color="text.secondary">
          {returns(r.notRead)} {r.notRead === 1 ? "wasn't" : "weren't"} sent to the AI, because a name in the reason couldn&apos;t be hidden.
        </Typography>
      ) : null}
    </Card>
  );
}

const FIRST = 3;

function Issue({
  number,
  issue: x,
  share,
  open,
  onToggle,
}: {
  readonly number: number;
  readonly issue: ReturnsIssue;
  readonly share: number;
  readonly open: boolean;
  readonly onToggle: () => void;
}): JSX.Element {
  const [all, setAll] = useState(false);
  const listed = all ? x.returns : x.returns.slice(0, FIRST);
  const more = x.count - listed.length;
  return (
    <Box component="li" sx={{ borderTop: 1, borderColor: "divider" }}>
      <ButtonBase
        onClick={onToggle}
        aria-expanded={open}
        aria-label={`${x.title}, ${returns(x.count)}`}
        sx={{ width: "100%", py: 1.75, display: "grid", gridTemplateColumns: "26px minmax(0,1fr) auto", columnGap: 1.75, rowGap: 0.75, alignItems: "center", textAlign: "left" }}
      >
        <NumberBadge>{number}</NumberBadge>
        <Typography component="span" sx={{ fontWeight: 600 }}>
          {x.title}
        </Typography>
        <Typography component="span" variant="body2" color="text.secondary" sx={{ minWidth: 76, textAlign: "right" }}>
          <Box component="strong" sx={{ fontSize: 17, color: "text.primary" }}>
            {x.count}
          </Box>{" "}
          {x.count === 1 ? "return" : "returns"}
        </Typography>
        <Box component="span" aria-hidden sx={{ gridColumn: "2 / -1", height: 8, borderRadius: 1, bgcolor: "action.selected", overflow: "hidden" }}>
          <Box component="span" sx={{ display: "block", height: "100%", borderRadius: 1, bgcolor: "primary.main", width: `${share * 100}%` }} />
        </Box>
      </ButtonBase>
      {open ? (
        <Stack spacing={1.75} sx={{ pl: { xs: 0, sm: 5 }, pb: 2 }}>
          {listed.map((q) => (
            <div key={`${q.quoteId}-${q.versionNumber}`}>
              <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
                “{q.reason}”
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {/* In a new tab, so the report stays open. */}
                <Link component={RouterLink} to={cado2Paths.quote(q.quoteId, "quote", false, q.versionNumber)} target="_blank" rel="noopener" underline="always" sx={{ fontWeight: 600 }}>
                  {q.quoteNumber || `Quote ${q.quoteId}`} v{q.versionNumber}
                </Link>{" "}
                · {q.accountName} · returned by {roleLabel(q.role)}
              </Typography>
            </div>
          ))}
          {more > 0 ? (
            all || x.returns.length <= FIRST ? (
              <Typography variant="body2" color="text.secondary">
                and {more} more
              </Typography>
            ) : (
              <Button size="small" sx={{ alignSelf: "flex-start" }} onClick={() => setAll(true)}>
                Show {x.returns.length - FIRST} more
              </Button>
            )
          ) : null}
        </Stack>
      ) : null}
    </Box>
  );
}

function Advice({ title, list }: { readonly title: string; readonly list: readonly ReturnsAdvice[] }): JSX.Element | null {
  if (!list.length) return null;
  return (
    <div>
      <Typography variant="body2" component="h4" sx={{ fontWeight: 700 }}>
        {title}
      </Typography>
      <Stack component="ul" spacing={1.5} sx={{ listStyle: "none", m: 0, mt: 1, p: 0 }}>
        {list.map((a) => (
          <Stack component="li" key={`${a.issue}-${a.text}`} direction="row" spacing={1.5}>
            <NumberBadge label={`Issue ${a.issue}`}>{a.issue}</NumberBadge>
            <Typography variant="body2" sx={{ pt: 0.375, overflowWrap: "anywhere" }}>
              {a.text}
            </Typography>
          </Stack>
        ))}
      </Stack>
    </div>
  );
}

function CopyButton({ label, text }: { readonly label: string; readonly text: () => string }): JSX.Element {
  const [copied, setCopied] = useState<"" | "yes" | "failed">("");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text());
      setCopied("yes");
      window.setTimeout(() => setCopied(""), 2000);
    } catch {
      setCopied("failed");
    }
  };
  return (
    <Button size="small" variant="outlined" startIcon={copied === "yes" ? <CheckIcon size={16} /> : <CopyIcon size={16} />} onClick={() => void copy()} sx={{ flexShrink: 0 }}>
      {copied === "yes" ? "Copied" : copied === "failed" ? "Couldn't copy" : label}
    </Button>
  );
}

function Card({
  label,
  title,
  subtitle,
  action,
  children,
}: {
  readonly label?: string;
  readonly title?: string;
  readonly subtitle?: string;
  readonly action?: ReactNode;
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <Paper variant="outlined" component={label ? "section" : "div"} aria-label={label} sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 2, minWidth: 0 }}>
      {title ? (
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" flexWrap="wrap" gap={1.5} sx={{ mb: 1.75 }}>
          <div>
            <Typography variant="h6" component="h3" sx={{ fontWeight: 700 }}>
              {title}
            </Typography>
            {subtitle ? (
              <Typography variant="body2" color="text.secondary">
                {subtitle}
              </Typography>
            ) : null}
          </div>
          {action}
        </Stack>
      ) : null}
      {children}
    </Paper>
  );
}
