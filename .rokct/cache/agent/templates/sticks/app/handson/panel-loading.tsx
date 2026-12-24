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

// What a signed-in page shows the moment it is pressed, while its own content
// is on the way: the shape of a page, shimmering. ./panel-frame.tsx draws it.
// Not a Next `loading.tsx`: that sends "200, all fine" before a page can say
// that it isn't there (a customer at the platform's own pages).

export function PanelLoading() {
  return (
    <div className="work panel-loading" role="status" aria-busy="true">
      <div className="shimmer panel-loading-head" />
      <div className="shimmer panel-loading-body" />
    </div>
  );
}
