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
      const Text('Select two to five analyzed papers for the same subject.'),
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
  Widget build(BuildContext c) => stack([
    AspectRatio(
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
    if (widget.owner)
      button('Clear board', () async {
        if (await confirm(c, 'Clear drawing?') && mounted) {
          widget.send?.call('clear', true);
          setState(() => lines = []);
          save();
        }
      }),
  ]);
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
      people = m['list'];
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
                heading('$status · ${people.length} participants'),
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
                  if (p != null) ...[
                    heading(p['question']),
                    for (int i = 0; i < p['options'].length; i++)
                      button(
                        "${p['options'][i]} · ${(p['votes'] as J).values.where((x) => x == i).length}",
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
