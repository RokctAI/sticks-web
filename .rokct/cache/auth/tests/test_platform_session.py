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
"""Queue item 273: a web sign-in at the one site's platform address, run by node.

    python3 -m unittest discover -s auth/nextjs/tests -v
"""

import os
import re
import shutil
import subprocess
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
AUTH_GROUP = os.path.join(HERE, os.pardir, "templates", "app", "(auth)")


class TestPlatformAddressSession(unittest.TestCase):
    """Queue item 273: a sign-in at the one site's platform address gives the
    hub's web panel the platform's own session."""

    def test_the_session_under_node(self):
        node = shutil.which("node")
        self.assertIsNotNone(node, "node (22.6+) is needed to run the sign-in")
        suite = "platform-session.test.mts"
        with tempfile.TemporaryDirectory() as tmp:
            for name in os.listdir(AUTH_GROUP):
                if name.endswith(".ts"):
                    shutil.copy(os.path.join(AUTH_GROUP, name), os.path.join(tmp, name))
            shutil.copy(os.path.join(HERE, suite), os.path.join(tmp, suite))
            run = subprocess.run(
                [node, "--experimental-strip-types", "--no-warnings", "--test", suite],
                capture_output=True, text=True, timeout=120, cwd=tmp,
            )
        self.assertEqual(run.returncode, 0, run.stdout + run.stderr)
        self.assertRegex(run.stdout, re.compile(r"^# pass 6$", re.M), run.stdout)


if __name__ == "__main__":
    unittest.main()
