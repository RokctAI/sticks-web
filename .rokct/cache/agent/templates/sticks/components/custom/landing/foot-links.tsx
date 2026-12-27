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

// The words at the foot of every page of the site: the blog, the terms, the privacy policy and where to write to us.

import { tx } from "@/app/lib/i18n/phrases";
import { HiddenEmail } from "@/components/custom/hidden-email.client";

import { STICKS_FOOTER, STICKS_FOOTER_LINKS, STICKS_HELP } from "./sticks-landing-config";

export function FootLinks() {
  return (
    <nav className="foot-links" aria-label={tx(STICKS_FOOTER.siteName)}>
      {STICKS_FOOTER_LINKS.map((l) => (
        <a key={l.href} href={l.href}>
          {tx(l.label)}
        </a>
      ))}
      <HiddenEmail {...STICKS_HELP} />
    </nav>
  );
}
