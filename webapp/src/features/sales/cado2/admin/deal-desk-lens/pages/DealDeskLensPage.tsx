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
import { Alert, FormControlLabel, Skeleton, Stack, Switch, Typography } from "@wso2/oxygen-ui";
import { ScanSearchIcon } from "@wso2/oxygen-ui-icons-react";
import ErrorNotice from "@components/error-notice/ErrorNotice";
import { useCado2Toast } from "@features/sales/cado2/components/toast/toastContext";
import PageHeader from "@features/sales/cado2/components/page-header/PageHeader";
import SectionCard from "@features/sales/cado2/components/section-card/SectionCard";
import { changedText } from "@features/sales/cado2/quotes/form/draftForm";
import { useDealDeskLensSetting, useSaveDealDeskLensSetting } from "../api/useDealDeskLensSetting";

/**
 * QuickQuote Admin → Deal Desk Lens (D213): whether the AI review agent
 * reviews submitted quotes and makes the quarterly report. It applies at
 * once. An environment without the agent says so, and can still turn it on.
 */
export default function DealDeskLensPage(): JSX.Element {
  const setting = useDealDeskLensSetting();
  const save = useSaveDealDeskLensSetting();
  const notify = useCado2Toast();

  return (
    <Stack spacing={3} sx={{ maxWidth: 900 }}>
      <PageHeader title="Deal Desk Lens" />
      <SectionCard title="AI Reviews for Deal Desk" icon={<ScanSearchIcon size={16} />}>
        {setting.error ? (
          <ErrorNotice error={setting.error} onRetry={() => void setting.refetch()} retrying={setting.isFetching}>
            Couldn&apos;t load the Deal Desk Lens setting.
          </ErrorNotice>
        ) : setting.isPending ? (
          <Skeleton variant="rounded" height={120} aria-label="Loading the Deal Desk Lens setting" />
        ) : (
          <Stack spacing={1.5}>
            {!setting.data.configured ? (
              <Alert severity="warning">
                Deal Desk Lens isn&apos;t set up in this environment, so nothing is reviewed, whatever the switch says. The
                QuickQuote backend needs its address.
              </Alert>
            ) : null}
            <FormControlLabel
              control={
                <Switch
                  checked={setting.data.enabled}
                  disabled={save.isPending}
                  onChange={(_, on) =>
                    save.mutate(on, { onSuccess: () => notify(on ? "Deal Desk Lens turned on" : "Deal Desk Lens turned off") })
                  }
                />
              }
              label={
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  Use Deal Desk Lens
                </Typography>
              }
            />
            <Typography variant="body2" color="text.secondary">
              When on, AI reviews each submitted quote for Deal Desk, and reports every quarter on why quotes were returned.
              When off, no new reviews or reports are made. Deal Desk can still see earlier ones.
            </Typography>
            {save.error ? <ErrorNotice error={save.error}>Couldn&apos;t change Deal Desk Lens.</ErrorNotice> : null}
            {setting.data.updatedByEmail && setting.data.updatedAt ? (
              <Typography variant="caption" color="text.secondary">
                Last changed {changedText(setting.data.updatedAt, setting.data.updatedByEmail)}
              </Typography>
            ) : null}
          </Stack>
        )}
      </SectionCard>
    </Stack>
  );
}
