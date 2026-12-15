// Throwaway PROPOSAL (Ray 2026-12-07): usesticks.com redesigned in the WhatsApp ads' style.
// Every section is an ad frame: a flat colour block, one big Montserrat line, one small line, a real Stick.
import 'package:flutter/material.dart';
import 'stick_figure.dart';
import 'stick_looks.dart';
import 'stick_models.dart';
import 'story_ad.dart';

StickLook roleLook(String role, StickGender g, StickProp p) {
  final a = StickLooks.assign(gender: g, roleKey: role, roleLabel: role, team: const [], teamRoles: const []);
  return StickLook(skin: a.skin, skinShade: a.skinShade, clothes: a.clothes, clothesShade: a.clothesShade,
      hair: a.hair, dress: a.dress, glasses: a.glasses, hairStyle: a.hairStyle, prop: p);
}

Widget fig(StickLook l, StickMood m, double h, {bool dark = false}) =>
    SizedBox(height: h, width: h * .72, child: StickFigure(look: l, mood: m, dark: dark));

Widget pill(String t, Color bg, Color fg, double s, {IconData? icon, bool outline = false}) => Container(
      padding: EdgeInsets.symmetric(horizontal: s * 1.1, vertical: s * .6),
      decoration: BoxDecoration(color: outline ? Colors.transparent : bg, borderRadius: BorderRadius.circular(s * 2),
          border: outline ? Border.all(color: fg, width: 2.5) : null),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        if (icon != null) ...[Icon(icon, color: fg, size: s * 1.2), SizedBox(width: s * .5)],
        Text(t, style: head(s, c: fg)),
      ]));

class WebLanding extends StatelessWidget {
  final bool wide;
  const WebLanding({super.key, required this.wide});

  double get gut => wide ? 96 : 20;
  double get h1 => wide ? 120 : 52;
  double get h2 => wide ? 88 : 40;
  double get sm => wide ? 28 : 18;

  Widget block(Color bg, Widget child, {double v = 0}) => Container(
      width: double.infinity, color: bg,
      padding: EdgeInsets.symmetric(horizontal: gut, vertical: v == 0 ? (wide ? 110 : 48) : v), child: child);

  Widget split(Widget a, Widget b) => wide
      ? Row(crossAxisAlignment: CrossAxisAlignment.end, children: [Expanded(child: a), const SizedBox(width: 48), b])
      : Column(crossAxisAlignment: CrossAxisAlignment.start, children: [a, const SizedBox(height: 28), Align(alignment: Alignment.centerRight, child: b)]);

  Widget downloads(Color fg) => Wrap(spacing: 14, runSpacing: 12, children: [
        pill('Download for Android', working, Colors.white, wide ? 24 : 16, icon: Icons.android),
        pill('Download for Windows', fg, fg, wide ? 24 : 16, icon: Icons.window, outline: true),
      ]);

  @override
  Widget build(BuildContext context) {
    final header = Container(color: paper, padding: EdgeInsets.fromLTRB(gut, wide ? 28 : 14, gut, wide ? 28 : 14), child: Row(children: [
      Text('Sticks', style: head(wide ? 40 : 26)),
      const Spacer(),
      if (wide) ...[
        for (final n in ['What a Stick does', 'Asks', 'How it works']) Padding(padding: const EdgeInsets.only(right: 36), child: Text(n, style: body(22, c: ink))),
      ],
      pill('Get the app', ink, Colors.white, wide ? 22 : 14),
    ]));

    final hero = block(paper, split(
      Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text('AI team members for your business.', style: head(h1)),
        SizedBox(height: wide ? 28 : 16),
        Text('They do the work. They ask you first.', style: body(sm + (wide ? 6 : 2))),
        SizedBox(height: wide ? 40 : 24),
        downloads(ink),
        const SizedBox(height: 14),
        Text('Free on Android phones and Windows PCs.', style: body(sm * .75)),
      ]),
      fig(roleLook('Tenders', StickGender.woman, StickProp.folder), StickMood.happy, wide ? 520 : 260),
    ));

    final pain = block(alert, split(
      Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text('Still doing it all yourself?', style: head(h2, c: Colors.white)),
        SizedBox(height: wide ? 24 : 14),
        Text('Invoices at midnight. Tenders on Sunday. Missed calls all week.', style: body(sm, c: Colors.white)),
      ]),
      fig(roleLook('Owner', StickGender.man, StickProp.laptop), StickMood.worried, wide ? 380 : 200, dark: true),
    ));

    final asks = block(working, wide
        ? Row(crossAxisAlignment: CrossAxisAlignment.center, children: [
            Expanded(child: _askWords()),
            const SizedBox(width: 64),
            SizedBox(width: 560, child: matchCard(1, 34)),
          ])
        : Column(crossAxisAlignment: CrossAxisAlignment.start, children: [_askWords(), const SizedBox(height: 28), matchCard(1, 20)]));

    const roles = [
      ['Secretary', 'Books meetings, sorts email.'],
      ['Tenders officer', 'Finds tenders, builds the bid.'],
      ['Accounts clerk', 'Raises and chases invoices.'],
      ['Sales rep', 'Calls back leads.'],
      ['Marketing', 'Plans posts, writes the newsletter.'],
      ['Operations', 'Checklists and supplies.'],
    ];
    final props = [StickProp.phone, StickProp.folder, StickProp.notebook, StickProp.headset, StickProp.laptop, StickProp.clipboard];
    final meet = block(waiting, Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text('Hire for the job.', style: head(h2)),
      SizedBox(height: wide ? 18 : 10),
      Text('Pick a role, give it a name. It starts its shift.', style: body(sm, c: ink)),
      SizedBox(height: wide ? 48 : 24),
      Wrap(spacing: wide ? 24 : 12, runSpacing: wide ? 24 : 12, children: [
        for (var i = 0; i < roles.length; i++)
          Container(
            width: wide ? 386 : 165,
            padding: EdgeInsets.all(wide ? 24 : 12),
            decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(wide ? 32 : 20)),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Center(child: fig(roleLook(roles[i][0], i.isEven ? StickGender.woman : StickGender.man, props[i]), StickMood.happy, wide ? 220 : 120)),
              SizedBox(height: wide ? 14 : 8),
              Text(roles[i][0], style: head(wide ? 32 : 18)),
              const SizedBox(height: 6),
              Text(roles[i][1], style: body(wide ? 20 : 13)),
            ]),
          ),
      ]),
    ]));

    final steps = [['1', 'Get the app', 'Android or Windows.'], ['2', 'Hire a Stick', 'A name and a role. Done.'], ['3', 'Answer the asks', 'It works. You say yes or no.']];
    final how = block(paper, Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text('Three steps.', style: head(h2)),
      SizedBox(height: wide ? 48 : 24),
      Flex(direction: wide ? Axis.horizontal : Axis.vertical, crossAxisAlignment: CrossAxisAlignment.start, children: [
        for (final s in steps)
          (wide ? (Widget c) => Expanded(child: c) : (Widget c) => c)(Padding(padding: EdgeInsets.only(right: wide ? 40 : 0, bottom: wide ? 0 : 22), child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Container(width: wide ? 84 : 52, height: wide ? 84 : 52, alignment: Alignment.center,
                decoration: const BoxDecoration(color: ink, shape: BoxShape.circle), child: Text(s[0], style: head(wide ? 44 : 26, c: Colors.white))),
            SizedBox(width: wide ? 22 : 14),
            Flexible(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(s[1], style: head(wide ? 38 : 24)), const SizedBox(height: 6), Text(s[2], style: body(sm * .9)),
            ])),
          ]))),
      ]),
    ]));

    final end = block(ink, Column(children: [
      SizedBox(height: wide ? 520 : 330, child: Stack(children: [
        Positioned.fill(child: Center(child: Text('Wait...\nwhat else can\na Stick do?', textAlign: TextAlign.center, style: head(wide ? 120 : 46, c: Colors.white)))),
        Positioned.fill(child: Center(child: stickerWall(1, wide ? 34 : 15))),
      ])),
      SizedBox(height: wide ? 56 : 28),
      Text('One plan. As many Sticks as you need.', textAlign: TextAlign.center, style: body(sm, c: Colors.white)),
      SizedBox(height: wide ? 32 : 20),
      Center(child: downloads(Colors.white)),
    ]));

    final foot = Container(color: ink, width: double.infinity, padding: EdgeInsets.fromLTRB(gut, 0, gut, wide ? 40 : 24), child: Column(children: [
      Container(height: 1, color: Colors.white24),
      SizedBox(height: wide ? 28 : 18),
      Row(children: [Text('© 2026 Sticks', style: body(sm * .7, c: Colors.white70)), const Spacer(), Text('usesticks.com', style: head(sm * .8, c: Colors.white))]),
    ]));

    return Container(color: paper, child: Column(mainAxisSize: MainAxisSize.min, children: [header, hero, pain, asks, meet, how, end, foot]));
  }

  Widget _askWords() => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text('Your Stick asks first.', style: head(h2, c: Colors.white)),
        SizedBox(height: wide ? 24 : 14),
        Text('A new tender, an email, a call. Nothing goes out until you say yes.', style: body(sm, c: Colors.white)),
      ]);
}
