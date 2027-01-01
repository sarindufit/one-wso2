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

import { useState, type JSX } from "react";
import { Button, Typography } from "@wso2/oxygen-ui";
import { CheckIcon, CopyIcon } from "@wso2/oxygen-ui-icons-react";

/** A note to return the quote with. Deal Desk copies it, changes it, and returns the quote themselves. */
export default function DraftReturnNote({ text }: { readonly text: string }): JSX.Element {
  const [copied, setCopied] = useState<"" | "yes" | "failed">("");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("yes");
      window.setTimeout(() => setCopied(""), 2000);
    } catch {
      setCopied("failed");
    }
  };
  return (
    <>
      <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 700 }}>
        Draft return note
      </Typography>
      <Typography variant="body2" color="text.secondary">
        Copy it and change it as you like. Nothing is sent from here.
      </Typography>
      <Typography variant="body2" sx={{ my: 2, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>
        {text}
      </Typography>
      <Button variant="contained" startIcon={copied === "yes" ? <CheckIcon size={16} /> : <CopyIcon size={16} />} onClick={() => void copy()}>
        {copied === "yes" ? "Copied" : "Copy note"}
      </Button>
      {copied === "failed" ? (
        <Typography variant="body2" color="error" role="alert" sx={{ mt: 1 }}>
          Couldn&apos;t copy. Select the note and copy it.
        </Typography>
      ) : null}
    </>
  );
}
