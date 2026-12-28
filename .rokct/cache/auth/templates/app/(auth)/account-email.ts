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

// Capital and small letters count as the same in an email address, and
// spaces around it count for nothing (queue item 341, built by Claude Duet).
// The server signs a person in however they type it (core
// pulsar/account_email.py) and keeps the account under its own name. The
// pages ask the server for "my" records by the session's email, so the
// session carries the account's own email, not the letters just typed.
//
// Pure: no imports, so the node suite runs it staged on its own.

/** An email trimmed and in small letters. Anything else (a phone number) comes back trimmed. */
export function cleanEmail(typed: unknown): string {
  const value = typeof typed === "string" ? typed.trim() : "";
  return value.includes("@") ? value.toLowerCase() : value;
}

/**
 * The email of the account the server signed in: the one its reply gives,
 * when that is the address typed in any letters, or when the reply is what
 * says who signed in (`trustReply`, after a two-factor code).
 */
export function accountEmail(typed: unknown, reply: unknown, trustReply = false): string {
  const own = typeof reply === "string" ? reply : "";
  if (own && (trustReply || cleanEmail(own) === cleanEmail(typed))) return own;
  return cleanEmail(typed);
}
