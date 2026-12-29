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
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { Alert, Button, Skeleton, Stack, Tab, Tabs } from "@wso2/oxygen-ui";
import { useDocumentTitle } from "@hooks/useDocumentTitle";
import { cado2Paths } from "@features/sales/cado2/cado2Paths";
import { useDeskLens, useReturnsReports } from "../api/useReturnsReports";
import DeskHeader from "../components/DeskHeader";
import ReturnsReports from "../components/ReturnsReports";
import DeskBoardPage from "./DeskBoardPage";

type DeskTab = "board" | "lens";

/** Deal Desk's page: the board and, where Deal Desk Lens is on, its reports. */
export default function DeskPage({ tab }: { readonly tab: DeskTab }): JSX.Element {
  return tab === "lens" ? <LensTab /> : <BoardTab />;
}

/** The board never waits for Deal Desk Lens, or fails with it. */
function BoardTab(): JSX.Element {
  const lens = useDeskLens();
  return <DeskBoardPage tabs={lens.data?.enabled ? <DeskTabs tab="board" /> : null} />;
}

function LensTab(): JSX.Element {
  useDocumentTitle("Deal Desk Lens");
  const [params] = useSearchParams();
  const quarter = params.get("quarter") ?? "";
  const reports = useReturnsReports(quarter);
  if (reports.data && !reports.data.enabled) return <Navigate to={cado2Paths.desk} replace />;
  return (
    <Stack spacing={2.5} sx={{ minWidth: 0 }}>
      <DeskHeader />
      <DeskTabs tab="lens" />
      {reports.data ? (
        <ReturnsReports data={reports.data} quarter={quarter} failed={reports.isError} />
      ) : reports.error ? (
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => void reports.refetch()}>Try again</Button>}>
          The reports couldn&apos;t be loaded.
        </Alert>
      ) : (
        <Skeleton variant="rounded" height={240} />
      )}
    </Stack>
  );
}

function DeskTabs({ tab }: { readonly tab: DeskTab }): JSX.Element {
  const navigate = useNavigate();
  return (
    <Tabs
      value={tab}
      onChange={(_, v: DeskTab) => navigate(v === "lens" ? cado2Paths.deskLens() : cado2Paths.desk)}
      aria-label="Deal Desk views"
      sx={{ borderBottom: 1, borderColor: "divider" }}
    >
      <Tab value="board" label="Board" />
      <Tab value="lens" label="Deal Desk Lens" />
    </Tabs>
  );
}
