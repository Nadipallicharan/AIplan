part of 'main.dart';

Widget heading(String s, [double size = 19]) => Text(
  s,
  style: TextStyle(
    fontFamily: 'Jakarta',
    fontSize: size,
    fontWeight: FontWeight.w800,
    letterSpacing: -.5,
  ),
);
Widget wrap(List<Widget> w) => Wrap(
  spacing: 8,
  runSpacing: 6,
  crossAxisAlignment: WrapCrossAlignment.center,
  children: w,
);
Widget stack(List<Widget> w, [double gap = 12]) => Column(
  crossAxisAlignment: CrossAxisAlignment.stretch,
  mainAxisSize: MainAxisSize.min,
  spacing: gap,
  children: w,
);
Widget box(List<Widget> w) => Card(
  child: Padding(padding: const EdgeInsets.all(16), child: stack(w)),
);
Widget button(String title, VoidCallback? tap, [bool primary = false]) =>
    primary
    ? FilledButton(onPressed: tap, child: Text(title))
    : FilledButton.tonal(onPressed: tap, child: Text(title));
Widget tabs(List<String> names, String current, ValueChanged<String> change) =>
    SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        spacing: 8,
        children: [
          for (final n in names)
            ChoiceChip(
              showCheckmark: false,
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
          padding: const EdgeInsets.fromLTRB(18, 0, 18, 30),
          child: stack([
            Row(
              children: [
                Expanded(child: heading(title)),
                CloseButton(),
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
        title: Text(s),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(d, false),
            child: const Text('Cancel'),
          ),
          button('Confirm', () => Navigator.pop(d, true)),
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
      SvgPicture.asset('assets/studymind.svg', width: 37, height: 37),
      const SizedBox(width: 9),
      heading('StudyMind', 21),
      const Text(
        ' AI',
        style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13),
      ),
    ],
  );
}

class Mascot extends StatefulWidget {
  const Mascot({super.key});
  @override
  State<Mascot> createState() => _Mascot();
}

class _Mascot extends State<Mascot> with SingleTickerProviderStateMixin {
  late final a = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 2100),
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
      end: Offset(0, MediaQuery.disableAnimationsOf(c) ? 0 : -.06),
    ).animate(CurvedAnimation(parent: a, curve: Curves.easeInOut)),
    child: Image.asset('assets/companion.png', height: 126),
  );
}

const icons = {
  'dashboard': Icons.dashboard_outlined,
  'semester': Icons.calendar_month,
  'studio': Icons.hub_outlined,
  'tutor': Icons.auto_awesome,
  'notes': Icons.edit_note,
  'partners': Icons.handshake_outlined,
  'rooms': Icons.groups_outlined,
  'portfolio': Icons.work_outline,
  'syllabus': Icons.menu_book,
  'concept-maps': Icons.account_tree_outlined,
  'coding': Icons.code,
  'reports': Icons.bar_chart,
  'settings': Icons.settings_outlined,
  'question-papers': Icons.file_copy_outlined,
  'resources': Icons.local_library_outlined,
};
const nav = ['dashboard', 'tutor', 'semester', 'studio', 'more'];
J pageInfo(String id) => pages.firstWhere(
  (p) => p['id'] == id,
  orElse: () => {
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
    final dark = Theme.of(c).brightness == Brightness.dark;
    Widget directory() => DirectoryView();
    return Scaffold(
      drawer: Drawer(child: SafeArea(child: directory())),
      appBar: AppBar(
        title: page == 'dashboard' ? const Brand() : Text(p['title']),
        actions: [
          IconButton(
            tooltip: 'Toggle theme',
            onPressed: () {
              final m = dark ? ThemeMode.light : ThemeMode.dark;
              ref.read(themeProvider.notifier).state = m;
              vault.write(key: 'theme', value: m.name);
            },
            icon: Icon(
              dark ? Icons.light_mode_outlined : Icons.dark_mode_outlined,
            ),
          ),
        ],
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: nav.contains(page) ? nav.indexOf(page) : 4,
        onDestinationSelected: (i) => c.go('/${nav[i]}'),
        destinations: [
          for (int i = 0; i < nav.length; i++)
            NavigationDestination(
              icon: Icon(icons[nav[i]] ?? Icons.grid_view),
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
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 850),
            child: page == 'more'
                ? directory()
                : RefreshIndicator(
                    onRefresh: () async {
                      ref.invalidate(dataProvider);
                    },
                    child: ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.all(16),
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
  @override
  State<DirectoryView> createState() => _DirectoryView();
}

class _DirectoryView extends State<DirectoryView> {
  String q = '';
  @override
  Widget build(BuildContext c) => ListView(
    padding: const EdgeInsets.all(16),
    children: [
      const Brand(),
      const SizedBox(height: 18),
      TextField(
        decoration: const InputDecoration(
          prefixIcon: Icon(Icons.search),
          hintText: 'Search tools',
        ),
        onChanged: (s) => setState(() => q = s.toLowerCase()),
      ),
      for (final g in {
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
      }.entries) ...[
        Padding(
          padding: const EdgeInsets.only(top: 18, bottom: 6),
          child: heading(g.key.toUpperCase(), 12),
        ),
        for (final id in g.value)
          if (pageInfo(id).toString().toLowerCase().contains(q))
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: Icon(icons[id]),
              title: Text(pageInfo(id)['title']),
              onTap: () {
                Scaffold.maybeOf(c)?.closeDrawer();
                c.go('/$id');
              },
            ),
      ],
      ListTile(
        leading: const Icon(Icons.logout),
        title: const Text('Sign out'),
        onTap: () async {
          if (await confirm(c, 'Sign out of StudyMind?')) await logout();
        },
      ),
    ],
  );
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
    final p = widget.page, id = p['id'], url = p['url'];
    final actions = p['actions'] as J;
    return stack([
      box([
        heading(p['title']),
        wrap([
          for (final e in actions.entries)
            button(e.key, () async {
              final v = await action(c, e.key, e.value, seed);
              if (v != null && mounted)
                setState(() {
                  result = v;
                  if (v is J) seed = {...seed, ...bind(id, v)};
                });
            }, e.key == actions.keys.first),
        ]),
      ]),
      if (result != null)
        box([
          if (id != 'concept-maps') Output(result),
          if (id == 'concept-maps') MapView(result),
          if (id == 'rooms' && seed['room_id'] != null)
            join(c, seed['room_id']),
        ]),
      if (id == 'question-papers') const ComparePapers(),
      if (id == 'partners')
        Data('/studio/connections', (v) => records(c, v, 'connections')),
      if (id == 'settings') Data('/users/subjects', (v) => records(c, v, id)),
      if (id == 'reports')
        Data(
          '/reports/monthly',
          (v) => box([heading('Monthly report'), Output(v)]),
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
  if (items.isEmpty) return box([const Text('No saved items yet.')]);
  return stack([
    for (final x in items)
      box([
        if (x['photo_url'] is String && x['photo_url'].startsWith('https://'))
          CachedNetworkImage(
            imageUrl: x['photo_url'],
            height: 64,
            errorWidget: (_, __, ___) => const Icon(Icons.person),
          ),
        if (id != 'concept-maps' || x['nodes'] == null) Output(x),
        if (id == 'rooms' && x['id'] != null) join(c, x['id']),
        if (id == 'connections' &&
            x['incoming'] == true &&
            x['status'] == 'pending')
          tool(c, 'Accept', 'post /partners/accept', {'match_id': x['id']}),
        if (id == 'connections' && x['status'] == 'accepted')
          button('Messages', () => sheet(c, 'Messages', Messages(x))),
        if (id == 'concept-maps') MapView(x),
        wrap([
          for (final a in (pageInfo(id)['actions'] as J).entries)
            if (a.value.contains('{') ||
                [
                  'Edit profile',
                  'Edit portfolio',

                  'Send request',
                  'Save favorite',
                  'Analyze',
                  'Invite',
                ].contains(a.key))
              button(a.key, () async {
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
    final v = value;
    if (v == null) return const SizedBox.shrink();
    if (v is List) return stack([for (final x in v) Output(x)], 6);
    if (v is J)
      return stack([
        for (final e in v.entries)
          if (!RegExp(
                r'^(id|.*_id|.*_ids|allowed|storage_path|metadata|token|password|raw_text|latency_ms|created_at|updated_at)$',
              ).hasMatch(e.key) &&
              e.value != null &&
              !['', '[]', '{}'].contains('${e.value}'))
            stack([heading(label(e.key), 13), Output(e.value)], 3),
      ], 9);
    return MarkdownBody(
      data: '$v',
      selectable: true,
      onTapLink: (_, url, __) {
        final uri = Uri.tryParse(url ?? '');
        if (uri != null && ['https', 'http'].contains(uri.scheme))
          launchUrl(uri);
      },
    );
  }
}
