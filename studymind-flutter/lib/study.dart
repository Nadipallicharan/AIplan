part of 'main.dart';

Widget banner(String title, String detail, String cta, VoidCallback onTap) =>
    Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xff4c33be), Color(0xff7757ee)],
        ),
        borderRadius: BorderRadius.circular(22),
      ),
      child: DefaultTextStyle.merge(
        style: const TextStyle(color: Colors.white),
        child: stack([
          heading(title, 23, Colors.white),
          Text(
            detail,
            style: TextStyle(
              color: Colors.white.withValues(alpha: 0.88),
              fontSize: 13.5,
            ),
          ),
          const SizedBox(height: 2),
          Align(
            alignment: Alignment.centerLeft,
            child: FilledButton(
              style: FilledButton.styleFrom(
                backgroundColor: Colors.white,
                foregroundColor: violet,
                minimumSize: const Size(0, 40),
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              ),
              onPressed: onTap,
              child: Text(cta),
            ),
          ),
        ], 8),
      ),
    );

String studyLink(String text) => '/tutor?ask=${Uri.encodeQueryComponent(text)}';

class Dashboard extends StatelessWidget {
  const Dashboard({super.key});
  @override
  Widget build(BuildContext c) {
    final cs = Theme.of(c).colorScheme;
    final quickActions = <(String, IconData, Color, VoidCallback)>[
      ('AI Tutor', Icons.auto_awesome_rounded, violet, () => c.go('/tutor')),
      ('Focus', Icons.timer_outlined, rose, () => focus(c)),
      ('Coding', Icons.code_rounded, emerald, () => c.go('/coding')),
      (
        'Flashcards',
        Icons.style_outlined,
        sky,
        () => c.go('/studio?tab=Flashcards'),
      ),
      ('Exam', Icons.quiz_outlined, amber, () => c.go('/studio?tab=Exam')),
      ('Notes', Icons.edit_note_rounded, const Color(0xff0d9488), () => c.go('/notes')),
    ];
    return stack([
      Data(
        '/users/profile',
        (v) {
          final rawName =
              (v is Map ? v['display_name'] : null) ??
              auth.currentUser?.displayName ??
              'student';
          final first = rawName.toString().trim().split(' ').first;
          return banner(
            'Welcome, ${first.isEmpty ? 'student' : first}',
            MaterialLocalizations.of(c).formatFullDate(DateTime.now()),
            'Semester planner →',
            () => c.go('/semester'),
          );
        },
      ),
      SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(
          spacing: 10,
          children: [
            for (final qa in quickActions)
              InkWell(
                borderRadius: BorderRadius.circular(16),
                onTap: qa.$4,
                child: Container(
                  width: 82,
                  padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 6),
                  decoration: BoxDecoration(
                    color: cs.surface,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: cs.outlineVariant),
                  ),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    spacing: 7,
                    children: [
                      Container(
                        width: 36,
                        height: 36,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: qa.$3.withValues(alpha: 0.12),
                          borderRadius: BorderRadius.circular(11),
                        ),
                        child: Icon(qa.$2, size: 19, color: qa.$3),
                      ),
                      Text(
                        qa.$1,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
      ),
      Data(
        '/semester/current',
        (v) => box([
          sectionHeader(
            c,
            "Today's sessions",
            icon: Icons.today_rounded,
            color: sky,
          ),
          sessions(c, v, date()),
        ]),
      ),
      Data('/reports/weekly', (v) {
        final m = v is Map ? (v['metrics'] ?? {}) : {};
        final subjects = v is Map ? rows(v['subject_performance']) : <J>[];
        final stats = [
          ('Hours', '${m['total_study_hours'] ?? '0'}', violet, Icons.schedule_rounded),
          ('Done', '${m['completed_sessions'] ?? '0'}', emerald, Icons.check_circle_outline),
          ('Missed', '${m['missed_sessions'] ?? '0'}', rose, Icons.error_outline_rounded),
        ];
        return box([
          sectionHeader(
            c,
            'This week',
            icon: Icons.bar_chart_rounded,
            color: violet,
            trailing: TextButton(
              onPressed: () => c.go('/reports'),
              child: const Text('Reports →'),
            ),
          ),
          Row(
            spacing: 10,
            children: [
              for (final st in stats)
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 10),
                    decoration: BoxDecoration(
                      color: st.$3.withValues(alpha: 0.08),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: st.$3.withValues(alpha: 0.16)),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      spacing: 4,
                      children: [
                        Icon(st.$4, size: 17, color: st.$3),
                        heading(st.$2, 21),
                        Text(
                          st.$1,
                          style: TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurfaceVariant,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          ),
          if (subjects.isNotEmpty) ...[
            const SizedBox(height: 2),
            Text(
              'HOURS BY SUBJECT',
              style: TextStyle(
                fontSize: 10.5,
                fontWeight: FontWeight.w700,
                letterSpacing: 0.6,
                color: cs.onSurfaceVariant,
              ),
            ),
            SizedBox(
              height: 150,
              child: BarChart(
                BarChartData(
                  gridData: FlGridData(
                    show: true,
                    drawVerticalLine: false,
                    getDrawingHorizontalLine: (_) =>
                        FlLine(color: cs.outlineVariant, strokeWidth: 1),
                  ),
                  titlesData: const FlTitlesData(
                    topTitles: AxisTitles(sideTitles: SideTitles(showTitles: false)),
                    rightTitles: AxisTitles(sideTitles: SideTitles(showTitles: false)),
                    leftTitles: AxisTitles(sideTitles: SideTitles(showTitles: false)),
                    bottomTitles: AxisTitles(sideTitles: SideTitles(showTitles: false)),
                  ),
                  borderData: FlBorderData(show: false),
                  barGroups: [
                    for (int i = 0; i < subjects.length; i++)
                      BarChartGroupData(
                        x: i,
                        barRods: [
                          BarChartRodData(
                            toY: ((subjects[i]['hours'] as num?) ?? 0).toDouble(),
                            width: 18,
                            borderRadius: BorderRadius.circular(6),
                            color: violetLight,
                          ),
                        ],
                      ),
                  ],
                ),
              ),
            ),
            wrap([
              for (final x in subjects)
                pillBadge("${x['subject'] ?? 'Subject'} · ${x['hours'] ?? 0}h", violet),
            ]),
          ],
        ]);
      }),
      Data(
        '/users/recommendations',
        (v) => box([
          sectionHeader(
            c,
            'Study recommendations',
            icon: Icons.lightbulb_outline_rounded,
            color: amber,
          ),
          Output(v),
          Align(
            alignment: Alignment.centerLeft,
            child: tool(
              c,
              'Predict performance',
              'post /users/predict-performance',
            ),
          ),
        ]),
      ),
      Data(
        '/reports/monthly',
        (v) {
          final perf = v is Map ? rows(v['subject_performance']) : <J>[];
          return box([
            sectionHeader(
              c,
              'Monthly subject progress',
              icon: Icons.trending_up_rounded,
              color: emerald,
            ),
            if (perf.isEmpty)
              subtitleText(c, 'Complete study sessions to track monthly progress.')
            else
              for (final x in perf) ...[
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        '${x['subject'] ?? 'Subject'}',
                        style: const TextStyle(
                          fontWeight: FontWeight.w600,
                          fontSize: 13.5,
                        ),
                      ),
                    ),
                    pillBadge(
                      '${((x['completion_rate'] as num?) ?? 0).round()}%',
                      emerald,
                    ),
                  ],
                ),
                ClipRRect(
                  borderRadius: BorderRadius.circular(99),
                  child: LinearProgressIndicator(
                    minHeight: 7,
                    value: (((x['completion_rate'] as num?) ?? 0).clamp(0, 100)) / 100,
                  ),
                ),
              ],
          ]);
        },
      ),
    ], 14);
  }
}

Widget tool(
  BuildContext c,
  String title,
  String op, [
  J seed = const {},
  bool primary = false,
  IconData? icon,
]) => button(title, () async {
  final r = await action(c, title, op, seed);
  if (c.mounted && r != null) sheet(c, title, Output(r));
}, primary, icon);

Widget sessions(BuildContext c, dynamic v, String d) {
  final cs = Theme.of(c).colorScheme;
  final rawList = v is Map ? rows(v['sessions']) : <J>[];
  final list = rawList.where((s) => s['scheduled_date'] == d).toList()
    ..sort(
      (a, b) => (a['start_time'] ?? '')
          .toString()
          .compareTo((b['start_time'] ?? '').toString()),
    );
  if (list.isEmpty) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 10),
      child: Row(
        spacing: 10,
        children: [
          Icon(Icons.event_available_outlined, color: cs.onSurfaceVariant),
          Expanded(child: subtitleText(c, 'No sessions scheduled for this day.')),
        ],
      ),
    );
  }
  return stack([
    for (final s in list)
      Container(
        padding: const EdgeInsets.all(13),
        decoration: BoxDecoration(
          color: cs.secondaryContainer.withValues(alpha: 0.65),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: cs.outlineVariant),
        ),
        child: stack([
          Row(
            children: [
              pillBadge(
                "${s['start_time'] ?? '--:--'} · ${s['duration_minutes'] ?? 0}m",
                s['status'] == 'completed' ? emerald : sky,
                icon: Icons.schedule_rounded,
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  '${s['subject'] ?? ''}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: cs.onSurfaceVariant,
                  ),
                ),
              ),
              if (s['status'] == 'completed')
                pillBadge('Done', emerald, icon: Icons.check_rounded),
            ],
          ),
          heading('${s['topic'] ?? 'Study session'}', 16),
          if (s['status'] != 'completed')
            wrap([
              outlinedBtn(
                'Study',
                () => c.go(studyLink("Teach me ${s['topic']}")),
                icon: Icons.auto_awesome_outlined,
              ),
              outlinedBtn(
                'Focus',
                () => focus(c, s),
                icon: Icons.timer_outlined,
              ),
              button(
                'Complete',
                () => perform(c, "post /semester/sessions/${s['id']}/complete"),
                true,
                Icons.check_rounded,
              ),
            ]),
        ], 9),
      ),
  ], 10);
}

List<J> describeSessions(List<J> raw) {
  final sorted = [...raw]..sort(
      (a, b) => ('${a['scheduled_date'] ?? ''}${a['start_time'] ?? ''}')
          .compareTo('${b['scheduled_date'] ?? ''}${b['start_time'] ?? ''}'),
    );
  final studied = <String, J>{};
  var revision = 0;
  return [
    for (final s in sorted)
      (() {
        final type = '${s['session_type'] ?? 'study'}';
        final subj = '${s['subject'] ?? ''}';
        final top = '${s['topic'] ?? ''}';
        if (type == 'study') studied['$subj$top'] = s;
        if (type != 'revision' ||
            !const [
              'Covered Topics',
              'Weekly Revision & Self-Assessment',
            ].any((x) => subj == x || top == x)) {
          return s;
        }
        final vals = studied.values.toList();
        final src = vals.isEmpty ? null : vals[revision++ % vals.length];
        return {
          ...s,
          'subject': src?['subject'] ?? 'Revision',
          'topic': src != null
              ? 'Recall and self-test · ${src['topic']}'
              : 'Review your last lesson',
        };
      })(),
  ];
}

class TodayPlanCard extends StatelessWidget {
  final List<J> sessions;
  final String? strategy;
  const TodayPlanCard({super.key, required this.sessions, this.strategy});
  @override
  Widget build(BuildContext c) {
    final day = date();
    final list = describeSessions(sessions);
    final todayRows = list.where((s) => s['scheduled_date'] == day).toList();
    final pending = todayRows.where((s) => s['status'] != 'completed').firstOrNull;
    final backlog = list
        .where(
          (s) =>
              (s['scheduled_date'] ?? '').toString().compareTo(day) < 0 &&
              s['status'] != 'completed',
        )
        .toList();
    final upcoming = list
        .where(
          (s) =>
              (s['scheduled_date'] ?? '').toString().compareTo(day) > 0 &&
              s['status'] != 'completed',
        )
        .firstOrNull;
    final next = pending ?? backlog.firstOrNull ?? upcoming;
    final doneToday = todayRows.where((s) => s['status'] == 'completed').length;
    final eyebrow = pending != null
        ? "TODAY'S NEXT LESSON"
        : backlog.isNotEmpty
        ? 'CATCH UP'
        : next != null
        ? 'COMING UP'
        : 'ALL CAUGHT UP';
    final topic = '${next?['topic'] ?? ''}';
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xff4c33be), Color(0xff7757ee)],
        ),
        borderRadius: BorderRadius.circular(22),
      ),
      child: DefaultTextStyle.merge(
        style: const TextStyle(color: Colors.white),
        child: stack([
          Text(
            '$eyebrow · ${strategy ?? 'Study plan'}'.toUpperCase(),
            style: TextStyle(
              fontSize: 10.5,
              fontWeight: FontWeight.w700,
              letterSpacing: 0.7,
              color: Colors.white.withValues(alpha: 0.85),
            ),
          ),
          heading(
            topic.isNotEmpty ? topic : "Review what you've learned",
            21,
            Colors.white,
          ),
          if (next != null)
            Text(
              '${next['subject'] ?? ''} · ${pending != null ? next['start_time'] : next['scheduled_date']} · ${next['duration_minutes'] ?? 0} min',
              style: TextStyle(
                color: Colors.white.withValues(alpha: 0.88),
                fontSize: 13,
              ),
            ),
          wrap([
            if (next != null) ...[
              FilledButton(
                style: FilledButton.styleFrom(
                  backgroundColor: Colors.white,
                  foregroundColor: violet,
                  minimumSize: const Size(0, 38),
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                ),
                onPressed: () => c.go(
                  studyLink(
                    "Teach me $topic for my ${next['subject']} exam in ${next['duration_minutes']} minutes. Start with an example, then ask one question at a time and evaluate my answers.",
                  ),
                ),
                child: const Text('Start lesson →'),
              ),
              OutlinedButton(
                style: OutlinedButton.styleFrom(
                  foregroundColor: Colors.white,
                  side: BorderSide(color: Colors.white.withValues(alpha: 0.45)),
                  minimumSize: const Size(0, 38),
                ),
                onPressed: () => focus(c, next),
                child: const Text('Focus'),
              ),
              OutlinedButton(
                style: OutlinedButton.styleFrom(
                  foregroundColor: Colors.white,
                  side: BorderSide(color: Colors.white.withValues(alpha: 0.45)),
                  minimumSize: const Size(0, 38),
                ),
                onPressed: () => c.go(
                  '/studio?tab=Exam&topic=${Uri.encodeQueryComponent(topic)}',
                ),
                child: const Text('Test myself'),
              ),
            ] else
              FilledButton(
                style: FilledButton.styleFrom(
                  backgroundColor: Colors.white,
                  foregroundColor: violet,
                  minimumSize: const Size(0, 38),
                ),
                onPressed: () => c.go('/studio?tab=Agent'),
                child: const Text('Create a plan →'),
              ),
          ]),
          Container(
            margin: const EdgeInsets.only(top: 4),
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.14),
              borderRadius: BorderRadius.circular(14),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: 6,
              children: [
                Wrap(
                  spacing: 10,
                  runSpacing: 4,
                  alignment: WrapAlignment.spaceBetween,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        heading(
                          '$doneToday / ${todayRows.length}',
                          17,
                          Colors.white,
                        ),
                        const SizedBox(width: 8),
                        Flexible(
                          child: Text(
                            'Completed today',
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 12.5,
                              color: Colors.white.withValues(alpha: 0.88),
                            ),
                          ),
                        ),
                      ],
                    ),
                    Consumer(
                      builder: (_, ref, __) {
                        final q = ref.watch(dataProvider('/studio'));
                        final due = q.maybeWhen(
                          data: (v) => (v is Map ? rows(v['cards']) : <J>[])
                              .where(
                                (x) =>
                                    (x['due'] ?? '').toString().compareTo(day) <=
                                    0,
                              )
                              .length,
                          orElse: () => null,
                        );
                        return InkWell(
                          onTap: () => c.go('/studio?tab=Flashcards'),
                          child: Text(
                            due == null
                                ? 'Flashcards →'
                                : '$due ${due == 1 ? 'card' : 'cards'} due →',
                            style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: Colors.white,
                            ),
                          ),
                        );
                      },
                    ),
                  ],
                ),
                ClipRRect(
                  borderRadius: BorderRadius.circular(99),
                  child: LinearProgressIndicator(
                    minHeight: 6,
                    backgroundColor: Colors.white.withValues(alpha: 0.25),
                    color: Colors.white,
                    value: todayRows.isEmpty
                        ? 0
                        : doneToday / todayRows.length,
                  ),
                ),
              ],
            ),
          ),
        ], 9),
      ),
    );
  }
}

class Planner extends StatefulWidget {
  const Planner({super.key});
  @override
  State<Planner> createState() => _Planner();
}

class _Planner extends State<Planner> {
  DateTime? _anchor;
  DateTime selected = DateTime.now();
  final ids = <String>{};
  String mode = 'Agenda';

  String _fmtShort(DateTime d) {
    const w = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return '${w[d.weekday - 1]}, ${m[d.month - 1]} ${d.day}';
  }

  DateTime _parseDay(String iso) =>
      DateTime.tryParse('${iso}T12:00:00') ?? DateTime.now();

  Widget _agendaRow(BuildContext c, J s, String? planId) {
    final cs = Theme.of(c).colorScheme;
    final type = '${s['session_type'] ?? 'study'}';
    final isDone = s['status'] == 'completed';
    final accent = isDone ? emerald : (type == 'revision' ? sky : violet);
    return Container(
      padding: const EdgeInsets.all(13),
      decoration: BoxDecoration(
        color: cs.secondaryContainer.withValues(alpha: 0.65),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: cs.outlineVariant),
      ),
      child: stack([
        Row(
          children: [
            pillBadge(
              "${s['start_time'] ?? '--:--'} · ${s['duration_minutes'] ?? 0}m",
              accent,
              icon: Icons.schedule_rounded,
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                "${s['subject'] ?? ''} · $type",
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: cs.onSurfaceVariant,
                ),
              ),
            ),
            if (isDone) pillBadge('Done', emerald, icon: Icons.check_rounded),
          ],
        ),
        heading('${s['topic'] ?? 'Study session'}', 15.5),
        if (!isDone)
          wrap([
            outlinedBtn(
              'Study',
              () => c.go(
                studyLink(
                  "Help me study ${s['topic']} in ${s['subject']}. Explain the key idea and ask one practice question.",
                ),
              ),
              icon: Icons.auto_awesome_outlined,
            ),
            outlinedBtn(
              'Focus',
              () => focus(c, s),
              icon: Icons.timer_outlined,
            ),
            if (planId != null)
              outlinedBtn(
                'Reschedule',
                () async {
                  final r = await action(
                    c,
                    'Reschedule session',
                    'post /semester/reschedule',
                    {
                      'plan_id': planId,
                      'missed_session_ids': [s['id']],
                    },
                  );
                  if (c.mounted && r != null) sheet(c, 'Reschedule', Output(r));
                },
                icon: Icons.event_repeat_rounded,
              ),
            button(
              'Done',
              () => perform(c, "post /semester/sessions/${s['id']}/complete"),
              true,
              Icons.check_rounded,
            ),
          ]),
      ], 9),
    );
  }

  @override
  Widget build(BuildContext c) {
    final cs = Theme.of(c).colorScheme;
    final today = date();
    return stack([
      Data(
        '/semester/current',
        (v) {
          final plan = v is Map ? v['plan'] : null;
          final planId = plan is Map ? plan['id']?.toString() : null;
          final rawSessions = v is Map ? rows(v['sessions']) : <J>[];
          final all = describeSessions(rawSessions);
          final firstUpcoming =
              all.where((s) => (s['scheduled_date'] ?? '').toString().compareTo(today) >= 0 && s['status'] != 'completed').firstOrNull ??
              all.where((s) => (s['scheduled_date'] ?? '').toString().compareTo(today) >= 0).firstOrNull ??
              all.lastOrNull;
          final anchorDate = _anchor ??
              (firstUpcoming != null
                  ? _parseDay('${firstUpcoming['scheduled_date']}')
                  : DateTime.now());
          final anchorIso = date(anchorDate);
          final endDate = anchorDate.add(const Duration(days: 6));
          final endLimitIso = date(anchorDate.add(const Duration(days: 7)));
          final week = all
              .where(
                (s) =>
                    (s['scheduled_date'] ?? '').toString().compareTo(anchorIso) >= 0 &&
                    (s['scheduled_date'] ?? '').toString().compareTo(endLimitIso) < 0,
              )
              .toList();
          final weekDone = week.where((s) => s['status'] == 'completed').length;
          final weekMins = week.fold<int>(
            0,
            (n, s) => n + (((s['duration_minutes'] as num?) ?? 0).toInt()),
          );
          final weekDays = <String>[
            for (final s in week)
              if (s['scheduled_date'] != null) '${s['scheduled_date']}',
          ].toSet().toList()
            ..sort();
          final nextAfterWeek = all
              .where(
                (s) => (s['scheduled_date'] ?? '').toString().compareTo(endLimitIso) >= 0,
              )
              .firstOrNull;
          return stack([
            TodayPlanCard(
              sessions: rawSessions,
              strategy: plan is Map ? plan['strategy']?.toString() : null,
            ),
            box([
              sectionHeader(
                c,
                (plan is Map ? plan['title']?.toString() : null) ?? 'Schedule',
                icon: Icons.event_note_rounded,
                color: violet,
                trailing: planId != null
                    ? TextButton(
                        onPressed: () async {
                          final r = await action(
                            c,
                            'Reschedule',
                            'post /semester/reschedule',
                            {
                              'plan_id': planId,
                              'missed_session_ids': [
                                for (final x in rawSessions)
                                  if ((x['scheduled_date'] ?? '')
                                              .toString()
                                              .compareTo(today) <
                                          0 &&
                                      x['status'] != 'completed')
                                    x['id'],
                              ],
                            },
                          );
                          if (c.mounted && r != null) sheet(c, 'Reschedule', Output(r));
                        },
                        child: const Text('Catch up'),
                      )
                    : null,
              ),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                alignment: WrapAlignment.spaceBetween,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  tabs(const ['Agenda', 'Calendar'], mode, (s) => setState(() => mode = s)),
                  if (mode == 'Agenda')
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        IconButton.outlined(
                          tooltip: 'Previous week',
                          visualDensity: VisualDensity.compact,
                          onPressed: () => setState(
                            () => _anchor = anchorDate.subtract(const Duration(days: 7)),
                          ),
                          icon: const Icon(Icons.chevron_left_rounded, size: 19),
                        ),
                        TextButton(
                          onPressed: () => setState(() => _anchor = DateTime.now()),
                          child: const Text('Today'),
                        ),
                        IconButton.outlined(
                          tooltip: 'Next week',
                          visualDensity: VisualDensity.compact,
                          onPressed: () => setState(
                            () => _anchor = anchorDate.add(const Duration(days: 7)),
                          ),
                          icon: const Icon(Icons.chevron_right_rounded, size: 19),
                        ),
                      ],
                    ),
                ],
              ),
              if (mode == 'Calendar') ...[
                TableCalendar<J>(
                  firstDay: DateTime(1900),
                  lastDay: DateTime(2150),
                  focusedDay: selected,
                  headerStyle: const HeaderStyle(formatButtonVisible: false),
                  selectedDayPredicate: (d) => isSameDay(d, selected),
                  eventLoader: (d) =>
                      all.where((x) => x['scheduled_date'] == date(d)).toList(),
                  calendarBuilders: CalendarBuilders<J>(
                    singleMarkerBuilder: (_, __, s) {
                      final isDone = s['status'] == 'completed';
                      final isRev = s['session_type'] == 'revision';
                      return Container(
                        width: 6,
                        height: 6,
                        margin: const EdgeInsets.symmetric(horizontal: 1),
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: isDone
                              ? emerald
                              : isRev
                              ? sky
                              : violet,
                        ),
                      );
                    },
                  ),
                  onDaySelected: (d, _) => setState(() => selected = d),
                ),
                const Divider(),
                heading(_fmtShort(selected), 15.5),
                if (all.where((x) => x['scheduled_date'] == date(selected)).isEmpty)
                  subtitleText(c, 'No sessions scheduled for this day.')
                else
                  for (final s in all.where((x) => x['scheduled_date'] == date(selected)))
                    _agendaRow(c, s, planId),
              ] else ...[
                Container(
                  padding: const EdgeInsets.all(13),
                  decoration: BoxDecoration(
                    color: cs.primaryContainer.withValues(alpha: 0.45),
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: stack([
                    Row(
                      children: [
                        Expanded(
                          child: heading(
                            '${_fmtShort(anchorDate)} – ${_fmtShort(endDate)}',
                            14.5,
                          ),
                        ),
                        pillBadge('$weekMins min', violet),
                      ],
                    ),
                    Text(
                      '$weekDone of ${week.length} sessions completed',
                      style: TextStyle(fontSize: 12.5, color: cs.onSurfaceVariant),
                    ),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(99),
                      child: LinearProgressIndicator(
                        minHeight: 6,
                        value: week.isEmpty ? 0 : weekDone / week.length,
                      ),
                    ),
                  ], 6),
                ),
                if (weekDays.isEmpty)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    child: Column(
                      spacing: 10,
                      children: [
                        heading('No sessions this week', 16),
                        if (nextAfterWeek != null)
                          button(
                            'Next scheduled session',
                            () => setState(
                              () => _anchor = _parseDay('${nextAfterWeek['scheduled_date']}'),
                            ),
                            false,
                            Icons.arrow_forward_rounded,
                          )
                        else
                          outlinedBtn(
                            'Plan another study week →',
                            () => c.go('/studio?tab=Agent'),
                          ),
                      ],
                    ),
                  )
                else
                  for (final day in weekDays) ...[
                    Padding(
                      padding: const EdgeInsets.only(top: 6),
                      child: heading(
                        '${day == today ? 'Today · ' : ''}${_fmtShort(_parseDay(day))}',
                        15,
                        day == today ? cs.primary : null,
                      ),
                    ),
                    for (final s in week.where((x) => x['scheduled_date'] == day))
                      _agendaRow(c, s, planId),
                  ],
              ],
              if (plan is Map && plan['unscheduled_topics'] != null)
                Output(plan['unscheduled_topics']),
            ]),
          ], 14);
        },
      ),
      box([
        sectionHeader(
          c,
          'Generate or update plan',
          icon: Icons.auto_fix_high_rounded,
          color: sky,
        ),
        Data(
          '/studio/materials',
          (v) {
            final syllabi = v is Map
                ? rows(v['items']).where((x) => x['kind'] == 'syllabus').toList()
                : <J>[];
            if (syllabi.isEmpty) {
              return subtitleText(
                c,
                'Upload a syllabus first to auto-build your schedule.',
              );
            }
            return wrap([
              for (final s in syllabi)
                FilterChip(
                  label: Text('${s['name'] ?? 'Syllabus'}'),
                  selected: ids.contains(s['id']),
                  onSelected: (b) =>
                      setState(() => b ? ids.add(s['id']) : ids.remove(s['id'])),
                ),
            ]);
          },
        ),
        wrap([
          tool(
            c,
            'Generate plan',
            'post /semester/generate',
            {'syllabus_ids': ids.toList()},
            true,
            Icons.auto_fix_high_rounded,
          ),
          outlinedBtn(
            'Syllabus',
            () => c.go('/syllabus'),
            icon: Icons.menu_book_outlined,
          ),
          outlinedBtn(
            'AI study plan',
            () => c.go('/studio?tab=Agent'),
            icon: Icons.auto_awesome_outlined,
          ),
        ]),
      ]),
    ], 14);
  }
}

Future<void> focus(BuildContext c, [J s = const {}]) =>
    Navigator.of(c).push(MaterialPageRoute(builder: (_) => FocusTimer(s)));

class FocusTimer extends StatefulWidget {
  final J s;
  const FocusTimer(this.s, {super.key});
  @override
  State<FocusTimer> createState() => _Timer();
}

class _Timer extends State<FocusTimer> {
  late String topic = (widget.s['topic'] ?? 'Independent study').toString(),
      minutes = '${widget.s['duration_minutes'] ?? 25}';
  DateTime? end;
  Timer? timer;
  int remaining = 0;
  String get key => 'focus-${auth.currentUser?.uid}';
  @override
  void initState() {
    super.initState();
    vault.read(key: key).then((value) {
      if (value != null && mounted) {
        final v = jsonDecode(value);
        final until = DateTime.parse(v['end']);
        if (until.isAfter(DateTime.now())) {
          topic = v['topic'] ?? topic;
          minutes = '${v['minutes'] ?? minutes}';
          start(until);
        }
      }
    });
  }

  void start(DateTime d) {
    end = d;
    vault.write(
      key: key,
      value: jsonEncode({
        'end': d.toIso8601String(),
        'minutes': minutes,
        'topic': topic,
      }),
    );
    WakelockPlus.enable();
    void tick() {
      setState(
        () => remaining = math.max(
          0,
          (d.difference(DateTime.now()).inMilliseconds / 1000).ceil(),
        ),
      );
      if (remaining == 0) {
        timer?.cancel();
        WakelockPlus.disable();
      }
    }

    timer = Timer.periodic(const Duration(seconds: 1), (_) => tick());
    tick();
  }

  @override
  void dispose() {
    timer?.cancel();
    WakelockPlus.disable();
    super.dispose();
  }

  @override
  Widget build(BuildContext c) {
    final totalSecs = math.max(1, (int.tryParse(minutes) ?? 25) * 60);
    final validMins = (int.tryParse(minutes) ?? 0) >= 1 &&
        (int.tryParse(minutes) ?? 0) <= 180;
    return PopScope(
      canPop: remaining == 0,
      child: Scaffold(
        appBar: AppBar(title: const Text('Focus session')),
        body: SafeArea(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: ListView(
                shrinkWrap: true,
                padding: const EdgeInsets.all(20),
                children: [
                  box([
                    sectionHeader(
                      c,
                      end == null ? 'Set up focus session' : 'Stay focused',
                      icon: Icons.timer_outlined,
                      color: violet,
                    ),
                    if (end == null) ...[
                      TextFormField(
                        initialValue: topic,
                        decoration: const InputDecoration(labelText: 'Topic'),
                        onChanged: (s) => topic = s,
                      ),
                      TextFormField(
                        initialValue: minutes,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(
                          labelText: 'Minutes (1–180)',
                        ),
                        onChanged: (s) => setState(() => minutes = s),
                      ),
                      wrap([
                        for (final p in ['15', '25', '45', '60'])
                          ChoiceChip(
                            showCheckmark: false,
                            label: Text('${p}m'),
                            selected: minutes == p,
                            onSelected: (_) => setState(() => minutes = p),
                          ),
                      ]),
                      button(
                        'Start focus',
                        validMins
                            ? () => start(
                                DateTime.now().add(
                                  Duration(minutes: int.parse(minutes)),
                                ),
                              )
                            : null,
                        true,
                        Icons.play_arrow_rounded,
                      ),
                    ] else ...[
                      Center(child: subtitleText(c, topic, align: TextAlign.center)),
                      Center(
                        child: Stack(
                          alignment: Alignment.center,
                          children: [
                            SizedBox.square(
                              dimension: 200,
                              child: CircularProgressIndicator(
                                strokeWidth: 10,
                                strokeCap: StrokeCap.round,
                                backgroundColor:
                                    Theme.of(c).colorScheme.primaryContainer,
                                value: (remaining / totalSecs).clamp(0.0, 1.0),
                              ),
                            ),
                            heading(
                              remaining == 0
                                  ? 'Done!'
                                  : '${remaining ~/ 60}:${(remaining % 60).toString().padLeft(2, '0')}',
                              34,
                            ),
                          ],
                        ),
                      ),
                    ],
                    outlinedBtn(remaining == 0 ? 'Back' : 'End early', () async {
                      if (remaining == 0 ||
                          await confirm(c, 'End this session early?')) {
                        await vault.delete(key: key);
                        if (c.mounted) Navigator.pop(c);
                      }
                    }),
                  ]),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class Voice extends StatefulWidget {
  final TextEditingController text;
  const Voice(this.text, {super.key});
  @override
  State<Voice> createState() => _Voice();
}

class _Voice extends State<Voice> {
  final stt = SpeechToText();
  bool listening = false;
  @override
  void dispose() {
    if (listening) stt.stop();
    super.dispose();
  }

  @override
  Widget build(BuildContext c) => IconButton(
    tooltip: 'Dictate',
    icon: Icon(
      listening ? Icons.stop_circle_rounded : Icons.mic_none_rounded,
      color: listening ? rose : null,
    ),
    onPressed: () async {
      if (listening) {
        await stt.stop();
        if (mounted) setState(() => listening = false);
        return;
      }
      final prefix = widget.text.text;
      if (await stt.initialize(
        onStatus: (s) {
          if (mounted) setState(() => listening = s == 'listening');
        },
        onError: (e) {
          if (mounted) toast(c, e.errorMsg);
        },
      )) {
        await stt.listen(
          onResult: (r) {
            if (mounted)
              widget.text.text = '$prefix ${r.recognizedWords}'.trim();
          },
        );
      } else if (mounted) {
        toast(c, 'Allow microphone access and enable speech recognition.');
      }
    },
  );
}

final speech = FlutterTts();

class Tutor extends StatefulWidget {
  final String initial;
  const Tutor({super.key, required this.initial});
  @override
  State<Tutor> createState() => _Tutor();
}

class _Tutor extends State<Tutor> {
  final input = TextEditingController(), scroll = ScrollController();
  final focusNode = FocusNode();
  String? cid;
  String mode = 'deep', level = 'intermediate', language = 'English';
  List<J> messages = [];
  List<String> docs = [];
  bool busy = false;
  CancelToken? token;
  @override
  void initState() {
    super.initState();
    input.text = widget.initial;
  }

  @override
  void dispose() {
    token?.cancel();
    input.dispose();
    scroll.dispose();
    focusNode.dispose();
    speech.stop();
    super.dispose();
  }

  void bottom() => WidgetsBinding.instance.addPostFrameCallback((_) {
    if (scroll.hasClients) scroll.jumpTo(scroll.position.maxScrollExtent);
  });

  Future<void> send() async {
    final q = input.text.trim();
    if (busy || q.isEmpty) return;
    setState(() {
      busy = true;
      messages.add({'role': 'user', 'content': q});
      input.clear();
    });
    bottom();
    token = CancelToken();
    try {
      final r = await api(
        'post /tutor/chat',
        body: {
          'message': q,
          'mode': mode,
          'language': language,
          'knowledge_level': level,
          'document_ids': docs,
          'use_rag': docs.isNotEmpty,
          if (cid != null) 'conversation_id': cid,
        },
        cancel: token,
      );
      if (!mounted) return;
      setState(() {
        messages.add({'role': 'assistant', 'content': r['answer']});
        cid = r['conversation_id'] ?? cid;
      });
      bottom();
    } catch (e) {
      if (mounted) {
        setState(() {
          if (messages.isNotEmpty && messages.last['role'] == 'user') {
            messages.removeLast();
          }
          input.text = q;
        });
        toast(context, message(e));
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  void reset() {
    token?.cancel();
    speech.stop();
    setState(() {
      messages = [];
      docs = [];
      cid = null;
      input.clear();
    });
  }

  void prefill(String starter) {
    setState(() {
      input.value = TextEditingValue(
        text: starter,
        selection: TextSelection.collapsed(offset: starter.length),
      );
    });
    focusNode.requestFocus();
  }

  @override
  Widget build(BuildContext c) {
    final cs = Theme.of(c).colorScheme;
    final starters = [
      ('Explain a concept', 'Break down a tough topic step by step', Icons.school_outlined, sky),
      ('Quiz me', 'Test your understanding with quick questions', Icons.quiz_outlined, amber),
      ('Solve a problem', 'Walk through a solution with explanations', Icons.calculate_outlined, emerald),
    ];
    return stack([
      // Clean single-line toolbar
      Row(
        spacing: 8,
        children: [
          outlinedBtn(
            'History',
            () => sheet(
              c,
              'History',
              Data(
                '/tutor/conversations',
                (v) => stack([
                  if (v is! Map || rows(v['items']).isEmpty)
                    subtitleText(c, 'No conversations yet.')
                  else
                    for (final t in rows(v['items']))
                      box([
                        InkWell(
                          onTap: () async {
                            final r = await perform(
                              c,
                              "get /tutor/conversations/${t['id']}",
                            );
                            if (r != null && mounted) {
                              Navigator.pop(c);
                              setState(() {
                                messages = rows(r['messages']);
                                cid = t['id'];
                                docs = List<String>.from(r['docs'] ?? []);
                                mode = r['mode'] ?? mode;
                              });
                              bottom();
                            }
                          },
                          child: Row(
                            children: [
                              if (t['pinned'] == true)
                                Padding(
                                  padding: const EdgeInsets.only(right: 6),
                                  child: Icon(Icons.push_pin, size: 15, color: cs.primary),
                                ),
                              Expanded(
                                child: heading(t['title'] ?? 'Conversation', 15),
                              ),
                              const Icon(Icons.chevron_right_rounded, size: 18),
                            ],
                          ),
                        ),
                        wrap([
                          outlinedBtn(
                            t['pinned'] == true ? 'Unpin' : 'Pin',
                            () => perform(
                              c,
                              "patch /tutor/conversations/${t['id']}",
                              body: {'pinned': t['pinned'] != true},
                            ),
                            icon: Icons.push_pin_outlined,
                          ),
                          outlinedBtn('Rename', () async {
                            final r = await action(
                              c,
                              'Rename',
                              'patch /tutor/conversations/{cid}',
                              {'cid': t['id'], 'title': t['title']},
                            );
                            if (c.mounted && r != null) sheet(c, 'Rename', Output(r));
                          }),
                          outlinedBtn(
                            'Delete',
                            () async {
                              if (await confirm(c, 'Delete conversation?') &&
                                  c.mounted) {
                                await perform(
                                  c,
                                  "delete /tutor/conversations/${t['id']}",
                                );
                                if (cid == t['id']) reset();
                              }
                            },
                            icon: Icons.delete_outline,
                          ),
                        ]),
                      ], gap: 8),
                ]),
              ),
            ),
            icon: Icons.history_rounded,
          ),
          button('+ New chat', reset, false, Icons.add_rounded),
          const Spacer(),
          IconButton.outlined(
            tooltip: 'Tutor preferences',
            style: IconButton.styleFrom(
              side: BorderSide(color: cs.outlineVariant),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(11)),
            ),
            icon: const Icon(Icons.tune_rounded, size: 19),
            onPressed: () => sheet(
              c,
              'Preferences',
              StatefulBuilder(
                builder: (_, change) => stack([
                  for (final k in ['mode', 'knowledge_level', 'language']) ...[
                    heading(label(k), 14),
                    tabs(
                      List<String>.from(
                        catalog['schemas']['TutorChatRequest']['properties'][k]['enum'],
                      ),
                      k == 'mode'
                          ? mode
                          : k == 'language'
                          ? language
                          : level,
                      (s) => change(() {
                        if (k == 'mode') {
                          mode = s;
                        } else if (k == 'language') {
                          language = s;
                        } else {
                          level = s;
                        }
                      }),
                    ),
                  ],
                ]),
              ),
            ),
          ),
        ],
      ),
      if (messages.isEmpty) ...[
        const SizedBox(height: 2),
        const Center(child: Mascot(height: 108)),
        Center(child: heading('What are we learning today?', 22)),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14),
          child: subtitleText(
            c,
            'Explore a concept, solve a problem, or study from your notes.',
            align: TextAlign.center,
          ),
        ),
        const SizedBox(height: 2),
        Wrap(
          spacing: 8,
          runSpacing: 6,
          alignment: WrapAlignment.center,
          children: [
            pillBadge(label(mode), violet, icon: Icons.auto_awesome_outlined),
            pillBadge(label(level), sky),
            pillBadge(language, emerald),
          ],
        ),
      ] else
        SizedBox(
          height: MediaQuery.sizeOf(c).height * 0.48,
          child: ListView(
            controller: scroll,
            children: [
              for (final m in messages)
                Align(
                  alignment: m['role'] == 'user'
                      ? Alignment.centerRight
                      : Alignment.centerLeft,
                  child: Container(
                    constraints: BoxConstraints(
                      maxWidth: MediaQuery.sizeOf(c).width * 0.85,
                    ),
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: m['role'] == 'user'
                          ? cs.primaryContainer
                          : cs.surface,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(
                        color: m['role'] == 'user'
                            ? cs.primary.withValues(alpha: 0.25)
                            : cs.outlineVariant,
                      ),
                    ),
                    child: stack([
                      Text(
                        m['role'] == 'user' ? 'YOU' : 'STUDYMIND AI',
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 0.7,
                          color: cs.primary,
                        ),
                      ),
                      Output(m['content']),
                      if (m['role'] != 'user')
                        wrap([
                          TextButton.icon(
                            style: TextButton.styleFrom(
                              visualDensity: VisualDensity.compact,
                            ),
                            onPressed: () => speech.speak('${m['content']}'),
                            icon: const Icon(Icons.volume_up_outlined, size: 15),
                            label: const Text('Listen'),
                          ),
                          TextButton.icon(
                            style: TextButton.styleFrom(
                              visualDensity: VisualDensity.compact,
                            ),
                            onPressed: () => speech.stop(),
                            icon: const Icon(Icons.stop_circle_outlined, size: 15),
                            label: const Text('Stop'),
                          ),
                          TextButton.icon(
                            style: TextButton.styleFrom(
                              visualDensity: VisualDensity.compact,
                            ),
                            onPressed: () async {
                              final profile = await perform(c, 'get /studio');
                              if (profile == null || !c.mounted) return;
                              final saved = rows(profile['bookmarks']);
                              if (saved.any((x) => x['text'] == m['content'])) {
                                toast(c, 'Already saved in Documents');
                                return;
                              }
                              final r = await perform(
                                c,
                                'patch /studio',
                                body: {
                                  'bookmarks': [
                                    {
                                      'title': m['content']
                                          .toString()
                                          .split('\n')
                                          .first,
                                      'text': m['content'],
                                    },
                                    ...saved,
                                  ],
                                },
                              );
                              if (c.mounted && r != null)
                                toast(c, 'Saved in Documents');
                            },
                            icon: const Icon(Icons.bookmark_border_rounded, size: 15),
                            label: const Text('Save'),
                          ),
                          TextButton.icon(
                            style: TextButton.styleFrom(
                              visualDensity: VisualDensity.compact,
                            ),
                            onPressed: () async {
                              final r = await action(
                                c,
                                'Save notes',
                                'post /notes/generate',
                                {'source_text': m['content']},
                              );
                              if (c.mounted && r != null) {
                                sheet(c, 'Save notes', Output(r));
                              }
                            },
                            icon: const Icon(Icons.note_add_outlined, size: 15),
                            label: const Text('Notes'),
                          ),
                        ]),
                    ], 8),
                  ),
                ),
              if (busy)
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Row(
                    spacing: 10,
                    children: [
                      const SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      ),
                      subtitleText(c, 'StudyMind is thinking…'),
                    ],
                  ),
                ),
            ],
          ),
        ),
      // Clean prompt composer card
      box([
        TextField(
          controller: input,
          focusNode: focusNode,
          minLines: 2,
          maxLines: 6,
          decoration: InputDecoration(
            hintText: cid == null ? 'Ask a study question…' : 'Ask a follow-up…',
            border: InputBorder.none,
            enabledBorder: InputBorder.none,
            focusedBorder: InputBorder.none,
            filled: false,
            contentPadding: EdgeInsets.zero,
            suffixIcon: Voice(input),
          ),
        ),
        if (docs.isNotEmpty)
          wrap([
            for (final d in docs)
              InputChip(
                avatar: const Icon(Icons.description_outlined, size: 15),
                label: Text('Document ${docs.indexOf(d) + 1}'),
                onDeleted: () => setState(() => docs.remove(d)),
              ),
          ]),
        const Divider(height: 1),
        Row(
          spacing: 8,
          children: [
            outlinedBtn(
              'Attach',
              () async {
                final r = await action(
                  c,
                  'Attach file',
                  'post /tutor/index-document',
                );
                if (mounted && r?['document_id'] != null)
                  setState(() => docs.add(r['document_id']));
              },
              icon: Icons.attach_file_rounded,
            ),
            outlinedBtn(
              'Quiz',
              () async {
                final r = await action(c, 'Create quiz', 'post /tutor/quiz', {
                  if (input.text.trim().isNotEmpty) 'topic': input.text.trim(),
                });
                if (r != null && mounted) {
                  sheet(context, 'Interactive quiz', InteractiveQuiz(data: r));
                }
              },
              icon: Icons.quiz_outlined,
            ),
            const Spacer(),
            if (busy)
              outlinedBtn('Stop', () => token?.cancel(), icon: Icons.stop_rounded)
            else
              IconButton.filled(
                style: IconButton.styleFrom(
                  backgroundColor: violet,
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                onPressed: send,
                icon: const Icon(Icons.arrow_upward_rounded, size: 20),
              ),
          ],
        ),
      ], padding: const EdgeInsets.fromLTRB(14, 12, 14, 12), gap: 10),
      if (messages.isEmpty)
        stack([
          for (final s in starters)
            InkWell(
              borderRadius: BorderRadius.circular(15),
              onTap: () => prefill('${s.$1}: '),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 11),
                decoration: BoxDecoration(
                  color: cs.surface,
                  borderRadius: BorderRadius.circular(15),
                  border: Border.all(color: cs.outlineVariant),
                ),
                child: Row(
                  children: [
                    Container(
                      width: 34,
                      height: 34,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: s.$4.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Icon(s.$3, size: 18, color: s.$4),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            s.$1,
                            style: const TextStyle(
                              fontWeight: FontWeight.w700,
                              fontSize: 13.5,
                            ),
                          ),
                          Text(
                            s.$2,
                            style: TextStyle(
                              fontSize: 12,
                              color: cs.onSurfaceVariant,
                            ),
                          ),
                        ],
                      ),
                    ),
                    Icon(
                      Icons.chevron_right_rounded,
                      size: 18,
                      color: cs.onSurfaceVariant,
                    ),
                  ],
                ),
              ),
            ),
        ], 8),
    ], 14);
  }
}
