part of 'main.dart';

class Studio extends StatefulWidget {
  final String tab;
  final Map<String, String> args;
  const Studio({super.key, required this.tab, this.args = const {}});
  @override
  State<Studio> createState() => _Studio();
}

class _Studio extends State<Studio> {
  late String tab = widget.tab;
  final topic = TextEditingController(), answer = TextEditingController();
  dynamic feedback;
  String search = '';
  bool flipped = false;
  int index = 0;
  @override
  void dispose() {
    topic.dispose();
    answer.dispose();
    speech.stop();
    super.dispose();
  }

  Future<void> teach(bool review) async {
    if (topic.text.trim().isEmpty || review && answer.text.trim().isEmpty) {
      toast(context, 'Enter your topic and explanation first.');
      return;
    }
    final prompt = review
        ? 'Review my explanation of ${topic.text}. Identify correct points, errors and missing ideas. Give a better example and a follow-up question. My explanation: ${answer.text}'
        : 'Teach me ${topic.text} step by step with a worked example and practice questions.';
    final r = await perform(
      context,
      'post /tutor/chat',
      body: {'message': prompt, 'use_rag': false},
    );
    if (r != null && mounted) {
      setState(() => feedback = r['answer']);
      if (review) await speech.speak('${feedback ?? ''}');
    }
  }

  Widget _workshopTile(
    BuildContext c,
    String title,
    String desc,
    IconData icon,
    Color color,
    String task, {
    bool useTopic = true,
  }) {
    final cs = Theme.of(c).colorScheme;
    return InkWell(
      borderRadius: BorderRadius.circular(14),
      onTap: () async {
        final r = await action(c, title, 'post /studio/workshop', {
          if (useTopic && topic.text.trim().isNotEmpty) 'topic': topic.text.trim(),
          'task': task,
        });
        if (c.mounted && r != null) sheet(c, title, Output(r));
      },
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: cs.secondaryContainer.withValues(alpha: 0.7),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: cs.outlineVariant),
        ),
        child: Row(
          children: [
            Container(
              width: 36,
              height: 36,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: color.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Icon(icon, size: 18, color: color),
            ),
            const SizedBox(width: 11),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: const TextStyle(
                      fontWeight: FontWeight.w700,
                      fontSize: 13.5,
                    ),
                  ),
                  Text(
                    desc,
                    style: TextStyle(
                      fontSize: 11.5,
                      color: cs.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
            ),
            Icon(Icons.chevron_right_rounded, size: 18, color: cs.onSurfaceVariant),
          ],
        ),
      ),
    );
  }

  Widget cards(dynamic v) {
    final cs = Theme.of(context).colorScheme;
    final list = (v is Map ? rows(v['cards']) : <J>[])
      ..sort(
        (a, b) => (a['due'] ?? '')
            .toString()
            .compareTo((b['due'] ?? '').toString()),
      );
    final due = list
        .where((x) => (x['due'] ?? '').toString().compareTo(date()) <= 0)
        .length;
    final x = list.isEmpty ? null : list[index % list.length];
    final gradeColors = {
      'again': rose,
      'hard': amber,
      'good': emerald,
      'easy': sky,
      'delete': const Color(0xff64748b),
    };
    return box([
      sectionHeader(
        context,
        'Review deck',
        icon: Icons.style_outlined,
        color: sky,
        badge: '$due due · ${list.length} total',
      ),
      if (x == null)
        Center(
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 16),
            child: subtitleText(context, 'Generate your first deck to start active recall.'),
          ),
        )
      else ...[
        Row(
          children: [
            pillBadge('${x['topic'] ?? 'General'}', violet),
            const Spacer(),
            Text(
              '${index % list.length + 1} / ${list.length} · Due ${x['due'] ?? date()}',
              style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant),
            ),
          ],
        ),
        InkWell(
          borderRadius: BorderRadius.circular(20),
          onTap: () => setState(() => flipped = !flipped),
          child: AnimatedSwitcher(
            duration: const Duration(milliseconds: 300),
            transitionBuilder: (child, a) => AnimatedBuilder(
              animation: a,
              builder: (_, w) => Transform(
                alignment: Alignment.center,
                transform: Matrix4.identity()
                  ..setEntry(3, 2, .001)
                  ..rotateY((1 - a.value) * math.pi / 2),
                child: w,
              ),
              child: child,
            ),
            child: Container(
              key: ValueKey('${x['id']}$flipped'),
              width: double.infinity,
              padding: const EdgeInsets.all(24),
              constraints: const BoxConstraints(minHeight: 190),
              decoration: BoxDecoration(
                color: flipped ? cs.surface : cs.primaryContainer,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(
                  color: flipped
                      ? emerald.withValues(alpha: 0.45)
                      : cs.primary.withValues(alpha: 0.25),
                  width: 1.4,
                ),
              ),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                spacing: 10,
                children: [
                  pillBadge(
                    flipped ? 'ANSWER' : 'QUESTION',
                    flipped ? emerald : violet,
                  ),
                  heading(
                    '${x[flipped ? 'back' : 'front'] ?? ''}',
                    19,
                  ),
                  Text(
                    'Tap to ${flipped ? 'show question' : 'reveal answer'}',
                    style: TextStyle(fontSize: 11.5, color: cs.onSurfaceVariant),
                  ),
                ],
              ),
            ),
          ),
        ),
        Row(
          children: [
            outlinedBtn(
              'Prev',
              () => setState(() {
                flipped = false;
                index = (index + list.length - 1) % list.length;
              }),
              icon: Icons.chevron_left_rounded,
            ),
            const Spacer(),
            button(
              flipped ? 'Show front' : 'Flip card',
              () => setState(() => flipped = !flipped),
              false,
              Icons.flip_rounded,
            ),
            const Spacer(),
            outlinedBtn(
              'Next',
              () => setState(() {
                flipped = false;
                index++;
              }),
              icon: Icons.chevron_right_rounded,
            ),
          ],
        ),
        wrap([
          for (final grade in [
            if (flipped && (x['due'] ?? '').toString().compareTo(date()) <= 0) ...[
              'again',
              'hard',
              'good',
              'easy',
            ],
            'delete',
          ])
            OutlinedButton(
              style: OutlinedButton.styleFrom(
                foregroundColor: gradeColors[grade],
                side: BorderSide(
                  color: (gradeColors[grade] ?? cs.outline).withValues(alpha: 0.4),
                ),
              ),
              onPressed: () async {
                if (grade == 'delete' &&
                    !await confirm(context, 'Remove this card?'))
                  return;
                if (!mounted) return;
                await perform(
                  context,
                  "post /studio/cards/${x['id']}",
                  body: {'grade': grade},
                );
                if (mounted)
                  setState(() {
                    index = 0;
                    flipped = false;
                  });
              },
              child: Text(label(grade)),
            ),
        ]),
      ],
    ]);
  }

  @override
  Widget build(BuildContext c) => stack([
    tabs(
      const [
        'Learn',
        'Agent',
        'Flashcards',
        'Exam',
        'Documents',
        'Insights',
        'Focus',
        'Code',
        'Rooms',
        'Career',
        'Whiteboard',
      ],
      tab,
      (s) {
        speech.stop();
        setState(() {
          tab = s;
          feedback = null;
        });
      },
    ),
    switch (tab) {
      'Learn' => stack([
        box([
          sectionHeader(
            c,
            'Learn by teaching',
            icon: Icons.psychology_outlined,
            color: violet,
          ),
          subtitleText(
            c,
            'Explain a concept in your own words to uncover gaps and strengthen recall.',
          ),
          TextField(
            controller: topic,
            decoration: const InputDecoration(
              labelText: 'Topic',
              hintText: 'e.g. Binary Search Trees, Thermodynamics…',
              prefixIcon: Icon(Icons.topic_outlined, size: 19),
            ),
          ),
          Row(
            children: [
              outlinedBtn(
                'Teach me',
                () => teach(false),
                icon: Icons.school_outlined,
              ),
              const SizedBox(width: 8),
              subtitleText(c, 'Get a guided walkthrough'),
            ],
          ),
          TextField(
            controller: answer,
            maxLength: 3400,
            minLines: 4,
            maxLines: 9,
            decoration: InputDecoration(
              labelText: 'Explain it in your words',
              alignLabelWithHint: true,
              suffixIcon: Voice(answer),
            ),
          ),
          Row(
            spacing: 8,
            children: [
              Expanded(
                child: button(
                  'Review my explanation',
                  () => teach(true),
                  true,
                  Icons.auto_awesome_rounded,
                ),
              ),
              IconButton.outlined(
                tooltip: 'Stop audio',
                style: IconButton.styleFrom(
                  minimumSize: const Size(44, 42),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                onPressed: () => speech.stop(),
                icon: const Icon(Icons.stop_rounded, size: 20),
              ),
            ],
          ),
        ]),
        if (feedback != null)
          box([
            sectionHeader(
              c,
              'AI feedback',
              icon: Icons.auto_awesome_rounded,
              color: emerald,
              trailing: TextButton.icon(
                onPressed: () => speech.speak('$feedback'),
                icon: const Icon(Icons.volume_up_outlined, size: 16),
                label: const Text('Listen'),
              ),
            ),
            Output(feedback),
          ]),
        box([
          sectionHeader(
            c,
            'Quick workshop tools',
            icon: Icons.build_outlined,
            color: sky,
          ),
          _workshopTile(
            c,
            'Podcast script',
            'Turn this topic into a conversational audio script',
            Icons.podcasts_rounded,
            const Color(0xffdb2777),
            'podcast',
          ),
          _workshopTile(
            c,
            'Revision sheet',
            'Condensed high-yield summary for exam prep',
            Icons.summarize_outlined,
            amber,
            'revision',
          ),
          _workshopTile(
            c,
            'Formula sheet',
            'Key equations, definitions, and units at a glance',
            Icons.functions_rounded,
            emerald,
            'formulas',
          ),
        ], gap: 9),
      ], 14),
      'Agent' => banner(
        'Adaptive study plan',
        'Pick your syllabus, daily time budget, and exam date to generate a smart schedule.',
        'Build study plan →',
        () async {
          final r = await action(c, 'Build study plan', 'post /studio/plan', {});
          if (c.mounted && r != null) sheet(c, 'Build study plan', Output(r));
        },
      ),
      'Flashcards' => stack([
        wrap([
          tool(
            c,
            'Generate deck',
            'post /studio/generate-cards',
            {},
            true,
            Icons.auto_awesome_rounded,
          ),
          outlinedBtn('Add cards', () async {
            final r = await action(c, 'Add cards', 'post /studio/cards');
            if (c.mounted && r != null) sheet(c, 'Add cards', Output(r));
          }, icon: Icons.add_rounded),
        ]),
        Data('/studio', cards),
      ]),
      'Exam' => Exam(
        seed: {
          for (final k in ['kind', 'topic', 'item_id'])
            if (widget.args[k] != null) k: widget.args[k],
        },
      ),
      'Documents' => stack([
        Data(
          '/studio',
          (v) => box([
            for (final key in ['bookmarks', 'annotations'])
              ExpansionTile(
                title: Row(
                  children: [
                    Text(label(key), style: const TextStyle(fontWeight: FontWeight.w600)),
                    const SizedBox(width: 8),
                    pillBadge('${v is Map ? rows(v[key]).length : 0}', violet),
                  ],
                ),
                children: [
                  if (v is! Map || rows(v[key]).isEmpty)
                    Padding(
                      padding: const EdgeInsets.all(12),
                      child: subtitleText(c, 'Nothing saved yet.'),
                    )
                  else
                    for (final x in rows(v[key]))
                      Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: box([
                          Output(x),
                          Align(
                            alignment: Alignment.centerRight,
                            child: outlinedBtn('Remove', () async {
                              if (await confirm(c, 'Remove saved item?') &&
                                  c.mounted)
                                await perform(
                                  c,
                                  'patch /studio',
                                  body: {
                                    key: rows(v[key])
                                        .where((item) => item != x)
                                        .toList(),
                                  },
                                );
                            }, icon: Icons.delete_outline),
                          ),
                        ]),
                      ),
                ],
              ),
          ], padding: const EdgeInsets.all(8)),
        ),
        Row(
          spacing: 8,
          children: [
            Expanded(
              child: TextField(
                decoration: const InputDecoration(
                  hintText: 'Search study material',
                  prefixIcon: Icon(Icons.search_rounded, size: 20),
                ),
                onSubmitted: (s) => setState(() => search = s.trim()),
              ),
            ),
            if (search.isNotEmpty)
              outlinedBtn('Clear', () => setState(() => search = '')),
          ],
        ),
        Data(
          search.isEmpty
              ? '/studio/materials'
              : '/studio/search?q=${Uri.encodeQueryComponent(search)}',
          (v) => stack([
            if (v is! Map || rows(v['items']).isEmpty)
              box([Center(child: subtitleText(c, 'No materials found.'))])
            else
              for (final x in rows(v['items']))
                box([
                  Row(
                    children: [
                      Expanded(
                        child: heading(
                          '${x['name'] ?? x['title'] ?? x['kind'] ?? 'Material'}',
                          16,
                        ),
                      ),
                      if (x['pdf'] == true) pillBadge('PDF', rose),
                    ],
                  ),
                  if ((x['subject'] ?? x['snippet'] ?? '').toString().isNotEmpty)
                    subtitleText(c, '${x['subject'] ?? x['snippet']}'),
                  wrap([
                    for (final pdf in [false, if (x['pdf'] == true) true])
                      outlinedBtn(
                        pdf ? 'Open PDF' : 'Read',
                        () async {
                          final r = await perform(
                            c,
                            "get /studio/materials/${x['kind']}/${x['id']}${pdf ? '?pdf=true' : ''}",
                          );
                          if (!pdf && c.mounted && r != null)
                            sheet(c, 'Document', Reader(x, r['text'] ?? ''));
                        },
                        icon: pdf ? Icons.picture_as_pdf_outlined : Icons.menu_book_outlined,
                      ),
                    if (x['kind'] == 'note' && x['pdf'] == true)
                      outlinedBtn(
                        'Index for tutor',
                        () => perform(c, "post /studio/index/${x['id']}"),
                        icon: Icons.auto_awesome_outlined,
                      ),
                    outlinedBtn('Make cards', () async {
                      final r = await action(
                        c,
                        'Make cards',
                        'post /studio/generate-cards',
                        {
                          'kind': x['kind'],
                          'item_id': x['id'],
                          'topic': x['name'],
                        },
                      );
                      if (c.mounted && r != null) sheet(c, 'Make cards', Output(r));
                    }, icon: Icons.style_outlined),
                  ]),
                ]),
          ]),
        ),
      ]),
      'Insights' => Data(
        '/studio',
        (v) => box([
          sectionHeader(
            c,
            'Study activity',
            icon: Icons.insights_rounded,
            color: violet,
            trailing: TextButton(
              onPressed: () => c.go('/reports'),
              child: const Text('Reports →'),
            ),
          ),
          Output(
            v is Map ? (<String, dynamic>{...v}..remove('cards')) : v,
          ),
        ]),
      ),
      'Focus' => banner(
        'Focus session',
        'Choose a topic, keep your screen awake, and stay in deep focus.',
        'Start focus →',
        () => focus(c),
      ),
      'Code' => const Practice(),
      'Rooms' => Module(pageInfo('rooms')),
      'Career' => stack([
        box([
          sectionHeader(
            c,
            'Placement preparation',
            icon: Icons.work_outline_rounded,
            color: violet,
            trailing: TextButton(
              onPressed: () => c.go('/portfolio'),
              child: const Text('Portfolio →'),
            ),
          ),
          _workshopTile(c, 'Resume review', 'Polish bullet points & ATS score', Icons.description_outlined, sky, 'resume', useTopic: false),
          _workshopTile(c, 'Skill gap analysis', 'Compare skills vs target roles', Icons.analytics_outlined, emerald, 'skills', useTopic: false),
          _workshopTile(c, 'Project ideas', 'High-impact portfolio projects', Icons.lightbulb_outline_rounded, amber, 'projects', useTopic: false),
          _workshopTile(c, 'Career roadmap', 'Week-by-week prep plan', Icons.map_outlined, violet, 'roadmap', useTopic: false),
          _workshopTile(c, 'Aptitude drill', 'Quant, logical & verbal prep', Icons.calculate_outlined, const Color(0xff0d9488), 'aptitude', useTopic: false),
          _workshopTile(c, 'Mock interview', 'Practice technical & HR answers', Icons.record_voice_over_outlined, const Color(0xffdb2777), 'interview', useTopic: false),
          _workshopTile(c, 'GitHub audit', 'Strengthen your profile & repos', Icons.code_rounded, emerald, 'github', useTopic: false),
          _workshopTile(c, 'Prep calendar', 'Timeline for placement season', Icons.calendar_today_outlined, sky, 'calendar', useTopic: false),
        ], gap: 9),
        box([const Tracker()]),
      ], 14),
      _ => box([
        sectionHeader(c, 'Sketch pad', icon: Icons.draw_outlined, color: violet),
        const Board(),
        outlinedBtn('Diagram tutor', () async {
          final r = await action(c, 'Diagram tutor', 'post /studio/workshop', {
            'task': 'whiteboard',
          });
          if (c.mounted && r != null) sheet(c, 'Diagram tutor', Output(r));
        }, icon: Icons.auto_awesome_outlined),
      ]),
    },
  ], 14);
}

class Tracker extends StatefulWidget {
  const Tracker({super.key});
  @override
  State<Tracker> createState() => _Tracker();
}

class _Tracker extends State<Tracker> {
  final entry = TextEditingController();
  DateTime chosen = DateTime.now();
  @override
  void dispose() {
    entry.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext c) => Data('/studio', (v) {
    final list = v is Map ? rows(v['applications']) : <J>[];
    Future<void> save(List<J> updated) async {
      final ok = await perform(
        c,
        'patch /studio',
        body: {'applications': updated},
      );
      if (ok != null && mounted) entry.clear();
    }

    return stack([
      sectionHeader(
        c,
        'Application tracker',
        icon: Icons.track_changes_rounded,
        color: emerald,
        badge: '${list.length}',
      ),
      TextField(
        controller: entry,
        decoration: const InputDecoration(
          labelText: 'Company and role',
          hintText: 'e.g. Google · SWE Intern',
        ),
      ),
      wrap([
        outlinedBtn(
          date(chosen),
          () async {
            final d = await showDatePicker(
              context: c,
              firstDate: DateTime(2000),
              lastDate: DateTime(2150),
              initialDate: chosen,
            );
            if (mounted && d != null) setState(() => chosen = d);
          },
          icon: Icons.calendar_today_outlined,
        ),
        button(
          'Add application',
          () {
            if (entry.text.trim().isNotEmpty)
              save([
                ...list,
                {
                  'role': entry.text.trim(),
                  'date': date(chosen),
                  'status': 'Applied',
                },
              ]);
          },
          true,
          Icons.add_rounded,
        ),
      ]),
      for (final x in list)
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: Theme.of(c).colorScheme.secondaryContainer.withValues(alpha: 0.6),
            borderRadius: BorderRadius.circular(13),
            border: Border.all(color: Theme.of(c).colorScheme.outlineVariant),
          ),
          child: stack([
            Row(
              children: [
                Expanded(child: heading('${x['role'] ?? 'Role'}', 14.5)),
                subtitleText(c, '${x['date'] ?? ''}'),
              ],
            ),
            tabs(
              const [
                'Applied',
                'Interview',
                'Offer',
                'Rejected',
                'Withdrawn',
                'Remove',
              ],
              '${x['status'] ?? 'Applied'}',
              (s) async {
                if (s == 'Remove' && !await confirm(c, 'Remove application?'))
                  return;
                if (mounted)
                  save([
                    for (final row in list)
                      if (row != x)
                        row
                      else if (s != 'Remove')
                        {...x, 'status': s},
                  ]);
              },
            ),
          ], 8),
        ),
    ]);
  });
}

class Exam extends StatefulWidget {
  final J seed;
  const Exam({super.key, this.seed = const {}});
  @override
  State<Exam> createState() => _Exam();
}

class _Exam extends State<Exam> {
  J? exam;
  dynamic result;
  List<int> answers = [];
  Timer? timer, save;
  int left = 0;
  bool submitting = false;
  final key = 'exam-${auth.currentUser?.uid}';
  @override
  void initState() {
    super.initState();
    vault.read(key: key).then((s) {
      if (mounted && s != null) {
        final j = jsonDecode(s);
        start(j['exam'], List<int>.from(j['answers']));
      }
    });
  }

  void persist() {
    vault.write(
      key: key,
      value: jsonEncode({'exam': exam, 'answers': answers}),
    );
  }

  void start(J x, List<int> a) {
    exam = x;
    result = null;
    answers = a;
    persist();
    void tick() {
      final endTs = ((x['end'] as num?) ?? 0).toDouble();
      setState(
        () => left = math.max(
          0,
          (endTs - DateTime.now().millisecondsSinceEpoch / 1000).ceil(),
        ),
      );
      if (left == 0) {
        timer?.cancel();
        submit();
      }
    }

    timer = Timer.periodic(const Duration(seconds: 1), (_) => tick());
    tick();
  }

  Future<void> submit() async {
    if (submitting || exam == null) return;
    submitting = true;
    save?.cancel();
    final r = await perform(
      context,
      "post /studio/exams/${exam!['id']}",
      body: {'answers': answers},
    );
    submitting = false;
    if (r != null) {
      timer?.cancel();
      vault.delete(key: key);
      if (mounted)
        setState(() {
          exam = null;
          result = r;
        });
    }
  }

  @override
  void dispose() {
    timer?.cancel();
    save?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext c) {
    final cs = Theme.of(c).colorScheme;
    final qs = rows(exam?['questions']);
    return box([
      if (exam == null) ...[
        sectionHeader(c, 'Timed exam', icon: Icons.quiz_outlined, color: amber),
        subtitleText(
          c,
          'Simulate real exam pressure with a countdown timer, autosave, and instant grading.',
        ),
        button(
          'Start timed exam',
          () async {
            final x = await action(
              c,
              'Start timed exam',
              'post /studio/exams',
              widget.seed,
            );
            if (mounted && x != null)
              start(x, List.filled(rows(x['questions']).length, -1));
          },
          true,
          Icons.play_arrow_rounded,
        ),
        if (result != null) Output(result),
      ] else ...[
        Row(
          children: [
            pillBadge(
              '${left ~/ 60}:${(left % 60).toString().padLeft(2, '0')} left',
              left < 60 ? rose : violet,
              icon: Icons.timer_outlined,
            ),
            const Spacer(),
            button('Submit', submit, true, Icons.send_rounded),
          ],
        ),
        ClipRRect(
          borderRadius: BorderRadius.circular(99),
          child: LinearProgressIndicator(
            minHeight: 7,
            value: answers.where((x) => x >= 0).length / math.max(1, qs.length),
          ),
        ),
        for (int i = 0; i < qs.length; i++) ...[
          const Divider(),
          heading("${i + 1}. ${qs[i]['question'] ?? ''}", 15.5),
          for (int j = 0; j < (qs[i]['options'] as List? ?? []).length; j++)
            Builder(
              builder: (_) {
                final selected = answers[i] == j;
                return InkWell(
                  borderRadius: BorderRadius.circular(12),
                  onTap: left < 1 || submitting
                      ? null
                      : () {
                          setState(() => answers[i] = j);
                          persist();
                          save?.cancel();
                          save = Timer(const Duration(milliseconds: 600), () async {
                            try {
                              await api(
                                "put /studio/exams/${exam!['id']}/draft",
                                body: {'answers': answers},
                              );
                            } catch (e) {
                              if (mounted) toast(context, message(e));
                            }
                          });
                        },
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
                    decoration: BoxDecoration(
                      color: selected ? cs.primaryContainer : cs.secondaryContainer,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: selected ? cs.primary : cs.outlineVariant,
                        width: selected ? 1.5 : 1,
                      ),
                    ),
                    child: Row(
                      spacing: 10,
                      children: [
                        Icon(
                          selected
                              ? Icons.radio_button_checked
                              : Icons.radio_button_unchecked,
                          size: 18,
                          color: selected ? cs.primary : cs.onSurfaceVariant,
                        ),
                        Expanded(child: Text('${qs[i]['options'][j]}')),
                      ],
                    ),
                  ),
                );
              },
            ),
        ],
      ],
    ]);
  }
}

class Practice extends StatefulWidget {
  const Practice({super.key});
  @override
  State<Practice> createState() => _Practice();
}

class _Practice extends State<Practice> {
  String track = 'placement', q = '', difficulty = 'All', status = 'Any';
  J? active;
  final stars = <String>{};
  final key = 'stars-${auth.currentUser?.uid}';
  @override
  void initState() {
    super.initState();
    vault.read(key: key).then((s) {
      if (s != null && mounted)
        setState(() => stars.addAll(List<String>.from(jsonDecode(s))));
    });
  }

  @override
  Widget build(BuildContext c) {
    if (active != null)
      return Compiler(active!, () => setState(() => active = null));
    Color diffColor(String d) => switch (d) {
      'easy' => emerald,
      'medium' => amber,
      'hard' => rose,
      _ => violet,
    };
    return stack([
      tabs(
        const ['placement', 'college', 'history'],
        track,
        (s) => setState(() => track = s),
      ),
      if (track == 'history')
        Data('/coding/history', (v) => records(c, v, 'history'))
      else ...[
        wrap([
          button(
            'Free compiler',
            () => setState(() => active = {}),
            true,
            Icons.terminal_rounded,
          ),
          outlinedBtn(
            'New challenge',
            () async {
              final r = await action(c, 'New challenge', 'post /coding/generate');
              if (mounted && r != null)
                setState(() => active = r['challenge'] ?? r);
            },
            icon: Icons.auto_awesome_outlined,
          ),
        ]),
        Daily(
          key: ValueKey(track),
          track: track,
          open: (x) => setState(() => active = x),
        ),
        TextField(
          decoration: const InputDecoration(
            hintText: 'Search problems and topics',
            prefixIcon: Icon(Icons.search_rounded, size: 20),
          ),
          onChanged: (s) => setState(() => q = s.toLowerCase()),
        ),
        tabs(
          const ['All', 'easy', 'medium', 'hard'],
          difficulty,
          (s) => setState(() => difficulty = s),
        ),
        tabs(
          const ['Any', 'Solved', 'Attempted', 'Todo', 'Saved', 'Important'],
          status,
          (s) => setState(() => status = s),
        ),
        Data('/coding/practice', (v) {
          final bank = (v is Map ? rows(v['items']) : <J>[])
              .where((x) => x['track'] == track)
              .toList();
          String grade(J x) => v['progress']?[x['id']]?['best'] == 100
              ? 'Solved'
              : v['progress']?[x['id']] != null
              ? 'Attempted'
              : 'Todo';
          final filtered = bank
              .where(
                (x) =>
                    (difficulty == 'All' || x['difficulty'] == difficulty) &&
                    (status == 'Any' ||
                        status == grade(x) ||
                        status == 'Saved' && stars.contains(x['id']) ||
                        status == 'Important' && x['important'] == true) &&
                    "${x['title']} ${x['topic']}".toLowerCase().contains(q),
              )
              .toList();
          final solved = bank.where((x) => grade(x) == 'Solved').length;
          return box([
            sectionHeader(
              c,
              'Problem bank',
              icon: Icons.code_rounded,
              color: emerald,
              badge: '$solved / ${bank.length} solved',
            ),
            if (bank.isNotEmpty)
              ClipRRect(
                borderRadius: BorderRadius.circular(99),
                child: LinearProgressIndicator(
                  minHeight: 6,
                  value: solved / math.max(1, bank.length),
                ),
              ),
            if (filtered.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 10),
                child: subtitleText(c, 'No matching questions.'),
              ),
            for (final t in filtered.map((x) => '${x['topic'] ?? 'General'}').toSet())
              ExpansionTile(
                title: Text(t, style: const TextStyle(fontWeight: FontWeight.w600)),
                children: [
                  for (final x in filtered.where((x) => '${x['topic'] ?? 'General'}' == t))
                    ListTile(
                      title: Text(
                        '${x['title'] ?? 'Problem'}',
                        style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13.5),
                      ),
                      subtitle: Padding(
                        padding: const EdgeInsets.only(top: 4),
                        child: wrap([
                          pillBadge(
                            '${x['difficulty'] ?? 'medium'}',
                            diffColor('${x['difficulty'] ?? 'medium'}'),
                          ),
                          pillBadge(grade(x), grade(x) == 'Solved' ? emerald : sky),
                          if (x['marks'] != null)
                            pillBadge('${x['marks']} marks', amber),
                        ]),
                      ),
                      leading: grade(x) == 'Solved'
                          ? const Icon(Icons.check_circle_rounded, color: emerald)
                          : const Icon(Icons.circle_outlined, size: 20),
                      trailing: IconButton(
                        icon: Icon(
                          stars.contains(x['id'])
                              ? Icons.star_rounded
                              : Icons.star_border_rounded,
                          color: stars.contains(x['id']) ? amber : null,
                        ),
                        onPressed: () {
                          setState(() {
                            if (!stars.add(x['id'])) stars.remove(x['id']);
                          });
                          vault.write(
                            key: key,
                            value: jsonEncode(stars.toList()),
                          );
                        },
                      ),
                      onTap: () => setState(() => active = x),
                    ),
                ],
              ),
          ]);
        }),
      ],
    ], 14);
  }
}

class Daily extends StatefulWidget {
  final String track;
  final ValueChanged<J> open;
  const Daily({super.key, required this.track, required this.open});
  @override
  State<Daily> createState() => _Daily();
}

class _Daily extends State<Daily> {
  late Future<dynamic> batch = load();
  final goal = TextEditingController();
  Future<dynamic> load() => api(
    'post /studio/daily',
    body: {
      'track': widget.track,
      'day': date(),
      if (goal.text.trim().isNotEmpty) 'goal': goal.text,
    },
  );
  @override
  void dispose() {
    goal.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext c) => box([
    sectionHeader(c, 'Daily practice', icon: Icons.bolt_rounded, color: amber),
    TextField(
      controller: goal,
      decoration: InputDecoration(
        hintText: 'Target company or exam',
        suffixIcon: IconButton(
          icon: const Icon(Icons.refresh_rounded),
          onPressed: () => setState(() => batch = load()),
        ),
      ),
    ),
    FutureBuilder(
      future: batch,
      builder: (c, s) {
        if (s.hasError) return subtitleText(c, message(s.error!));
        if (!s.hasData) return const LinearProgressIndicator();
        final list = s.data is Map ? rows(s.data['items']) : <J>[];
        if (list.isEmpty) return subtitleText(c, 'No daily picks yet.');
        return stack([
          for (final x in list)
            ListTile(
              dense: true,
              tileColor: Theme.of(c).colorScheme.secondaryContainer,
              title: Text(
                '${x['title'] ?? 'Challenge'}',
                style: const TextStyle(fontWeight: FontWeight.w600),
              ),
              trailing: const Icon(Icons.chevron_right_rounded, size: 18),
              onTap: () => widget.open(x),
            ),
        ], 6);
      },
    ),
  ]);
}

class Compiler extends StatefulWidget {
  final J x;
  final VoidCallback back;
  const Compiler(this.x, this.back, {super.key});
  @override
  State<Compiler> createState() => _Compiler();
}

class _Compiler extends State<Compiler> {
  String lang = 'python', provider = 'judge0';
  final code = TextEditingController(), stdin = TextEditingController();
  dynamic result;
  String get key => "code-${auth.currentUser?.uid}-${widget.x['id']}-$lang";
  void restore() async {
    final k = key;
    final v = await vault.read(key: k);
    if (mounted && k == key) code.text = v ?? '';
  }

  @override
  void initState() {
    super.initState();
    lang = widget.x['language'] ?? 'python';
    stdin.text = rows(widget.x['examples']).firstOrNull?['input'] ?? '';
    restore();
  }

  @override
  void dispose() {
    code.dispose();
    stdin.dispose();
    super.dispose();
  }

  Future<void> run(bool submit) async {
    final r = await perform(
      context,
      submit ? 'post /coding/submit' : 'post /studio/run',
      body: {
        'provider': provider,
        'language': lang,
        if (submit) ...{
          'challenge_id': widget.x['id'],
          'source_code': code.text,
        } else ...{
          'source': code.text,
          'stdin': stdin.text,
        },
      },
    );
    if (mounted) setState(() => result = r);
  }

  @override
  Widget build(BuildContext c) => box([
    Align(
      alignment: Alignment.centerLeft,
      child: outlinedBtn('Problems', widget.back, icon: Icons.arrow_back_rounded),
    ),
    heading('${widget.x['title'] ?? 'Free compiler'}', 19),
    if (widget.x['description'] != null) Output(widget.x['description']),
    if (widget.x['examples'] != null) Output(widget.x['examples']),
    tabs(const ['python', 'java', 'c', 'cpp'], lang, (s) {
      setState(() => lang = s);
      restore();
    }),
    tabs(const ['judge0', 'wandbox'], provider, (s) => setState(() => provider = s)),
    TextField(
      controller: code,
      autocorrect: false,
      enableSuggestions: false,
      minLines: 10,
      maxLines: 24,
      style: const TextStyle(fontFamily: 'monospace', fontSize: 13),
      onChanged: (s) => vault.write(key: key, value: s),
      decoration: const InputDecoration(
        labelText: 'Source code',
        alignLabelWithHint: true,
      ),
    ),
    TextField(
      controller: stdin,
      maxLines: 3,
      decoration: const InputDecoration(labelText: 'Standard input'),
    ),
    wrap([
      button('Run', () => run(false), true, Icons.play_arrow_rounded),
      if (widget.x['id'] != null)
        button('Submit', () => run(true), false, Icons.check_circle_outline),
      outlinedBtn('AI help', () async {
        final r = await action(c, 'AI help', 'post /coding/explain', {
          'language': lang,
          'source_code': code.text,
          'compiler_output': result == null ? '' : jsonEncode(result),
        });
        if (c.mounted && r != null) sheet(c, 'AI help', Output(r));
      }, icon: Icons.auto_awesome_outlined),
      outlinedBtn(
        'Hint',
        () => c.go(
          studyLink(
            "Explain how to approach ${widget.x['title'] ?? 'this code'} without giving the full answer. ${widget.x['description'] ?? code.text}",
          ),
        ),
        icon: Icons.lightbulb_outline_rounded,
      ),
    ]),
    if (result != null) Output(result),
  ]);
}

/// Resolves the correct option index from an AI quiz question payload.
/// Supports letter ("A"/"B"/"C"/"D"), numeric index (0..N), or exact text match.
int resolveQuizCorrectIndex(J q) {
  final options = (q['options'] as List? ?? []).map((e) => '$e').toList();
  if (options.isEmpty) return -1;
  final raw = q['correct_answer'] ?? q['answer'] ?? q['correct'];
  if (raw is int && raw >= 0 && raw < options.length) return raw;
  final text = '${raw ?? ''}'.trim();
  if (text.isEmpty) return -1;
  final asInt = int.tryParse(text);
  if (asInt != null && asInt >= 0 && asInt < options.length) return asInt;
  final upper = text.toUpperCase();
  final letterMatch = RegExp(r'^([A-Z])[\).\:\s]*$').firstMatch(upper);
  if (letterMatch != null) {
    final idx = letterMatch.group(1)!.codeUnitAt(0) - 65;
    if (idx >= 0 && idx < options.length) return idx;
  }
  final prefixMatch = RegExp(r'^([A-Z])[\).\:]').firstMatch(upper);
  if (prefixMatch != null) {
    final idx = prefixMatch.group(1)!.codeUnitAt(0) - 65;
    if (idx >= 0 && idx < options.length) return idx;
  }
  final exact = options.indexWhere(
    (o) => o.trim().toLowerCase() == text.toLowerCase(),
  );
  if (exact >= 0) return exact;
  return options.indexWhere(
    (o) => o.trim().toLowerCase().contains(text.toLowerCase()),
  );
}

class InteractiveQuiz extends StatefulWidget {
  final dynamic data;
  const InteractiveQuiz({super.key, required this.data});
  @override
  State<InteractiveQuiz> createState() => _InteractiveQuiz();
}

class _InteractiveQuiz extends State<InteractiveQuiz> {
  late final String topic =
      (widget.data is Map ? widget.data['topic'] : null)?.toString() ??
      'Practice Quiz';
  late final List<J> questions =
      widget.data is Map ? rows(widget.data['questions']) : <J>[];
  final Map<int, int> chosen = {};
  int current = 0;
  bool finished = false;

  int get score {
    var s = 0;
    for (final e in chosen.entries) {
      if (e.key < questions.length &&
          e.value == resolveQuizCorrectIndex(questions[e.key])) {
        s++;
      }
    }
    return s;
  }

  void restart() => setState(() {
    chosen.clear();
    current = 0;
    finished = false;
  });

  @override
  Widget build(BuildContext c) {
    final cs = Theme.of(c).colorScheme;
    if (questions.isEmpty) {
      return box([
        sectionHeader(c, topic, icon: Icons.quiz_outlined, color: amber),
        Output(widget.data),
      ]);
    }
    if (finished) {
      final total = questions.length;
      final pct = (score / math.max(1, total) * 100).round();
      final tone = pct >= 80
          ? emerald
          : pct >= 50
          ? amber
          : rose;
      final mistakes = <String>[
        for (int i = 0; i < total; i++)
          if (chosen[i] != resolveQuizCorrectIndex(questions[i]))
            '${questions[i]['question'] ?? ''}',
      ];
      return stack([
        box([
          Center(
            child: Stack(
              alignment: Alignment.center,
              children: [
                SizedBox.square(
                  dimension: 120,
                  child: CircularProgressIndicator(
                    value: score / math.max(1, total),
                    strokeWidth: 9,
                    strokeCap: StrokeCap.round,
                    backgroundColor: tone.withValues(alpha: 0.16),
                    color: tone,
                  ),
                ),
                Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    heading('$pct%', 26, tone),
                    Text(
                      '$score / $total',
                      style: TextStyle(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          Center(
            child: heading(
              pct >= 80
                  ? 'Excellent mastery!'
                  : pct >= 50
                  ? 'Good progress — keep going!'
                  : 'Review the explanations below',
              18,
            ),
          ),
          wrap([
            button('Retry quiz', restart, true, Icons.refresh_rounded),
            if (mistakes.isNotEmpty)
              outlinedBtn(
                'Ask tutor about mistakes',
                () {
                  Navigator.maybePop(c);
                  router.go(
                    studyLink(
                      'Help me understand these questions on $topic:\n- ${mistakes.take(5).join('\n- ')}',
                    ),
                  );
                },
                icon: Icons.auto_awesome_outlined,
              ),
          ]),
        ]),
        for (int i = 0; i < total; i++)
          Builder(
            builder: (_) {
              final q = questions[i];
              final opts = (q['options'] as List? ?? [])
                  .map((e) => '$e')
                  .toList();
              final right = resolveQuizCorrectIndex(q);
              final pick = chosen[i];
              final ok = pick == right;
              return box([
                Row(
                  children: [
                    pillBadge(
                      'Q${i + 1}',
                      ok ? emerald : rose,
                      icon: ok ? Icons.check_rounded : Icons.close_rounded,
                    ),
                    const SizedBox(width: 8),
                    Expanded(child: heading('${q['question'] ?? ''}', 14.5)),
                  ],
                ),
                if (pick != null && pick < opts.length)
                  Text(
                    'Your answer: ${opts[pick]}',
                    style: TextStyle(
                      fontSize: 12.5,
                      color: ok ? emerald : rose,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                if (!ok && right >= 0 && right < opts.length)
                  Text(
                    'Correct answer: ${opts[right]}',
                    style: const TextStyle(
                      fontSize: 12.5,
                      color: emerald,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                if ((q['explanation'] ?? '').toString().isNotEmpty)
                  subtitleText(c, '${q['explanation']}'),
              ], gap: 6);
            },
          ),
      ], 12);
    }

    final q = questions[current];
    final opts = (q['options'] as List? ?? []).map((e) => '$e').toList();
    final right = resolveQuizCorrectIndex(q);
    final selected = chosen[current];
    final answered = selected != null;
    return stack([
      Row(
        children: [
          pillBadge('Q${current + 1} / ${questions.length}', violet),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              topic,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 12.5,
                fontWeight: FontWeight.w600,
                color: cs.onSurfaceVariant,
              ),
            ),
          ),
          pillBadge('Score $score', emerald, icon: Icons.star_rounded),
        ],
      ),
      ClipRRect(
        borderRadius: BorderRadius.circular(99),
        child: LinearProgressIndicator(
          minHeight: 7,
          value: (current + 1) / math.max(1, questions.length),
        ),
      ),
      box([
        heading('${q['question'] ?? ''}', 16.5),
        for (int i = 0; i < opts.length; i++)
          Builder(
            builder: (_) {
              final isPick = selected == i;
              final isRight = i == right;
              Color bg = cs.secondaryContainer;
              Color border = cs.outlineVariant;
              Color fg = cs.onSurface;
              IconData ic = Icons.circle_outlined;
              if (answered) {
                if (isRight) {
                  bg = emerald.withValues(alpha: 0.14);
                  border = emerald;
                  fg = emerald;
                  ic = Icons.check_circle_rounded;
                } else if (isPick) {
                  bg = rose.withValues(alpha: 0.14);
                  border = rose;
                  fg = rose;
                  ic = Icons.cancel_rounded;
                }
              } else if (isPick) {
                bg = cs.primaryContainer;
                border = cs.primary;
                fg = cs.primary;
              }
              return InkWell(
                borderRadius: BorderRadius.circular(13),
                onTap: answered ? null : () => setState(() => chosen[current] = i),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 180),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 13,
                    vertical: 12,
                  ),
                  decoration: BoxDecoration(
                    color: bg,
                    borderRadius: BorderRadius.circular(13),
                    border: Border.all(
                      color: border,
                      width: answered && (isRight || isPick) ? 1.6 : 1,
                    ),
                  ),
                  child: Row(
                    spacing: 10,
                    children: [
                      Icon(ic, size: 19, color: answered && (isRight || isPick) ? fg : cs.onSurfaceVariant),
                      Expanded(
                        child: Text(
                          opts[i],
                          style: TextStyle(
                            fontSize: 13.5,
                            fontWeight: answered && (isRight || isPick)
                                ? FontWeight.w700
                                : FontWeight.w500,
                            color: answered && (isRight || isPick) ? fg : cs.onSurface,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              );
            },
          ),
        if (answered && (q['explanation'] ?? '').toString().isNotEmpty)
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: (selected == right ? emerald : amber).withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: (selected == right ? emerald : amber).withValues(alpha: 0.35),
              ),
            ),
            child: stack([
              Text(
                selected == right ? 'CORRECT!' : 'EXPLANATION',
                style: TextStyle(
                  fontSize: 10.5,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 0.6,
                  color: selected == right ? emerald : amber,
                ),
              ),
              Text(
                '${q['explanation']}',
                style: const TextStyle(fontSize: 13, height: 1.4),
              ),
            ], 4),
          ),
      ], gap: 10),
      Wrap(
        spacing: 8,
        runSpacing: 8,
        alignment: WrapAlignment.spaceBetween,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          outlinedBtn(
            'Previous',
            current == 0 ? null : () => setState(() => current--),
            icon: Icons.chevron_left_rounded,
          ),
          button(
            current == questions.length - 1 ? 'See results' : 'Next question',
            answered
                ? () => setState(() {
                    if (current == questions.length - 1) {
                      finished = true;
                    } else {
                      current++;
                    }
                  })
                : null,
            true,
            current == questions.length - 1
                ? Icons.emoji_events_outlined
                : Icons.chevron_right_rounded,
          ),
        ],
      ),
    ], 12);
  }
}
