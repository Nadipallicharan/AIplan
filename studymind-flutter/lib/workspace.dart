part of 'main.dart';

Widget heading(String s, [double size = 18, Color? color]) => Text(
  s,
  style: TextStyle(
    fontFamily: 'Jakarta',
    fontSize: size,
    fontWeight: FontWeight.w700,
    letterSpacing: -0.35,
    color: color,
  ),
);

Widget subtitleText(BuildContext c, String s, {TextAlign? align}) => Text(
  s,
  textAlign: align,
  style: TextStyle(
    fontSize: 13.5,
    height: 1.4,
    color: Theme.of(c).colorScheme.onSurfaceVariant,
  ),
);

Widget sectionHeader(
  BuildContext c,
  String title, {
  IconData? icon,
  Color? color,
  String? badge,
  Widget? trailing,
}) {
  final cs = Theme.of(c).colorScheme;
  final tint = color ?? cs.primary;
  return Row(
    children: [
      if (icon != null) ...[
        Container(
          width: 32,
          height: 32,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: tint.withValues(alpha: 0.12),
            borderRadius: BorderRadius.circular(10),
          ),
          child: Icon(icon, size: 17, color: tint),
        ),
        const SizedBox(width: 10),
      ],
      Expanded(child: heading(title, 16.5)),
      if (badge != null)
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
          decoration: BoxDecoration(
            color: tint.withValues(alpha: 0.12),
            borderRadius: BorderRadius.circular(99),
          ),
          child: Text(
            badge,
            style: TextStyle(
              fontSize: 11.5,
              fontWeight: FontWeight.w700,
              color: tint,
            ),
          ),
        ),
      if (trailing != null) trailing,
    ],
  );
}

Widget pillBadge(String text, Color color, {IconData? icon}) => Container(
  padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
  decoration: BoxDecoration(
    color: color.withValues(alpha: 0.12),
    borderRadius: BorderRadius.circular(99),
  ),
  child: Row(
    mainAxisSize: MainAxisSize.min,
    spacing: 4,
    children: [
      if (icon != null) Icon(icon, size: 12.5, color: color),
      Text(
        text,
        style: TextStyle(
          fontSize: 11.5,
          fontWeight: FontWeight.w700,
          color: color,
        ),
      ),
    ],
  ),
);

Widget wrap(List<Widget> w) => Wrap(
  spacing: 8,
  runSpacing: 8,
  crossAxisAlignment: WrapCrossAlignment.center,
  children: w,
);

Widget stack(List<Widget> w, [double gap = 12]) => Column(
  crossAxisAlignment: CrossAxisAlignment.stretch,
  mainAxisSize: MainAxisSize.min,
  spacing: gap,
  children: w,
);

Widget box(List<Widget> w, {EdgeInsets? padding, double gap = 12}) => Card(
  child: Padding(
    padding: padding ?? const EdgeInsets.all(16),
    child: stack(w, gap),
  ),
);

Widget button(
  String title,
  VoidCallback? tap, [
  bool primary = false,
  IconData? icon,
]) {
  if (primary) {
    return icon != null
        ? FilledButton.icon(
            onPressed: tap,
            icon: Icon(icon, size: 17),
            label: Text(title),
          )
        : FilledButton(onPressed: tap, child: Text(title));
  }
  return icon != null
      ? FilledButton.tonalIcon(
          onPressed: tap,
          icon: Icon(icon, size: 17),
          label: Text(title),
        )
      : FilledButton.tonal(onPressed: tap, child: Text(title));
}

Widget outlinedBtn(String title, VoidCallback? tap, {IconData? icon}) =>
    icon != null
    ? OutlinedButton.icon(
        onPressed: tap,
        icon: Icon(icon, size: 16),
        label: Text(title),
      )
    : OutlinedButton(onPressed: tap, child: Text(title));

Widget tabs(List<String> names, String current, ValueChanged<String> change) =>
    SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        spacing: 7,
        children: [
          for (final n in names)
            ChoiceChip(
              showCheckmark: false,
              visualDensity: VisualDensity.compact,
              label: Text(label(n)),
              selected: n == current,
              onSelected: (_) => change(n),
            ),
        ],
      ),
    );

Future<void> sheet(BuildContext ctx, String title, Widget child) =>
    showModalBottomSheet<void>(
      context: ctx,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      builder: (c) => Padding(
        padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(c).bottom),
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(18, 0, 18, 28),
          child: stack([
            Row(
              children: [
                Expanded(child: heading(title, 19)),
                const CloseButton(),
              ],
            ),
            child,
          ]),
        ),
      ),
    );

Future<bool> confirm(BuildContext c, String s) async =>
    await showDialog<bool>(
      context: c,
      builder: (d) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: heading(s, 17),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(d, false),
            child: const Text('Cancel'),
          ),
          button('Confirm', () => Navigator.pop(d, true), true),
        ],
      ),
    ) ??
    false;

class Brand extends StatelessWidget {
  const Brand({super.key});
  @override
  Widget build(BuildContext c) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      SvgPicture.asset('assets/studymind.svg', width: 32, height: 32),
      const SizedBox(width: 9),
      heading('StudyMind', 19),
      const SizedBox(width: 5),
      Container(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
        decoration: BoxDecoration(
          color: Theme.of(c).colorScheme.primaryContainer,
          borderRadius: BorderRadius.circular(6),
        ),
        child: Text(
          'AI',
          style: TextStyle(
            fontWeight: FontWeight.w800,
            fontSize: 10.5,
            color: Theme.of(c).colorScheme.primary,
          ),
        ),
      ),
    ],
  );
}

class Mascot extends StatefulWidget {
  final double height;
  const Mascot({super.key, this.height = 112});
  @override
  State<Mascot> createState() => _Mascot();
}

class _Mascot extends State<Mascot> with SingleTickerProviderStateMixin {
  late final a = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 2200),
  )..repeat(reverse: true);
  @override
  void dispose() {
    a.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext c) => SlideTransition(
    position: Tween(
      begin: Offset.zero,
      end: Offset(0, MediaQuery.disableAnimationsOf(c) ? 0 : -.05),
    ).animate(CurvedAnimation(parent: a, curve: Curves.easeInOut)),
    child: Image.asset('assets/companion.png', height: widget.height),
  );
}

const icons = {
  'dashboard': Icons.home_outlined,
  'semester': Icons.calendar_today_outlined,
  'studio': Icons.hub_outlined,
  'tutor': Icons.auto_awesome_outlined,
  'notes': Icons.edit_note_rounded,
  'partners': Icons.handshake_outlined,
  'rooms': Icons.groups_outlined,
  'portfolio': Icons.work_outline_rounded,
  'syllabus': Icons.menu_book_outlined,
  'concept-maps': Icons.account_tree_outlined,
  'coding': Icons.code_rounded,
  'reports': Icons.bar_chart_rounded,
  'settings': Icons.settings_outlined,
  'question-papers': Icons.file_copy_outlined,
  'resources': Icons.local_library_outlined,
  'more': Icons.apps_outlined,
};
const selectedIcons = {
  'dashboard': Icons.home_rounded,
  'tutor': Icons.auto_awesome,
  'semester': Icons.calendar_month_rounded,
  'studio': Icons.hub_rounded,
  'more': Icons.apps_rounded,
};
const iconColors = {
  'dashboard': violet,
  'tutor': Color(0xff7c3aed),
  'semester': sky,
  'studio': Color(0xff0d9488),
  'notes': amber,
  'question-papers': Color(0xffdb2777),
  'concept-maps': Color(0xff0891b2),
  'coding': emerald,
  'reports': Color(0xff4f46e5),
  'rooms': sky,
  'partners': Color(0xffea580c),
  'portfolio': Color(0xff7c3aed),
  'syllabus': emerald,
  'resources': amber,
  'settings': Color(0xff64748b),
};
const nav = ['dashboard', 'tutor', 'semester', 'studio', 'more'];

J pageInfo(String id) => pages.firstWhere(
  (p) => p['id'] == id,
  orElse: () => {
    'id': id,
    'title': 'All tools',
    'actions': <String, dynamic>{},
    'url': '',
  },
);

class Workspace extends ConsumerWidget {
  const Workspace({super.key, required this.page, required this.args});
  final String page;
  final Map<String, String> args;
  @override
  Widget build(BuildContext c, WidgetRef ref) {
    final p = pageInfo(page);
    final cs = Theme.of(c).colorScheme;
    final dark = Theme.of(c).brightness == Brightness.dark;
    Widget directory() => DirectoryView(current: page);
    return Scaffold(
      drawer: Drawer(
        backgroundColor: cs.surface,
        child: SafeArea(child: directory()),
      ),
      appBar: AppBar(
        title: page == 'dashboard' ? const Brand() : Text(p['title']),
        actions: [
          if (page != 'dashboard')
            IconButton(
              tooltip: 'Focus timer',
              onPressed: () => focus(c),
              icon: const Icon(Icons.timer_outlined, size: 21),
            ),
          Padding(
            padding: const EdgeInsets.only(right: 6),
            child: IconButton(
              tooltip: 'Toggle theme',
              onPressed: () {
                final m = dark ? ThemeMode.light : ThemeMode.dark;
                ref.read(themeProvider.notifier).state = m;
                vault.write(key: 'theme', value: m.name);
              },
              icon: Icon(
                dark ? Icons.light_mode_outlined : Icons.dark_mode_outlined,
                size: 21,
              ),
            ),
          ),
        ],
      ),
      bottomNavigationBar: DecoratedBox(
        decoration: BoxDecoration(
          border: Border(top: BorderSide(color: cs.outlineVariant)),
        ),
        child: NavigationBar(
          selectedIndex: nav.contains(page) ? nav.indexOf(page) : 4,
          onDestinationSelected: (i) => c.go('/${nav[i]}'),
          destinations: [
            for (int i = 0; i < nav.length; i++)
              NavigationDestination(
                icon: Icon(icons[nav[i]] ?? Icons.apps_outlined),
                selectedIcon: Icon(selectedIcons[nav[i]] ?? Icons.apps_rounded),
                label: const [
                  'Overview',
                  'AI tutor',
                  'Planner',
                  'Studio',
                  'More',
                ][i],
              ),
          ],
        ),
      ),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 860),
            child: page == 'more'
                ? directory()
                : RefreshIndicator(
                    onRefresh: () async {
                      ref.invalidate(dataProvider);
                    },
                    child: ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.fromLTRB(16, 14, 16, 24),
                      children: [
                        switch (page) {
                          'dashboard' => const Dashboard(),
                          'tutor' => Tutor(initial: args['ask'] ?? ''),
                          'studio' => Studio(
                            tab: args['tab'] ?? 'Learn',
                            args: args,
                          ),
                          'coding' => const Practice(),
                          'semester' => const Planner(),
                          'partners' => const PartnersView(),
                          _ => Module(p),
                        },
                      ],
                    ),
                  ),
          ),
        ),
      ),
    );
  }
}

class DirectoryView extends StatefulWidget {
  final String current;
  const DirectoryView({super.key, this.current = ''});
  @override
  State<DirectoryView> createState() => _DirectoryView();
}

class _DirectoryView extends State<DirectoryView> {
  String q = '';
  @override
  Widget build(BuildContext c) {
    final cs = Theme.of(c).colorScheme;
    final user = auth.currentUser;
    final groups = {
      'Study': ['dashboard', 'tutor', 'semester', 'notes'],
      'Practice': [
        'studio',
        'question-papers',
        'concept-maps',
        'coding',
        'reports',
      ],
      'Community': ['rooms', 'partners', 'portfolio'],
      'More tools': ['syllabus', 'resources', 'settings'],
    };
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
      children: [
        const Brand(),
        if (user != null) ...[
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: cs.secondaryContainer,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: cs.outlineVariant),
            ),
            child: Row(
              children: [
                CircleAvatar(
                  radius: 19,
                  backgroundColor: cs.primaryContainer,
                  child: Text(
                    (user.displayName ?? user.email ?? 'S')
                        .trim()
                        .substring(0, 1)
                        .toUpperCase(),
                    style: TextStyle(
                      fontWeight: FontWeight.w800,
                      color: cs.primary,
                    ),
                  ),
                ),
                const SizedBox(width: 11),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        user.displayName?.isNotEmpty == true
                            ? user.displayName!
                            : 'Student',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 13.5,
                        ),
                      ),
                      Text(
                        user.email ?? '',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 11.5,
                          color: cs.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
        const SizedBox(height: 14),
        TextField(
          decoration: const InputDecoration(
            prefixIcon: Icon(Icons.search_rounded, size: 20),
            hintText: 'Search tools',
          ),
          onChanged: (s) => setState(() => q = s.trim().toLowerCase()),
        ),
        for (final g in groups.entries) ...[
          Builder(
            builder: (_) {
              final visible = [
                for (final id in g.value)
                  if (q.isEmpty ||
                      pageInfo(id)['title']
                          .toString()
                          .toLowerCase()
                          .contains(q) ||
                      id.toLowerCase().contains(q))
                    id,
              ];
              if (visible.isEmpty) return const SizedBox.shrink();
              return Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(
                    padding: const EdgeInsets.only(top: 18, bottom: 8, left: 4),
                    child: Text(
                      g.key.toUpperCase(),
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.7,
                        color: cs.onSurfaceVariant,
                      ),
                    ),
                  ),
                  Card(
                    child: Column(
                      children: [
                        for (int i = 0; i < visible.length; i++) ...[
                          Builder(
                            builder: (_) {
                              final id = visible[i];
                              final active = widget.current == id;
                              final tint = iconColors[id] ?? cs.primary;
                              return ListTile(
                                dense: true,
                                selected: active,
                                selectedTileColor: cs.primaryContainer
                                    .withValues(alpha: 0.45),
                                contentPadding: const EdgeInsets.symmetric(
                                  horizontal: 12,
                                  vertical: 2,
                                ),
                                leading: Container(
                                  width: 34,
                                  height: 34,
                                  alignment: Alignment.center,
                                  decoration: BoxDecoration(
                                    color: tint.withValues(alpha: 0.12),
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                  child: Icon(
                                    icons[id],
                                    size: 18,
                                    color: tint,
                                  ),
                                ),
                                title: Text(
                                  pageInfo(id)['title'],
                                  style: TextStyle(
                                    fontWeight: active
                                        ? FontWeight.w700
                                        : FontWeight.w600,
                                    fontSize: 13.5,
                                    color: active ? cs.primary : cs.onSurface,
                                  ),
                                ),
                                trailing: Icon(
                                  Icons.chevron_right_rounded,
                                  size: 18,
                                  color: cs.onSurfaceVariant,
                                ),
                                onTap: () {
                                  Scaffold.maybeOf(c)?.closeDrawer();
                                  c.go('/$id');
                                },
                              );
                            },
                          ),
                          if (i < visible.length - 1)
                            const Divider(indent: 58, height: 1),
                        ],
                      ],
                    ),
                  ),
                ],
              );
            },
          ),
        ],
        const SizedBox(height: 18),
        OutlinedButton.icon(
          style: OutlinedButton.styleFrom(
            foregroundColor: rose,
            side: BorderSide(color: rose.withValues(alpha: 0.3)),
          ),
          icon: const Icon(Icons.logout_rounded, size: 18),
          label: const Text('Sign out'),
          onPressed: () async {
            if (await confirm(c, 'Sign out of StudyMind?')) await logout();
          },
        ),
      ],
    );
  }
}

class Module extends StatefulWidget {
  final J page;
  const Module(this.page, {super.key});
  @override
  State<Module> createState() => _Module();
}

class _Module extends State<Module> {
  dynamic result;
  J seed = {};
  @override
  Widget build(BuildContext c) {
    final p = widget.page, id = p['id'], url = p['url'] ?? '';
    final actions = (p['actions'] as J? ?? {});
    final tint = iconColors[id] ?? violet;
    return stack([
      box([
        sectionHeader(c, p['title'] ?? 'Module', icon: icons[id], color: tint),
        if (actions.isNotEmpty)
          wrap([
            for (final e in actions.entries)
              e.key == actions.keys.first
                  ? button(e.key, () async {
                      final v = await action(c, e.key, e.value, seed);
                      if (v != null && mounted)
                        setState(() {
                          result = v;
                          if (v is J) seed = {...seed, ...bind(id, v)};
                        });
                    }, true)
                  : outlinedBtn(e.key, () async {
                      final v = await action(c, e.key, e.value, seed);
                      if (v != null && mounted)
                        setState(() {
                          result = v;
                          if (v is J) seed = {...seed, ...bind(id, v)};
                        });
                    }),
          ]),
      ]),
      if (result != null)
        box([
          sectionHeader(c, 'Latest result', icon: Icons.check_circle_outline, color: emerald),
          if (id != 'concept-maps') Output(result),
          if (id == 'concept-maps') MapView(result),
          if (id == 'rooms' && seed['room_id'] != null)
            join(c, seed['room_id']),
        ]),
      if (id == 'question-papers') const ComparePapers(),
      if (id == 'settings') Data('/users/subjects', (v) => records(c, v, id)),
      if (id == 'reports')
        Data(
          '/reports/monthly',
          (v) => box([
            sectionHeader(c, 'Monthly report', icon: Icons.calendar_view_month_outlined, color: sky),
            Output(v),
          ]),
        ),
      if (url != '') Data(url, (v) => records(c, v, id)),
      if (id == 'syllabus' || id == 'question-papers')
        Data(
          '/studio/materials',
          (v) => records(
            c,
            rows(v['items'])
                .where(
                  (x) => x['kind'] == (id == 'syllabus' ? 'syllabus' : 'paper'),
                )
                .toList(),
            id,
          ),
        ),
    ]);
  }
}

J bind(String id, J item) {
  final k =
      const {
        'rooms': 'room',
        'concept-maps': 'map',
        'question-papers': 'paper',
        'notes': 'note',
        'reports': 'report',
      }[id] ??
      id;
  final inner = item[k] is J ? item[k] as J : item;
  return {
    ...item,
    ...inner,
    if (inner['id'] != null) '${k}_id': inner['id'],
    if (item['user_id'] != null || item['partner'] is J)
      'target_user_id': item['user_id'] ?? item['partner']['user_id'],
  };
}

Widget records(BuildContext c, dynamic value, String id) {
  final v = value is J
      ? (value['items'] ?? value['matches'] ?? value['connections'] ?? value)
      : value;
  final items = v is List ? rows(v) : rows([v]);
  if (items.isEmpty) {
    return box([
      Center(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 12),
          child: Column(
            spacing: 8,
            children: [
              Icon(
                Icons.inbox_outlined,
                size: 32,
                color: Theme.of(c).colorScheme.onSurfaceVariant,
              ),
              subtitleText(c, 'No saved items yet.'),
            ],
          ),
        ),
      ),
    ]);
  }
  final pageActions = (pageInfo(id)['actions'] as J? ?? {});
  return stack([
    for (final x in items)
      box([
        if (x['photo_url'] is String && x['photo_url'].startsWith('https://'))
          ClipRRect(
            borderRadius: BorderRadius.circular(12),
            child: CachedNetworkImage(
              imageUrl: x['photo_url'],
              height: 64,
              width: 64,
              fit: BoxFit.cover,
              errorWidget: (_, __, ___) => const Icon(Icons.person),
            ),
          ),
        if (id != 'concept-maps' || x['nodes'] == null) Output(x),
        if (id == 'rooms' && x['id'] != null) join(c, x['id']),
        if (id == 'connections' &&
            x['incoming'] == true &&
            x['status'] == 'pending')
          tool(c, 'Accept', 'post /partners/accept', {'match_id': x['id']}, true),
        if (id == 'connections' && x['status'] == 'accepted')
          button('Messages', () => sheet(c, 'Messages', Messages(x)), false, Icons.chat_bubble_outline),
        if (id == 'concept-maps') MapView(x),
        wrap([
          for (final a in pageActions.entries)
            if (a.value.toString().contains('{') ||
                [
                  'Edit profile',
                  'Edit portfolio',
                  'Send request',
                  'Save favorite',
                  'Analyze',
                  'Invite',
                ].contains(a.key))
              outlinedBtn(a.key, () async {
                final r = await action(c, a.key, a.value, bind(id, x));
                if (c.mounted && r != null)
                  sheet(
                    c,
                    a.key,
                    stack([Output(r), if (id == 'concept-maps') MapView(r)]),
                  );
              }),
        ]),
      ]),
  ]);
}

class Output extends StatelessWidget {
  final dynamic value;
  const Output(this.value, {super.key});
  @override
  Widget build(BuildContext c) {
    final cs = Theme.of(c).colorScheme;
    final v = value;
    if (v == null) return const SizedBox.shrink();
    if (v is List) return stack([for (final x in v) Output(x)], 6);
    if (v is J) {
      return stack([
        for (final e in v.entries)
          if (!RegExp(
                r'^(id|.*_id|.*_ids|allowed|storage_path|metadata|token|password|raw_text|latency_ms|created_at|updated_at)$',
              ).hasMatch(e.key) &&
              e.value != null &&
              !['', '[]', '{}'].contains('${e.value}'))
            stack([
              Text(
                label(e.key).toUpperCase(),
                style: TextStyle(
                  fontSize: 10.5,
                  fontWeight: FontWeight.w700,
                  letterSpacing: 0.6,
                  color: cs.primary,
                ),
              ),
              Output(e.value),
            ], 3),
      ], 10);
    }
    return MarkdownBody(
      data: '$v',
      selectable: true,
      styleSheet: MarkdownStyleSheet.fromTheme(Theme.of(c)).copyWith(
        p: TextStyle(fontSize: 14, height: 1.48, color: cs.onSurface),
        codeblockDecoration: BoxDecoration(
          color: cs.secondaryContainer,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: cs.outlineVariant),
        ),
      ),
      onTapLink: (_, url, __) {
        final uri = Uri.tryParse(url ?? '');
        if (uri != null && ['https', 'http'].contains(uri.scheme))
          launchUrl(uri);
      },
    );
  }
}
