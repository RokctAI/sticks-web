# Copyright (c) 2026 ROKCT INTELLIGENCE (PTY) LTD
#
# This program is free software: you can redistribute it and/or modify
# it under the terms of the GNU Affero General Public License as published
# by the Free Software Foundation, version 3.
#
# This program is distributed in the hope that it will be useful,
# but WITHOUT ANY WARRANTY; without even the implied warranty of
# MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
# GNU Affero General Public License for more details.
#
# You should have received a copy of the GNU Affero General Public License
# along with this program. If not, see <https://www.gnu.org/licenses/>.
"""Queue item 584: a signed-in person's own keys never reach the browser, run by node.

    python3 -m unittest discover -s auth/nextjs/tests -v
"""

import os
import re
import shutil
import subprocess
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
TEMPLATES = os.path.join(HERE, os.pardir, "templates")
AUTH_GROUP = os.path.join(TEMPLATES, "app", "(auth)")


def read(*parts):
    with open(os.path.join(TEMPLATES, *parts), encoding="utf-8") as f:
        return f.read()


class TestKeysStayOnTheServer(unittest.TestCase):
    def test_the_session_under_node(self):
        self.under_node("session-keys.test.mts", 14)

    def test_a_sign_in_lasts_from_its_last_use(self):
        """Agent queue item 1265: keep-signed-in.ts against a made-up server."""
        self.under_node("keep-signed-in.test.mts", 9)

    def under_node(self, suite, tests):
        node = shutil.which("node")
        self.assertIsNotNone(node, "node (22.6+) is needed to run the session")
        with tempfile.TemporaryDirectory() as tmp:
            for name in os.listdir(AUTH_GROUP):
                if name.endswith(".ts"):
                    shutil.copy(os.path.join(AUTH_GROUP, name), os.path.join(tmp, name))
            shutil.copy(os.path.join(TEMPLATES, "app", "lib", "session.ts"), os.path.join(tmp, "session.ts"))
            shutil.copy(os.path.join(AUTH_GROUP, "api", "auth", "[...nextauth]", "route.ts"), os.path.join(tmp, "route.ts"))
            shutil.copy(os.path.join(HERE, suite), os.path.join(tmp, suite))
            run = subprocess.run(
                [node, "--experimental-strip-types", "--no-warnings", "--test", suite],
                capture_output=True, text=True, timeout=120, cwd=tmp,
            )
        self.assertEqual(run.returncode, 0, run.stdout + run.stderr)
        self.assertRegex(run.stdout, re.compile(rf"^# pass {tests}$", re.M), run.stdout)

    def test_only_the_server_side_seam_reads_the_keys(self):
        """app/lib/session.ts is "server-only"; no other file asks for the session that has them."""
        self.assertIn('import "server-only";', read("app", "lib", "session.ts"))
        users = []
        for folder, _dirs, names in os.walk(TEMPLATES):
            for name in names:
                if name.endswith((".ts", ".tsx")) and "authWithKeys" in read(os.path.relpath(os.path.join(folder, name), TEMPLATES)):
                    users.append(name)
        self.assertEqual(sorted(users), ["auth.ts", "session.ts"])

    def test_the_admin_pages_pass_the_gate(self):
        middleware = read("middleware.ts")
        self.assertIn('"/admin/:path*"', middleware[middleware.index("matcher: ["):])


if __name__ == "__main__":
    unittest.main()
