/*
 * Copyright (c) 2026 ROKCT INTELLIGENCE (PTY) LTD
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, version 3.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

// The frame of usesticks.com's legal pages (/legal, /legal/<id>). The pages are corporate_sdk's; this file stands where
// that SDK's own plain frame stands on other sites (its Sticks block leaves it out), with this site's header and foot.

import type { ReactNode } from "react";

import { FundingFrame } from "@/components/custom/landing/funding";

export interface LegalFrameProps {
  /** The published documents. The foot names the two that every visitor looks for, so they aren't needed here. */
  terms: readonly unknown[];
  indexLink?: boolean;
  children: ReactNode;
}

export function LegalFrame({ children }: LegalFrameProps) {
  return (
    <FundingFrame>
      <div className="legal">{children}</div>
    </FundingFrame>
  );
}

export default LegalFrame;
