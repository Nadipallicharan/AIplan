part of 'main.dart';

class GroupEditor extends StatefulWidget {
  final String title;
  final List items;
  final J schema;
  const GroupEditor({
    super.key,
    required this.title,
    required this.items,
    required this.schema,
  });
  @override
  State<GroupEditor> createState() => _GroupEditor();
}

class _GroupEditor extends State<GroupEditor> {
  Widget itemField(J row, String name, J field) {
    final f = resolve(field), v = row[name];
    if (f['type'] == 'array' && resolve(f['items'])['properties'] != null) {
      return GroupEditor(
        title: label(name),
        items: row[name] ??= <J>[],
        schema: resolve(f['items']),
      );
    }
    if (f['format'] == 'date')
      return ListTile(
        title: Text(label(name)),
        subtitle: Text(v ?? 'Choose date'),
        onTap: () async {
          final d = await showDatePicker(
            context: context,
            initialDate: DateTime.tryParse(v ?? '') ?? DateTime.now(),
            firstDate: DateTime(1900),
            lastDate: DateTime(2150),
          );
          if (mounted && d != null) setState(() => row[name] = date(d));
        },
      );
    return TextFormField(
      initialValue: v is List ? v.join(', ') : v?.toString(),
      decoration: InputDecoration(
        labelText: label(name),
        hintText: f['default']?.toString(),
      ),
      minLines: name == 'back' ? 3 : 1,
      maxLines: 8,
      onChanged: (s) {
        if (s.trim().isEmpty) {
          row.remove(name);
          return;
        }
        row[name] = switch (f['type']) {
          'integer' => int.tryParse(s) ?? s,
          'number' => num.tryParse(s) ?? s,
          'array' => s.split(',').map((e) => e.trim()).toList(),
          _ => s,
        };
      },
    );
  }

  @override
  Widget build(BuildContext c) => stack([
    heading(widget.title, 16),
    for (final row in widget.items)
      Container(
        key: ObjectKey(row),
        decoration: BoxDecoration(
          border: Border(
            left: BorderSide(
              width: 2,
              color: Theme.of(c).colorScheme.primaryContainer,
            ),
          ),
        ),
        padding: const EdgeInsets.only(left: 8),
        child: stack([
          for (final key in widget.schema['properties'].keys)
            itemField(row, key, widget.schema['properties'][key]),
          button(
            'Remove ${widget.schema['title'] ?? 'item'}',
            () => setState(() => widget.items.remove(row)),
          ),
        ]),
      ),
    outlinedBtn(
      'Add ${widget.schema['title'] ?? 'item'}',
      () => setState(() => widget.items.add(<String, dynamic>{})),
      icon: Icons.add_rounded,
    ),
  ]);
}

class Reader extends StatefulWidget {
  final J item;
  final String text;
  const Reader(this.item, this.text, {super.key});
  @override
  State<Reader> createState() => _Reader();
}

class _Reader extends State<Reader> {
  String selection = '';
  final note = TextEditingController(), page = TextEditingController(text: '1');
  @override
  void dispose() {
    note.dispose();
    page.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext c) {
    final id = "${widget.item['kind']}:${widget.item['id']}";
    return stack([
      heading(widget.item['name'] ?? 'Study material'),
      const Text('Select a passage to annotate it or ask the tutor.'),
      SelectableText(
        widget.text,
        onSelectionChanged: (s, _) {
          if (s.isValid && !s.isCollapsed)
            selection = s.textInside(widget.text);
        },
      ),
      TextField(
        controller: page,
        decoration: const InputDecoration(labelText: 'Page'),
        keyboardType: TextInputType.number,
      ),
      TextField(
        controller: note,
        decoration: const InputDecoration(labelText: 'Your note'),
      ),
      wrap([
        button('Highlight', () async {
          if (selection.isEmpty && note.text.isEmpty) {
            toast(c, 'Select a passage or enter a note.');
            return;
          }
          final r = await perform(c, 'get /studio');
          if (r == null || !c.mounted) return;
          final saved = await perform(
            c,
            'patch /studio',
            body: {
              'annotations': [
                ...rows(r['annotations']),
                {
                  'doc': id,
                  'page': page.text,
                  'text': selection.substring(
                    0,
                    math.min(1500, selection.length),
                  ),
                  'note': note.text,
                },
              ],
            },
          );
          if (c.mounted && saved != null) Navigator.pop(c);
        }, true, Icons.highlight_outlined),
        outlinedBtn('Ask tutor', () {
          final text = selection.isEmpty ? widget.text : selection;
          Navigator.pop(c);
          router.go(
            studyLink(
              'Explain this passage: ${text.substring(0, math.min(text.length, 3500))}',
            ),
          );
        }, icon: Icons.auto_awesome_outlined),
        outlinedBtn('Make exam', () {
          Navigator.pop(c);
          router.go(
            Uri(
              path: '/studio',
              queryParameters: {
                'tab': 'Exam',
                'kind': widget.item['kind'],
                'item_id': widget.item['id'],
                'topic': widget.item['name'],
              },
            ).toString(),
          );
        }, icon: Icons.quiz_outlined),
      ]),
    ]);
  }
}
