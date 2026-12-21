part of 'main.dart';

Widget banner(String title, String detail, String cta, VoidCallback onTap) =>
    Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [Color(0xff4931b3), Color(0xff7956ea)],
        ),
        borderRadius: BorderRadius.circular(24),
      ),
      child: DefaultTextStyle.merge(
        style: const TextStyle(color: Colors.white),
        child: stack([
          heading(title, 24),
          Text(detail),
          Align(
            alignment: Alignment.centerLeft,
            child: FilledButton.tonal(onPressed: onTap, child: Text(cta)),
          ),
        ]),
      ),
    );
String studyLink(String text) => '/tutor?ask=${Uri.encodeQueryComponent(text)}';

class Dashboard extends StatelessWidget {
  const Dashboard({super.key});
  @override
  Widget build(BuildContext c) => stack([
    Data(
      '/users/profile',
      (v) => banner(
        'Welcome, ${(v['display_name'] ?? auth.currentUser?.displayName ?? 'student').split(' ').first}',
        MaterialLocalizations.of(c).formatFullDate(DateTime.now()),
        'Semester planner →',
        () => c.go('/semester'),
      ),
    ),
    wrap([
      for (final id in ['tutor', 'coding', 'studio', 'notes'])
        ActionChip(
          avatar: Icon(icons[id], size: 18),
          label: Text(pageInfo(id)['title']),
          onPressed: () => c.go('/$id'),
        ),
      ActionChip(
        label: const Text('Focus'),
        avatar: const Icon(Icons.timer_outlined, size: 18),
        onPressed: () => focus(c),
      ),
      ActionChip(
        label: const Text('Flashcards'),
        onPressed: () => c.go('/studio?tab=Flashcards'),
      ),
      ActionChip(
        label: const Text('Exam'),
        onPressed: () => c.go('/studio?tab=Exam'),
      ),
    ]),
    Data(
      '/semester/current',
      (v) => box([heading('Today’s sessions'), sessions(c, v, date())]),
    ),
    Data('/reports/weekly', (v) {
      final m = v['metrics'] ?? {}, subjects = rows(v['subject_performance']);
      return box([
        heading('This week'),
        Row(
          children: [
            for (final k in [
              'total_study_hours',
              'completed_sessions',
              'missed_sessions',
            ])
              Expanded(
                child: stack([
                  heading('${m[k] ?? '—'}', 22),
                  Text(
                    label(k)
                        .replaceAll(' sessions', '')
                        .replaceAll('Total study', 'Study'),
                  ),
                ]),
              ),
          ],
        ),
        if (subjects.isNotEmpty) ...[
          heading('Weekly hours by subject'),
          SizedBox(
            height: 150,
            child: BarChart(
              BarChartData(
                titlesData: const FlTitlesData(show: false),
                borderData: FlBorderData(show: false),
                barGroups: [
                  for (int i = 0; i < subjects.length; i++)
                    BarChartGroupData(
                      x: i,
                      barRods: [
                        BarChartRodData(
                          toY: (subjects[i]['hours'] as num).toDouble(),
                          width: 18,
                          color: violet,
                        ),
                      ],
                    ),
                ],
              ),
            ),
          ),
          for (final x in subjects) Text("${x['subject']} · ${x['hours']} h"),
        ],
        button('View reports', () => c.go('/reports')),
      ]);
    }),
    Data(
      '/users/recommendations',
      (v) => box([
        heading('Study recommendations'),
        Output(v),
        tool(c, 'Predict performance', 'post /users/predict-performance'),
      ]),
    ),
    Data(
      '/reports/monthly',
      (v) => box([
        heading('Monthly subject progress'),
        for (final x in rows(v['subject_performance'])) ...[
          Text("${x['subject']} · ${x['completion_rate']}%"),
          LinearProgressIndicator(value: (x['completion_rate'] ?? 0) / 100),
        ],
      ]),
    ),
  ]);
}

Widget tool(
  BuildContext c,
  String title,
  String op, [
  J seed = const {},
  bool primary = false,
]) => button(title, () async {
  final r = await action(c, title, op, seed);
  if (c.mounted && r != null) sheet(c, title, Output(r));
}, primary);
Widget sessions(BuildContext c, dynamic v, String d) {
  final list =
      rows(v['sessions']).where((s) => s['scheduled_date'] == d).toList()
        ..sort((a, b) => a['start_time'].compareTo(b['start_time']));
  if (list.isEmpty) return const Text('No sessions scheduled for this day.');
  return stack([
    for (final s in list)
      stack([
        Text(
          "${s['start_time']} · ${s['duration_minutes']} min · ${s['subject']}",
        ),
        heading(s['topic'], 17),
        if (s['status'] == 'completed')
          const Text('✓ Completed', style: TextStyle(color: Colors.green))
        else
          wrap([
            button('Study', () => c.go(studyLink("Teach me ${s['topic']}"))),
            button('Focus', () => focus(c, s)),
            button(
              'Complete',
              () => perform(c, "post /semester/sessions/${s['id']}/complete"),
              true,
            ),
          ]),
        const Divider(),
      ]),
  ]);
}

class Planner extends StatefulWidget {
  const Planner({super.key});
  @override
  State<Planner> createState() => _Planner();
}

class _Planner extends State<Planner> {
  DateTime selected = DateTime.now();
  final ids = <String>{};
  String mode = 'Agenda';
  @override
  Widget build(BuildContext c) => stack([
    box([
      heading('Semester study plan'),
      Data(
        '/studio/materials',
        (v) => wrap([
          for (final s in rows(
            v['items'],
          ).where((x) => x['kind'] == 'syllabus'))
            FilterChip(
              label: Text(s['name']),
              selected: ids.contains(s['id']),
              onSelected: (b) =>
                  setState(() => b ? ids.add(s['id']) : ids.remove(s['id'])),
            ),
        ]),
      ),
      wrap([
        tool(c, 'Generate plan', 'post /semester/generate', {
          'syllabus_ids': ids.toList(),
        }, true),
        button('Syllabus', () => c.go('/syllabus')),
        button('AI study plan', () => c.go('/studio?tab=Agent')),
      ]),
    ]),
    Data(
      '/semester/current',
      (v) => box([
        heading(v['plan']?['title'] ?? 'Schedule'),
        if (v['plan'] != null)
          tool(c, 'Reschedule', 'post /semester/reschedule', {
            'plan_id': v['plan']['id'],
            'missed_session_ids': [
              for (final x in rows(v['sessions']))
                if (x['scheduled_date'].compareTo(date()) < 0 &&
                    x['status'] != 'completed')
                  x['id'],
            ],
          }),
        tabs(['Agenda', 'Calendar'], mode, (s) => setState(() => mode = s)),
        if (mode == 'Calendar')
          TableCalendar<J>(
            firstDay: DateTime(1900),
            lastDay: DateTime(2150),
            focusedDay: selected,
            headerStyle: const HeaderStyle(formatButtonVisible: false),
            selectedDayPredicate: (d) => isSameDay(d, selected),
            eventLoader: (d) => rows(
              v['sessions'],
            ).where((x) => x['scheduled_date'] == date(d)).toList(),
            onDaySelected: (d, _) => setState(() => selected = d),
          )
        else
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              for (final i in [-1, 0, 1])
                button(
                  ['←', 'Today', '→'][i + 1],
                  () => setState(
                    () => selected = i == 0
                        ? DateTime.now()
                        : selected.add(Duration(days: i)),
                  ),
                ),
            ],
          ),
        heading(date(selected)),
        sessions(c, v, date(selected)),
        Output(v['plan']?['unscheduled_topics']),
      ]),
    ),
  ]);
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
  late String topic = widget.s['topic'] ?? 'Independent study',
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
          topic = v['topic'];
          minutes = v['minutes'];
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
  Widget build(BuildContext c) => PopScope(
    canPop: remaining == 0,
    child: Scaffold(
      body: SafeArea(
        child: Center(
          child: ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.all(24),
            children: [
              box([
                heading('Focus session', 24),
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
                      labelText: 'Minutes · 1–180',
                    ),
                    onChanged: (s) => setState(() => minutes = s),
                  ),
                  button(
                    'Start focus',
                    ((int.tryParse(minutes) ?? 0) >= 1 &&
                            (int.tryParse(minutes) ?? 0) <= 180)
                        ? () => start(
                            DateTime.now().add(
                              Duration(minutes: int.parse(minutes)),
                            ),
                          )
                        : null,
                    true,
                  ),
                ] else ...[
                  Text(topic),
                  Center(
                    child: Stack(
                      alignment: Alignment.center,
                      children: [
                        SizedBox.square(
                          dimension: 200,
                          child: CircularProgressIndicator(
                            strokeWidth: 10,
                            value: remaining / (int.parse(minutes) * 60),
                          ),
                        ),
                        heading(
                          remaining == 0
                              ? 'Complete'
                              : '${remaining ~/ 60}:${(remaining % 60).toString().padLeft(2, '0')}',
                          32,
                        ),
                      ],
                    ),
                  ),
                ],
                button(remaining == 0 ? 'Back' : 'End early', () async {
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
  );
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
    icon: Icon(listening ? Icons.stop_circle : Icons.mic_none),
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
    speech.stop();
    super.dispose();
  }

  void bottom() => WidgetsBinding.instance.addPostFrameCallback((_) {
    if (scroll.hasClients) scroll.jumpTo(scroll.position.maxScrollExtent);
  });
  Future<void> send() async {
    final q = input.text.trim();
    if (busy || q.isEmpty) return;
    setState(() => busy = true);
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
        messages.addAll([
          {'role': 'user', 'content': q},
          {'role': 'assistant', 'content': r['answer']},
        ]);
        cid = r['conversation_id'] ?? cid;
        if (input.text.trim() == q) input.clear();
      });
      bottom();
    } catch (e) {
      if (mounted) toast(context, message(e));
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

  @override
  Widget build(BuildContext c) => stack([
    wrap([
      button(
        'History',
        () => sheet(
          c,
          'History',
          Data(
            '/tutor/conversations',
            (v) => stack([
              if (rows(v['items']).isEmpty) const Text('No conversations yet.'),
              for (final t in rows(v['items']))
                box([
                  button(t['title'] ?? 'Conversation', () async {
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
                  }),
                  wrap([
                    button(
                      t['pinned'] == true ? 'Unpin' : 'Pin',
                      () => perform(
                        c,
                        "patch /tutor/conversations/${t['id']}",
                        body: {'pinned': t['pinned'] != true},
                      ),
                    ),
                    tool(c, 'Rename', 'patch /tutor/conversations/{cid}', {
                      'cid': t['id'],
                      'title': t['title'],
                    }),
                    button('Delete', () async {
                      if (await confirm(c, 'Delete conversation?') &&
                          c.mounted) {
                        await perform(
                          c,
                          "delete /tutor/conversations/${t['id']}",
                        );
                        if (cid == t['id']) reset();
                      }
                    }),
                  ]),
                ]),
            ]),
          ),
        ),
      ),
      button('+ New chat', reset, true),
      IconButton(
        icon: const Icon(Icons.tune),
        onPressed: () => sheet(
          c,
          'Preferences',
          StatefulBuilder(
            builder: (_, change) => stack([
              for (final k in ['mode', 'knowledge_level', 'language']) ...[
                heading(label(k)),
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
    ]),
    if (messages.isEmpty) ...[
      const Mascot(),
      Center(child: heading('What are we learning today?', 22)),
      const Text(
        'Explore a concept, solve a problem, or study from your notes.',
        textAlign: TextAlign.center,
      ),
    ] else
      SizedBox(
        height: MediaQuery.sizeOf(c).height * .43,
        child: ListView(
          controller: scroll,
          children: [
            for (final m in messages)
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: box([
                  heading(m['role'] == 'user' ? 'You' : 'StudyMind', 15),
                  Output(m['content']),
                  if (m['role'] != 'user')
                    wrap([
                      button('Listen', () => speech.speak(m['content'])),
                      button('Stop', () => speech.stop()),
                      button('Bookmark', () async {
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
                      }),
                      tool(c, 'Save notes', 'post /notes/generate', {
                        'source_text': m['content'],
                      }),
                    ]),
                ]),
              ),
          ],
        ),
      ),
    box([
      TextField(
        controller: input,
        minLines: 2,
        maxLines: 6,
        decoration: InputDecoration(
          hintText: cid == null ? 'Ask a study question…' : 'Ask a follow-up…',
          suffixIcon: Voice(input),
        ),
      ),
      wrap([
        button('Attach file', () async {
          final r = await action(
            c,
            'Attach file',
            'post /tutor/index-document',
          );
          if (mounted && r?['document_id'] != null)
            setState(() => docs.add(r['document_id']));
        }),
        button('Quiz', () async {
          final r = await action(c, 'Create quiz', 'post /tutor/quiz', {
            'topic': input.text,
          });
          if (r != null && mounted) sheet(context, 'Quiz', Output(r));
        }),
        if (busy)
          button('Cancel', () => token?.cancel())
        else
          IconButton.filled(
            onPressed: send,
            icon: const Icon(Icons.arrow_upward),
          ),
      ]),
      for (final d in docs)
        InputChip(
          label: Text('Document ${docs.indexOf(d) + 1}'),
          onDeleted: () => setState(() => docs.remove(d)),
        ),
      if (busy) const LinearProgressIndicator(),
    ]),
    if (messages.isEmpty)
      wrap([
        for (final s in ['Explain a concept', 'Quiz me', 'Solve a problem'])
          button(s, () => input.text = '$s · '),
      ]),
  ]);
}
