part of 'main.dart';

class ComparePapers extends StatefulWidget {
  const ComparePapers({super.key});
  @override
  State<ComparePapers> createState() => _Compare();
}

class _Compare extends State<ComparePapers> {
  final ids = <String>{};
  List<MapEntry<String, int>>? topics;
  @override
  Widget build(BuildContext c) => Data(
    '/studio/materials',
    (v) => box([
      heading('Compare past papers'),
      subtitleText(c, 'Select two to five analyzed papers for the same subject.'),
      for (final x in rows(v['items']).where((e) => e['kind'] == 'paper'))
        CheckboxListTile(
          title: Text(x['name']),
          value: ids.contains(x['id']),
          onChanged: (b) => setState(() {
            topics = null;
            if (b == true && ids.length < 5) {
              ids.add(x['id']);
            } else {
              ids.remove(x['id']);
            }
          }),
        ),
      button(
        'Compare',
        ids.length < 2
            ? null
            : () async {
                final count = <String, int>{};
                for (final id in ids.toList()) {
                  if (!mounted) return;
                  final r = await perform(
                    context,
                    'get /question-papers/$id/analysis',
                  );
                  if (r == null) return;
                  for (final q in rows(r['questions'])) {
                    final name = (q['topic'] ?? '').trim().toLowerCase();
                    if (name != '') count[name] = (count[name] ?? 0) + 1;
                  }
                }
                if (mounted)
                  setState(
                    () =>
                        topics = count.entries.toList()
                          ..sort((a, b) => b.value.compareTo(a.value)),
                  );
              },
      ),
      if (topics != null) ...[
        heading('Most frequent topics'),
        if (topics!.isEmpty) const Text('No topics found.'),
        for (final t in topics!)
          ListTile(
            title: Text(label(t.key)),
            subtitle: LinearProgressIndicator(
              value: t.value / topics!.first.value,
            ),
            trailing: Text('${t.value} questions'),
            onTap: () => c.go(studyLink('Teach me ${t.key} for my exam')),
          ),
      ],
    ]),
  );
}

class MapView extends StatefulWidget {
  final dynamic value;
  const MapView(this.value, {super.key});
  @override
  State<MapView> createState() => _Map();
}

class _Map extends State<MapView> {
  String? selected;
  @override
  Widget build(BuildContext c) {
    final data = widget.value is J ? widget.value : <String, dynamic>{};
    final nodes = rows(data['nodes']), edges = rows(data['edges']);
    if (nodes.isEmpty) return const SizedBox.shrink();
    final node = nodes.firstWhere(
      (n) => n['id'] == selected,
      orElse: () => nodes.first,
    );
    final linked = {
      for (final e in edges)
        if (e['source'] == node['id'])
          e['target']
        else if (e['target'] == node['id'])
          e['source'],
    };
    String name(J n) => n['label'] ?? n['data']?['label'] ?? 'Concept';
    return stack([
      heading('Explore concepts'),
      tabs(
        nodes.map(name).toList(),
        name(node),
        (s) => setState(
          () => selected = nodes.firstWhere((x) => name(x) == s)['id'],
        ),
      ),
      button(
        name(node),
        () => c.go(
          studyLink(
            'Explain ${name(node)} from fundamentals through examples and exam questions.',
          ),
        ),
        true,
      ),
      for (final n in nodes.where((x) => linked.contains(x['id'])))
        ListTile(
          leading: const Icon(Icons.subdirectory_arrow_right),
          title: Text(name(n)),
          onTap: () => setState(() => selected = n['id']),
          trailing: IconButton(
            icon: const Icon(Icons.auto_awesome),
            onPressed: () => c.go(
              studyLink('Explain ${name(n)} in relation to ${name(node)}'),
            ),
          ),
        ),
    ]);
  }
}

class PartnersView extends ConsumerWidget {
  const PartnersView({super.key});

  Future<void> _editProfile(BuildContext c, WidgetRef ref, [J? existing]) async {
    final saved = await action(
      c,
      existing == null ? 'Create partner profile' : 'Edit partner profile',
      'post /partners/profile',
      existing ?? {},
    );
    if (saved != null && c.mounted) {
      ref.invalidate(dataProvider('/studio/connections'));
      ref.invalidate(dataProvider('/partners/recommendations'));
      toast(c, 'Partner profile saved!');
    }
  }

  @override
  Widget build(BuildContext c, WidgetRef ref) {
    final cs = Theme.of(c).colorScheme;
    return Data('/studio/connections', (v) {
      final profile = v is Map && v['profile'] is J ? v['profile'] as J : null;
      final conns = v is Map ? rows(v['items']) : <J>[];
      return stack([
        // 1. My Study Partner Profile
        box([
          sectionHeader(
            c,
            'Study partner profile',
            icon: Icons.handshake_outlined,
            color: const Color(0xffea580c),
            trailing: profile != null
                ? TextButton(
                    onPressed: () => _editProfile(c, ref, profile),
                    child: const Text('Edit'),
                  )
                : null,
          ),
          if (profile == null) ...[
            subtitleText(
              c,
              'Create your learning profile with subjects, goals, and study times to get matched with compatible peers.',
            ),
            button(
              'Create partner profile',
              () => _editProfile(c, ref),
              true,
              Icons.person_add_outlined,
            ),
          ] else ...[
            Row(
              spacing: 10,
              children: [
                CircleAvatar(
                  radius: 20,
                  backgroundColor: cs.primaryContainer,
                  child: Text(
                    '${profile['display_name'] ?? 'S'}'
                        .trim()
                        .substring(0, 1)
                        .toUpperCase(),
                    style: TextStyle(
                      fontWeight: FontWeight.w800,
                      color: cs.primary,
                    ),
                  ),
                ),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      heading('${profile['display_name'] ?? 'Student'}', 15.5),
                      subtitleText(
                        c,
                        '${profile['preferred_language'] ?? 'English'} · ${label('${profile['learning_style'] ?? 'mixed'}')}',
                      ),
                    ],
                  ),
                ),
              ],
            ),
            if (profile['subjects'] is List &&
                (profile['subjects'] as List).isNotEmpty)
              wrap([
                for (final s in profile['subjects'] as List)
                  pillBadge('$s', violet),
              ]),
          ],
        ]),

        // 2. Connections (Incoming / Outgoing / Accepted)
        box([
          sectionHeader(
            c,
            'Connections',
            icon: Icons.people_outline_rounded,
            color: sky,
            badge: '${conns.length}',
          ),
          if (conns.isEmpty)
            subtitleText(c, 'No invitations or accepted partners yet.')
          else
            for (final x in conns)
              Builder(
                builder: (_) {
                  final p = x['partner'] is J ? x['partner'] as J : <String, dynamic>{};
                  final incoming = x['incoming'] == true;
                  final accepted = x['status'] == 'accepted';
                  return Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: cs.secondaryContainer.withValues(alpha: 0.65),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: cs.outlineVariant),
                    ),
                    child: stack([
                      Row(
                        children: [
                          CircleAvatar(
                            radius: 18,
                            backgroundColor: (accepted ? emerald : sky)
                                .withValues(alpha: 0.14),
                            child: Text(
                              '${p['display_name'] ?? 'S'}'
                                  .trim()
                                  .substring(0, 1)
                                  .toUpperCase(),
                              style: TextStyle(
                                fontWeight: FontWeight.w800,
                                color: accepted ? emerald : sky,
                              ),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                heading('${p['display_name'] ?? 'Student'}', 14.5),
                                if ((p['preferred_language'] ?? '').toString().isNotEmpty)
                                  subtitleText(c, '${p['preferred_language']} · ${label('${p['learning_style'] ?? 'mixed'}')}'),
                              ],
                            ),
                          ),
                          pillBadge(
                            accepted
                                ? 'Connected'
                                : incoming
                                ? 'Incoming'
                                : 'Pending',
                            accepted
                                ? emerald
                                : incoming
                                ? amber
                                : sky,
                          ),
                        ],
                      ),
                      if ((x['message'] ?? '').toString().isNotEmpty)
                        subtitleText(c, '"${x['message']}"'),
                      wrap([
                        if (accepted)
                          button(
                            'Messages',
                            () => sheet(c, 'Messages', Messages(x)),
                            true,
                            Icons.chat_bubble_outline,
                          )
                        else if (incoming) ...[
                          button(
                            'Accept',
                            () async {
                              final r = await perform(
                                c,
                                'post /partners/accept',
                                body: {'match_id': x['id']},
                              );
                              if (r != null && c.mounted) {
                                ref.invalidate(dataProvider('/studio/connections'));
                                toast(c, 'Partner request accepted!');
                              }
                            },
                            true,
                            Icons.check_rounded,
                          ),
                          outlinedBtn(
                            'Decline',
                            () async {
                              if (!await confirm(c, 'Decline invitation?')) return;
                              if (!c.mounted) return;
                              await perform(c, "delete /studio/connections/${x['id']}");
                              ref.invalidate(dataProvider('/studio/connections'));
                            },
                            icon: Icons.close_rounded,
                          ),
                        ] else
                          outlinedBtn(
                            'Cancel invite',
                            () async {
                              if (!await confirm(c, 'Cancel invitation?')) return;
                              if (!c.mounted) return;
                              await perform(c, "delete /studio/connections/${x['id']}");
                              ref.invalidate(dataProvider('/studio/connections'));
                            },
                            icon: Icons.close_rounded,
                          ),
                      ]),
                    ], 8),
                  );
                },
              ),
        ]),

        // 3. Recommended Matches (only queried once profile exists — prevents 404 crash!)
        if (profile != null)
          Data('/partners/recommendations', (recData) {
            final recs = recData is Map ? rows(recData['items']) : <J>[];
            return box([
              sectionHeader(
                c,
                'Recommended partners',
                icon: Icons.auto_awesome_outlined,
                color: emerald,
                badge: '${recs.length}',
              ),
              if (recs.isEmpty)
                subtitleText(
                  c,
                  'No matching study partners found yet. Check back as more students join!',
                )
              else
                for (final item in recs)
                  Builder(
                    builder: (_) {
                      final p = item['partner'] is J
                          ? item['partner'] as J
                          : <String, dynamic>{};
                      final score = ((item['match_score'] as num?) ?? 0).round();
                      final targetId = p['user_id']?.toString();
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
                              CircleAvatar(
                                radius: 19,
                                backgroundColor: cs.primaryContainer,
                                child: Text(
                                  '${p['display_name'] ?? 'S'}'
                                      .trim()
                                      .substring(0, 1)
                                      .toUpperCase(),
                                  style: TextStyle(
                                    fontWeight: FontWeight.w800,
                                    color: cs.primary,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    heading('${p['display_name'] ?? 'Student'}', 15),
                                    subtitleText(
                                      c,
                                      '${p['preferred_language'] ?? 'English'} · ${label('${p['learning_style'] ?? 'mixed'}')}',
                                    ),
                                  ],
                                ),
                              ),
                              pillBadge(
                                '$score% match',
                                score >= 70
                                    ? emerald
                                    : score >= 40
                                    ? amber
                                    : sky,
                              ),
                            ],
                          ),
                          if ((p['bio'] ?? '').toString().isNotEmpty)
                            subtitleText(c, '${p['bio']}'),
                          if (p['subjects'] is List &&
                              (p['subjects'] as List).isNotEmpty)
                            wrap([
                              for (final s in p['subjects'] as List)
                                pillBadge('$s', violet),
                            ]),
                          if (targetId != null)
                            Align(
                              alignment: Alignment.centerLeft,
                              child: button(
                                'Send request',
                                () async {
                                  final r = await action(
                                    c,
                                    'Send request',
                                    'post /partners/request',
                                    {'target_user_id': targetId},
                                  );
                                  if (r != null && c.mounted) {
                                    ref.invalidate(dataProvider('/studio/connections'));
                                    ref.invalidate(dataProvider('/partners/recommendations'));
                                    toast(c, 'Study partner request sent!');
                                  }
                                },
                                true,
                                Icons.send_rounded,
                              ),
                            ),
                        ], 8),
                      );
                    },
                  ),
            ]);
          }),
      ], 14);
    });
  }
}

class Messages extends ConsumerStatefulWidget {
  final J peer;
  const Messages(this.peer, {super.key});
  @override
  ConsumerState<Messages> createState() => _Messages();
}

class _Messages extends ConsumerState<Messages> {
  final input = TextEditingController();
  late final path = "/studio/connections/${widget.peer['id']}";
  late Timer refresh;
  @override
  void initState() {
    super.initState();
    refresh = Timer.periodic(
      const Duration(seconds: 8),
      (_) => ref.invalidate(dataProvider(path)),
    );
  }

  @override
  void dispose() {
    refresh.cancel();
    input.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext c) => stack([
    Data(path, (x) => Output(x['items'])),
    TextField(
      controller: input,
      decoration: InputDecoration(
        hintText: 'Message',
        suffixIcon: IconButton(
          icon: const Icon(Icons.send),
          onPressed: () async {
            if (input.text.trim().isNotEmpty &&
                await perform(
                      c,
                      'post $path',
                      body: {'text': input.text.trim()},
                    ) !=
                    null &&
                mounted)
              input.clear();
          },
        ),
      ),
    ),
    button('Disconnect', () async {
      if (await confirm(c, 'Remove connection?') && c.mounted) {
        await perform(c, 'delete $path');
        if (c.mounted) Navigator.pop(c);
      }
    }),
  ]);
}

class Board extends StatefulWidget {
  final List? lines;
  final void Function(String, dynamic)? send;
  final bool owner;
  const Board({super.key, this.lines, this.send, this.owner = true});
  @override
  State<Board> createState() => _Board();
}

class _Board extends State<Board> {
  List lines = [], points = [];
  final key = 'board-${auth.currentUser?.uid}';
  @override
  void initState() {
    super.initState();
    if (widget.send == null)
      vault.read(key: key).then((v) {
        if (mounted && v != null) setState(() => lines = jsonDecode(v));
      });
  }

  void save() {
    if (widget.send == null) vault.write(key: key, value: jsonEncode(lines));
  }

  @override
  Widget build(BuildContext c) {
    return stack([
      Container(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: Theme.of(c).colorScheme.outlineVariant),
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(13),
          child: AspectRatio(
            aspectRatio: 2,
            child: LayoutBuilder(
              builder: (_, size) {
                void point(Offset pos) {
                  if (points.length < 450)
                    setState(
                      () => points.add([
                        (pos.dx / size.maxWidth).clamp(0, 1),
                        (pos.dy / size.maxHeight).clamp(0, 1),
                      ]),
                    );
                }

                return GestureDetector(
                  onPanStart: (d) => point(d.localPosition),
                  onPanUpdate: (d) => point(d.localPosition),
                  onPanEnd: (_) {
                    if (points.isEmpty) return;
                    widget.send?.call('line', points);
                    setState(() {
                      lines = [
                        ...lines.skip(math.max(0, lines.length - 299)),
                        points,
                      ];
                      points = [];
                    });
                    save();
                  },
                  child: CustomPaint(
                    painter: Sketch([...widget.lines ?? lines, points]),
                  ),
                );
              },
            ),
          ),
        ),
      ),
      if (widget.owner)
        Align(
          alignment: Alignment.centerRight,
          child: outlinedBtn('Clear board', () async {
            if (await confirm(c, 'Clear drawing?') && mounted) {
              widget.send?.call('clear', true);
              setState(() => lines = []);
              save();
            }
          }, icon: Icons.layers_clear_outlined),
        ),
    ]);
  }
}

class Sketch extends CustomPainter {
  final List lines;
  Sketch(this.lines);
  @override
  void paint(Canvas c, Size s) {
    c.drawColor(Colors.white, BlendMode.srcOver);
    final p = Paint()
      ..color = violet
      ..strokeWidth = 3
      ..strokeCap = StrokeCap.round;
    Offset xy(dynamic v) => Offset(v[0] * s.width, v[1] * s.height);
    for (final line in lines) {
      for (int i = 1; i < line.length; i++) {
        c.drawLine(xy(line[i - 1]), xy(line[i]), p);
      }
    }
  }

  @override
  bool shouldRepaint(Sketch old) => true;
}

Widget join(BuildContext c, String room) => button(
  'Open live room',
  () => Navigator.push(c, MaterialPageRoute(builder: (_) => Meeting(room))),
  true,
);

class Meeting extends StatefulWidget {
  final String room;
  const Meeting(this.room, {super.key});
  @override
  State<Meeting> createState() => _Meeting();
}

class _Meeting extends State<Meeting> {
  WebSocket? ws;
  String status = 'Connecting…', self = '';
  J state = {}, people = {};
  bool owner = false, hand = false;
  final chat = TextEditingController(),
      notes = TextEditingController(),
      poll = TextEditingController();
  final notesFocus = FocusNode();
  final peers = <String, rtc.RTCPeerConnection>{},
      views = <String, rtc.RTCVideoRenderer>{};
  rtc.MediaStream? local;
  bool mic = true, video = true, joining = false;
  Timer? clock;
  @override
  void initState() {
    super.initState();
    connect();
    clock = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted && state['end'] != null) setState(() {});
    });
  }

  void redraw() {
    if (mounted) setState(() {});
  }

  Future<void> connect() async {
    try {
      final t = await auth.currentUser!.getIdToken();
      if (t == null || !mounted) return;
      final socket = await WebSocket.connect(
        "${server.replaceFirst('http', 'ws')}/rooms/${Uri.encodeComponent(widget.room)}/live",
      );
      if (!mounted) {
        socket.close();
        return;
      }
      ws = socket;
      socket.add(t);
      await for (final msg in socket) {
        if (!mounted) break;
        try {
          await receive(jsonDecode(msg));
        } catch (_) {
          status = 'Could not process a room update.';
        }
        redraw();
      }
      status = 'Disconnected';
    } catch (_) {
      status = 'Connection failed';
    }
    if (mounted) {
      leave();
      redraw();
    }
  }

  void send(String kind, dynamic value, [String? target]) {
    if (ws?.readyState == WebSocket.open)
      ws!.add(
        jsonEncode({
          'kind': kind,
          'value': value,
          if (target != null) 'target': target,
        }),
      );
  }

  Future<void> display(String id, rtc.MediaStream s) async {
    final view = rtc.RTCVideoRenderer();
    await view.initialize();
    if (!mounted || local == null) {
      await view.dispose();
      return;
    }
    views.remove(id)?.dispose();
    views[id] = view;
    view.srcObject = s;
    redraw();
  }

  Future<rtc.RTCPeerConnection> peer(String id) async {
    if (peers.containsKey(id)) return peers[id]!;
    final p = await rtc.createPeerConnection({
      'iceServers': [
        {'urls': 'stun:stun.l.google.com:19302'},
      ],
    });
    peers[id] = p;
    p.onIceCandidate = (candidate) {
      send('signal', {'candidate': candidate.toMap()}, id);
    };
    p.onTrack = (e) {
      if (e.streams.isNotEmpty) display(id, e.streams.first);
    };
    for (final t in local!.getTracks()) {
      await p.addTrack(t, local!);
    }
    return p;
  }

  void drop(String id) {
    peers.remove(id)?.close();
    views.remove(id)?.dispose();
  }

  Future<void> receive(J m) async {
    final kind = m['kind'], id = m['from'], v = m['value'];
    if (kind == 'welcome') {
      self = m['id'];
      owner = m['owner'] == true;
      status = 'Connected';
    }
    if (m['state'] is J) {
      state = m['state'];
      if (!notesFocus.hasFocus) notes.text = state['notes'] ?? '';
    }
    if (kind == 'peers') {
      people = m['list'] is J ? m['list'] : {};
      for (final k in peers.keys.toList()) {
        if (!people.containsKey(k)) drop(k);
      }
    }
    if (kind == 'reaction' && mounted) toast(context, '$v');
    if (kind == 'request_mute' && mounted)
      toast(context, 'The host asks you to mute.');
    if (local == null || id == null || id == self) return;
    if (kind == 'call') {
      drop(id);
      if (m['enabled'] == true) {
        final p = await peer(id);
        final d = await p.createOffer();
        await p.setLocalDescription(d);
        send('signal', {'description': d.toMap()}, id);
      }
    }
    if (kind == 'signal' && v != null) {
      final p = await peer(id);
      final d = v['description'], ice = v['candidate'];
      if (d != null) {
        if (d['type'] == 'offer' &&
            p.signalingState != rtc.RTCSignalingState.RTCSignalingStateStable &&
            self.compareTo(id) < 0)
          return;
        await p.setRemoteDescription(
          rtc.RTCSessionDescription(d['sdp'], d['type']),
        );
        if (d['type'] == 'offer') {
          final a = await p.createAnswer();
          await p.setLocalDescription(a);
          send('signal', {'description': a.toMap()}, id);
        }
      } else if (ice != null) {
        await p.addCandidate(
          rtc.RTCIceCandidate(
            ice['candidate'],
            ice['sdpMid'],
            ice['sdpMLineIndex'],
          ),
        );
      }
    }
  }

  void media() {
    send('media', {
      'muted': !mic,
      'camera': video,
      'hand': hand,
      'presenting': false,
    });
    redraw();
  }

  Future<void> call(bool camera) async {
    if (joining) return;
    joining = true;
    try {
      final s = await rtc.navigator.mediaDevices.getUserMedia({
        'audio': true,
        'video': camera ? {'facingMode': 'user'} : false,
      });
      if (!mounted) {
        for (final t in s.getTracks()) {
          t.stop();
        }
        s.dispose();
        return;
      }
      local = s;
      video = camera;
      mic = true;
      await display(self, s);
      send('call', true);
      media();
    } catch (_) {
      leave();
      if (mounted)
        toast(context, 'Allow microphone and camera access to join.');
    } finally {
      joining = false;
      redraw();
    }
  }

  void leave() {
    if (local != null) send('call', false);
    for (final t in local?.getTracks() ?? <rtc.MediaStreamTrack>[]) {
      t.stop();
    }
    local?.dispose();
    local = null;
    for (final k in {...peers.keys, ...views.keys}) {
      drop(k);
    }
    hand = false;
  }

  @override
  void dispose() {
    clock?.cancel();
    leave();
    ws?.close();
    chat.dispose();
    notes.dispose();
    notesFocus.dispose();
    poll.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext c) {
    final p = state['poll'];
    final seconds = math.max(
      0,
      ((state['end'] ?? 0) - DateTime.now().millisecondsSinceEpoch / 1000)
              .ceil()
          as int,
    );
    return Scaffold(
      appBar: AppBar(title: const Text('Live study room')),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(14),
          children: [
            stack([
              box([
                Row(
                  children: [
                    Container(
                      width: 10,
                      height: 10,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: status == 'Connected'
                            ? emerald
                            : status == 'Connecting…'
                            ? amber
                            : rose,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: heading(
                        '$status · ${people.length} participants',
                        16,
                      ),
                    ),
                  ],
                ),
                if (status == 'Disconnected' || status == 'Connection failed')
                  button('Reconnect', () {
                    status = 'Connecting…';
                    redraw();
                    connect();
                  }),
                for (final e in views.entries)
                  AspectRatio(
                    aspectRatio: 16 / 9,
                    child: ColoredBox(
                      color: Colors.black,
                      child: rtc.RTCVideoView(e.value, mirror: e.key == self),
                    ),
                  ),
                if (status == 'Connected')
                  wrap(
                    local == null
                        ? [
                            button('Join call', () => call(true), true),
                            button('Audio only', () => call(false)),
                          ]
                        : [
                            button(mic ? 'Mute' : 'Unmute', () {
                              mic = !mic;
                              for (final t in local!.getAudioTracks()) {
                                t.enabled = mic;
                              }
                              media();
                            }),
                            if (local!.getVideoTracks().isNotEmpty)
                              button(video ? 'Camera off' : 'Camera on', () {
                                video = !video;
                                for (final t in local!.getVideoTracks()) {
                                  t.enabled = video;
                                }
                                media();
                              }),
                            button(hand ? 'Lower hand' : 'Raise hand', () {
                              hand = !hand;
                              media();
                            }),
                            button('Leave call', () {
                              leave();
                              redraw();
                            }),
                          ],
                  ),
                for (final e in people.entries)
                  ListTile(
                    title: Text(
                      "${e.value is Map ? e.value['name'] : e.value}",
                    ),
                    trailing: owner && e.key != self
                        ? IconButton(
                            icon: const Icon(Icons.mic_off),
                            onPressed: () => send('request_mute', true, e.key),
                          )
                        : null,
                  ),
              ]),
              if (status == 'Connected') ...[
                box([
                  heading('Chat'),
                  for (final m in rows(state['chat']))
                    Text("${m['name']} · ${m['text']}"),
                  TextField(
                    controller: chat,
                    decoration: InputDecoration(
                      hintText: 'Message the room',
                      suffixIcon: IconButton(
                        icon: const Icon(Icons.send),
                        onPressed: () {
                          if (chat.text.trim() != '') {
                            send('chat', chat.text.trim());
                            chat.clear();
                          }
                        },
                      ),
                    ),
                  ),
                  wrap([
                    for (final r in ['👍', '🎉', '👏', '💡'])
                      button(r, () => send('reaction', r)),
                  ]),
                ]),
                box([
                  heading('Shared notes'),
                  TextField(
                    controller: notes,
                    focusNode: notesFocus,
                    minLines: 4,
                    maxLines: 9,
                  ),
                  button('Share notes', () => send('notes', notes.text)),
                  Board(lines: state['lines'] ?? [], owner: owner, send: send),
                ]),
                box([
                  heading(
                    'Focus · ${seconds ~/ 60}:${(seconds % 60).toString().padLeft(2, '0')}',
                  ),
                  if (owner)
                    wrap([
                      for (final n in [25, 5, 0])
                        button(
                          n == 0 ? 'Reset' : '$n min',
                          () => send('timer', n),
                        ),
                    ]),
                  if (owner) ...[
                    TextField(
                      controller: poll,
                      decoration: const InputDecoration(
                        hintText: 'Question | Option A | Option B',
                      ),
                    ),
                    button('Create poll', () {
                      final a = poll.text
                          .split('|')
                          .map((e) => e.trim())
                          .toList();
                      if (a.length < 3 || a.length > 6 || a.contains('')) {
                        toast(c, 'Enter a question and 2–5 choices.');
                        return;
                      }
                      send('poll', {
                        'question': a.first,
                        'options': a.skip(1).toList(),
                        'correct': -1,
                      });
                    }),
                  ],
                  if (p != null && p['votes'] is Map) ...[
                    heading('${p['question'] ?? 'Poll'}', 16),
                    for (int i = 0; i < (p['options'] as List? ?? []).length; i++)
                      button(
                        "${p['options'][i]} · ${(p['votes'] as Map).values.where((x) => x == i).length}",
                        () => send('vote', i),
                        p['votes'][self] == i,
                      ),
                  ],
                ]),
              ],
            ]),
          ],
        ),
      ),
    );
  }
}
