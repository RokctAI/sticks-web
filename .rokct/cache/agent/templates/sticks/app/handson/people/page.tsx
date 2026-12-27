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

// /handson/people: who can sign in to the business (./people.ts).

import { Suspense } from "react";

import { tx } from "@/app/lib/i18n/phrases";

import { getPanel } from "../person";
import { WorkHead, WorkLoading, WorkNone } from "../work/parts";
import { REFUSALS } from "../work/result";
import { readPeople } from "./people";
import { PeopleView } from "./people-view";

async function People() {
  const got = await readPeople();
  if (typeof got === "string") {
    return (
      <>
        <WorkHead title={tx("People")} />
        <WorkNone words={got === "closed" ? "Only the owner of a business manages its people." : REFUSALS[got]} />
      </>
    );
  }
  return <PeopleView {...got} />;
}

export default async function Page() {
  await getPanel(); // signed in, or on to the sign-in page
  return (
    <div className="work people">
      <Suspense
        fallback={
          <>
            <WorkHead title={tx("People")} />
            <WorkLoading list />
          </>
        }
      >
        <People />
      </Suspense>
    </div>
  );
}
