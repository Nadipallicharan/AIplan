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
  String? selected;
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
      if (review) await speech.speak(feedback);
    }
  }

  Widget cards(dynamic v) {
    final list = rows(v['cards'])..sort((a, b) => a['due'].compareTo(b['due']));
    final due = list.where((x) => x['due'].compareTo(date()) <= 0).length;
    final x = list.isEmpty ? null : list[index % list.length];
    return box([
      heading('$due due · ${list.length} cards'),
      if (x == null)
        const Text('Generate your first deck.')
      else ...[
        Text(
          "${x['topic']} · ${index % list.length + 1}/${list.length} · Due ${x['due']}",
        ),
        InkWell(
          onTap: () => setState(() => flipped = !flipped),
          child: AnimatedSwitcher(
            duration: const Duration(milliseconds: 350),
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
              padding: const EdgeInsets.all(22),
              constraints: const BoxConstraints(minHeight: 190),
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: Theme.of(context).colorScheme.primaryContainer,
                borderRadius: BorderRadius.circular(22),
              ),
              child: heading(x[flipped ? 'back' : 'front'], 20),
            ),
          ),
        ),
        wrap([
          button(
            '←',
            () => setState(() {
              flipped = false;
              index = (index + list.length - 1) % list.length;
            }),
          ),
          button('Flip card', () => setState(() => flipped = !flipped)),
          button(
            '→',
            () => setState(() {
              flipped = false;
              index++;
            }),
          ),
        ]),
        wrap([
          for (final grade in [
            if (flipped && x['due'].compareTo(date()) <= 0) ...[
              'again',
              'hard',
              'good',
              'easy',
            ],
            'delete',
          ])
            button(label(grade), () async {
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
            }),
        ]),
      ],
    ]);
  }

  @override
  Widget build(BuildContext c) => stack([
    tabs(
      [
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
      'Learn' => box([
        heading('Learn by teaching'),
        TextField(
          controller: topic,
          decoration: const InputDecoration(labelText: 'Topic'),
        ),
        button('Teach me', () => teach(false)),
        TextField(
          controller: answer,
          maxLength: 3400,
          minLines: 4,
          maxLines: 10,
          decoration: InputDecoration(
            labelText: 'Explain it in your words',
            suffixIcon: Voice(answer),
          ),
        ),
        wrap([
          button('Review my explanation', () => teach(true), true),
          button('Stop audio', () => speech.stop()),
        ]),
        Output(feedback),
        wrap([
          for (final task in ['podcast', 'revision', 'formulas'])
            tool(c, label(task), 'post /studio/workshop', {
              'topic': topic.text,
              'task': task,
            }),
        ]),
      ]),
      'Agent' => box([
        heading('Adaptive study plan'),
        const Text('Choose your syllabus, time budget and exam date.'),
        tool(c, 'Build study plan', 'post /studio/plan', {}, true),
        button('Open semester schedule', () => c.go('/semester')),
      ]),
      'Flashcards' => stack([
        wrap([
          tool(c, 'Generate deck', 'post /studio/generate-cards', {}, true),
          tool(c, 'Add cards', 'post /studio/cards'),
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
                title: Text(label(key)),
                children: [
                  if (rows(v[key]).isEmpty) const Text('Nothing saved yet.'),
                  for (final x in rows(v[key]))
                    box([
                      Output(x),
                      button('Remove', () async {
                        if (await confirm(c, 'Remove saved item?') && c.mounted)
                          await perform(
                            c,
                            'patch /studio',
                            body: {
                              key: rows(
                                v[key],
                              ).where((item) => item != x).toList(),
                            },
                          );
                      }),
                    ]),
                ],
              ),
          ]),
        ),
        TextField(
          decoration: const InputDecoration(
            labelText: 'Search study material',
            suffixIcon: Icon(Icons.search),
          ),
          onSubmitted: (s) => setState(() => search = s),
        ),
        button('Browse all', () => setState(() => search = '')),
        Data(
          search.isEmpty
              ? '/studio/materials'
              : '/studio/search?q=${Uri.encodeQueryComponent(search)}',
          (v) => stack([
            if (rows(v['items']).isEmpty) const Text('No materials found.'),
            for (final x in rows(v['items']))
              box([
                heading(x['name'] ?? x['title'] ?? x['kind']),
                Text(x['subject'] ?? x['snippet'] ?? ''),
                wrap([
                  for (final pdf in [false, if (x['pdf'] == true) true])
                    button(pdf ? 'Open PDF' : 'Read', () async {
                      final r = await perform(
                        c,
                        "get /studio/materials/${x['kind']}/${x['id']}${pdf ? '?pdf=true' : ''}",
                      );
                      if (!pdf && c.mounted && r != null)
                        sheet(c, 'Document', Reader(x, r['text'] ?? ''));
                    }),
                  if (x['kind'] == 'note' && x['pdf'] == true)
                    button(
                      'Index for tutor',
                      () => perform(c, "post /studio/index/${x['id']}"),
                    ),
                  tool(c, 'Make cards', 'post /studio/generate-cards', {
                    'kind': x['kind'],
                    'item_id': x['id'],
                    'topic': x['name'],
                  }),
                ]),
              ]),
          ]),
        ),
      ]),
      'Insights' => Data(
        '/studio',
        (v) => box([
          heading('Study activity'),
          Output(<String, dynamic>{...v}..remove('cards')),
          button('Reports', () => c.go('/reports')),
        ]),
      ),
      'Focus' => banner(
        'Focus session',
        'Choose a topic and set a timer.',
        'Start focus',
        () => focus(c),
      ),
      'Code' => const Practice(),
      'Rooms' => Module(pageInfo('rooms')),
      'Career' => box([
        heading('Placement preparation'),
        for (final t in [
          'resume',
          'skills',
          'projects',
          'roadmap',
          'aptitude',
          'interview',
          'github',
          'calendar',
        ])
          tool(c, label(t), 'post /studio/workshop', {'task': t}),
        button('Portfolio', () => c.go('/portfolio')),
        const Tracker(),
      ]),
      _ => box([
        heading('Sketch pad'),
        const Board(),
        tool(c, 'Diagram tutor', 'post /studio/workshop', {
          'task': 'whiteboard',
        }),
      ]),
    },
  ]);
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
    final list = rows(v['applications']);
    Future<void> save(List<J> updated) async {
      final ok = await perform(
        c,
        'patch /studio',
        body: {'applications': updated},
      );
      if (ok != null && mounted) entry.clear();
    }

    return stack([
      heading('Application tracker'),
      TextField(
        controller: entry,
        decoration: const InputDecoration(labelText: 'Company and role'),
      ),
      wrap([
        button(date(chosen), () async {
          final d = await showDatePicker(
            context: c,
            firstDate: DateTime(2000),
            lastDate: DateTime(2150),
            initialDate: chosen,
          );
          if (mounted && d != null) setState(() => chosen = d);
        }),
        button('Add application', () {
          if (entry.text.trim().isNotEmpty)
            save([
              ...list,
              {'role': entry.text, 'date': date(chosen), 'status': 'Applied'},
            ]);
        }),
      ]),
      for (final x in list)
        stack([
          Text("${x['role']} · ${x['date']}"),
          tabs(
            [
              'Applied',
              'Interview',
              'Offer',
              'Rejected',
              'Withdrawn',
              'Remove',
            ],
            x['status'] ?? 'Applied',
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
        ]),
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
      setState(
        () => left = math.max(
          0,
          (x['end'] - DateTime.now().millisecondsSinceEpoch / 1000).ceil()
              as int,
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
    final qs = rows(exam?['questions']);
    return box([
      if (exam == null) ...[
        button('Start timed exam', () async {
          final x = await action(
            c,
            'Start timed exam',
            'post /studio/exams',
            widget.seed,
          );
          if (mounted && x != null)
            start(x, List.filled(x['questions'].length, -1));
        }, true),
        Output(result),
      ] else ...[
        heading(
          '${left ~/ 60}:${(left % 60).toString().padLeft(2, '0')} remaining',
        ),
        LinearProgressIndicator(
          value: answers.where((x) => x >= 0).length / math.max(1, qs.length),
        ),
        button('Submit exam', submit, true),
        for (int i = 0; i < qs.length; i++) ...[
          heading("${i + 1}. ${qs[i]['question']}", 16),
          for (int j = 0; j < qs[i]['options'].length; j++)
            button(
              qs[i]['options'][j],
              left < 1 || submitting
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
              answers[i] == j,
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
    return stack([
      tabs(
        ['placement', 'college', 'history'],
        track,
        (s) => setState(() => track = s),
      ),
      if (track == 'history')
        Data('/coding/history', (v) => records(c, v, 'history'))
      else ...[
        wrap([
          button('Free compiler', () => setState(() => active = {}), true),
          button('New challenge', () async {
            final r = await action(c, 'New challenge', 'post /coding/generate');
            if (mounted && r != null)
              setState(() => active = r['challenge'] ?? r);
          }),
        ]),
        Daily(
          key: ValueKey(track),
          track: track,
          open: (x) => setState(() => active = x),
        ),
        TextField(
          decoration: const InputDecoration(
            labelText: 'Search problems and topics',
          ),
          onChanged: (s) => setState(() => q = s.toLowerCase()),
        ),
        tabs(
          ['All', 'easy', 'medium', 'hard'],
          difficulty,
          (s) => setState(() => difficulty = s),
        ),
        tabs(
          ['Any', 'Solved', 'Attempted', 'Todo', 'Saved', 'Important'],
          status,
          (s) => setState(() => status = s),
        ),
        Data('/coding/practice', (v) {
          final bank = rows(v['items']).where((x) => x['track'] == track);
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
          return box([
            heading(
              '${bank.where((x) => grade(x) == 'Solved').length} / ${bank.length} solved',
            ),
            if (filtered.isEmpty) const Text('No matching questions.'),
            for (final t in filtered.map((x) => x['topic']).toSet())
              ExpansionTile(
                title: Text(t),
                children: [
                  for (final x in filtered.where((x) => x['topic'] == t))
                    ListTile(
                      title: Text(x['title']),
                      subtitle: Text(
                        "${x['difficulty']} · ${grade(x)}${x['marks'] == null ? '' : ' · ${x['marks']} marks'}",
                      ),
                      leading: grade(x) == 'Solved'
                          ? const Icon(Icons.check_circle, color: Colors.green)
                          : null,
                      trailing: IconButton(
                        icon: Icon(
                          stars.contains(x['id'])
                              ? Icons.star
                              : Icons.star_border,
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
    ]);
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
    heading('Daily practice'),
    TextField(
      controller: goal,
      decoration: InputDecoration(
        hintText: 'Target company or exam',
        suffixIcon: IconButton(
          icon: const Icon(Icons.refresh),
          onPressed: () => setState(() => batch = load()),
        ),
      ),
    ),
    FutureBuilder(
      future: batch,
      builder: (c, s) => s.hasError
          ? Text(message(s.error!))
          : !s.hasData
          ? const LinearProgressIndicator()
          : stack([
              for (final x in rows(s.data['items']))
                button(x['title'], () => widget.open(x)),
            ]),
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
    button('← Problems', widget.back),
    heading(widget.x['title'] ?? 'Free compiler'),
    Output(widget.x['description']),
    Output(widget.x['examples']),
    tabs(['python', 'java', 'c', 'cpp'], lang, (s) {
      setState(() => lang = s);
      restore();
    }),
    tabs(['judge0', 'wandbox'], provider, (s) => setState(() => provider = s)),
    TextField(
      controller: code,
      autocorrect: false,
      enableSuggestions: false,
      minLines: 10,
      maxLines: 24,
      style: const TextStyle(fontFamily: 'monospace'),
      onChanged: (s) => vault.write(key: key, value: s),
      decoration: const InputDecoration(labelText: 'Source code'),
    ),
    TextField(
      controller: stdin,
      maxLines: 3,
      decoration: const InputDecoration(labelText: 'Standard input'),
    ),
    wrap([
      button('Run', () => run(false), true),
      if (widget.x['id'] != null) button('Submit', () => run(true)),
      tool(c, 'AI help', 'post /coding/explain', {
        'language': lang,
        'source_code': code.text,
        'compiler_output': result == null ? '' : jsonEncode(result),
      }),
      button(
        'Hint',
        () => c.go(
          studyLink(
            "Explain how to approach ${widget.x['title'] ?? 'this code'} without giving the full answer. ${widget.x['description'] ?? code.text}",
          ),
        ),
      ),
    ]),
    Output(result),
  ]);
}
