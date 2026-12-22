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

"""usesticks.com's panel (/handson, the Sticks block; Ray 2026-12-22).

Every file is installed and imports only what the block installs, requires or
depends on; the menu file holds the marker the SDKs' own manifests aim at and
no page of its own; every word has its Afrikaans; and the menu's rules hold
under node (tests/panel-menu.test.mts).

Stdlib only. Run: python3 agent/nextjs/tests/test_sticks_panel.py
"""

import json
import os
import re
import shutil
import subprocess
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
SDK_ROOT = os.path.abspath(os.path.join(HERE, os.pardir))
STICKS = os.path.join(SDK_ROOT, "templates", "sticks")
PANEL = os.path.join(STICKS, "app", "handson")
LOGIN = os.path.join(STICKS, "app", "(auth)", "login", "login-view.tsx")
IMPORT_RE = re.compile(r'(?:from\s+|import\s+|import\()"([^"]+)"')
SDK_ACCESS = '''export type SdkList = readonly string[] | "*" | null | undefined;
const OWNER: Record<string, string> = { "/handson/all/crm": "crm", "/handson/all/accounting": "erp" };
export const routeAllowed = (sdks: SdkList, url: string) => {
  const owner = Object.entries(OWNER).find(([route]) => url.startsWith(route))?.[1];
  return !owner || sdks == null || sdks === "*" || sdks.includes(owner);
};
'''


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def block():
    return json.loads(read(os.path.join(SDK_ROOT, "manifest.json")))["app_type"]["sticks"]


class TestSticksPanel(unittest.TestCase):
    def test_imports_are_installed_required_or_packages(self):
        known = {os.path.splitext(e["to"])[0] for e in block()["installs"]}
        known |= {os.path.splitext(r)[0] for r in block()["requires"]}
        known.add("components/custom/hub/hub-theme")  # installed with its folder
        packages = set(block()["dependencies"]) | {"react", "next"}
        for path in [LOGIN, *(os.path.join(PANEL, n) for n in os.listdir(PANEL))]:
            for spec in (s.removesuffix(".css") for s in IMPORT_RE.findall(read(path))):
                if spec.startswith("@/"):
                    self.assertIn(spec[2:], known, path)
                elif spec.startswith("./"):
                    self.assertIn("app/handson/" + spec[2:], known, path)
                else:
                    self.assertIn(spec.split("/")[0] if not spec.startswith("@") else spec, packages, path)

    def test_the_menu_file_is_where_the_sdks_put_their_line(self):
        menu = read(os.path.join(PANEL, "sidebar-client.tsx"))
        self.assertEqual(menu.count("// @rokct-sdk-nav-start"), 1)
        self.assertNotIn("href:", menu)
        self.assertNotIn("use client", menu)

    def test_only_the_layout_and_home_read_the_session_and_only_the_visible_pages_leave_the_server(self):
        self.assertIn('import "server-only"', read(os.path.join(PANEL, "person.ts")))
        self.assertNotIn("sidebar-client", read(os.path.join(PANEL, "panel-frame.tsx")))

    def test_every_word_has_its_afrikaans(self):
        book = json.loads(read(os.path.join(STICKS, "app/lib/i18n/sdk/sticks.json")))["af"]["__phrases"]
        for name in ("page.tsx", "panel-frame.tsx"):
            for call in re.findall(r"tx\(([^()]*)\)", read(os.path.join(PANEL, name))):
                for phrase in re.findall(r'"([^"]+)"', call):
                    self.assertIn(phrase, book)
        self.assertIn("Home", book)

    def test_the_pages_wear_the_sticks_theme_and_have_no_colours_of_their_own(self):
        css = read(os.path.join(PANEL, "panel.css"))
        # A hex colour, rgb() or hsl() with numbers, or components/ui's bare "40 23% 95%". A size such as 250% 100% is no colour.
        colour = r"#[0-9A-Fa-f]{3,8}\b|rgba?\(|hsla?\(\s*[\d.]|[\d.]+(?:deg)?\s+[\d.]+%\s+[\d.]+%"
        for one in ("#fff", "rgb(0 0 0)", "rgba(0,0,0,.2)", "hsl(40 23% 95%)", "--card:40 23% 95%", "--card:40.5 23.1% 95%"):
            self.assertRegex(one, colour)
        self.assertNotRegex(css.split("*/", 1)[1], colour)
        frame = read(os.path.join(PANEL, "panel-frame.tsx"))
        self.assertIn('import "@/components/custom/sticks-theme.css";', frame)
        self.assertIn('className="panel sticks-theme ', frame)

    def test_the_menu_rules_under_node(self):
        node = shutil.which("node")
        self.assertIsNotNone(node, "node (22.6+) runs the panel suite")
        with tempfile.TemporaryDirectory() as tmp:
            menu = read(os.path.join(PANEL, "menu.ts")).replace("@/components/custom/nav/sdk-access", "./sdk-access.ts")
            for name, text in (("menu.ts", menu), ("sdk-access.ts", SDK_ACCESS)):
                with open(os.path.join(tmp, name), "w", encoding="utf-8") as f:
                    f.write(text)
            shutil.copy(os.path.join(HERE, "panel-menu.test.mts"), tmp)
            run = subprocess.run(
                [node, "--experimental-strip-types", "--no-warnings", "--test", os.path.join(tmp, "panel-menu.test.mts")],
                capture_output=True, text=True, timeout=120, cwd=tmp,
            )
        self.assertEqual(run.returncode, 0, run.stdout + run.stderr)
        self.assertRegex(run.stdout, re.compile(r"^# pass 5$", re.M))


if __name__ == "__main__":
    unittest.main()
