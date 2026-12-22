part of 'main.dart';

J resolve(dynamic raw) {
  J schema = raw ?? <String, dynamic>{};
  if (schema['anyOf'] != null)
    schema = rows(schema['anyOf']).firstWhere((v) => v['type'] != 'null');
  return schema[r'$ref'] == null
      ? schema
      : catalog['schemas'][schema[r'$ref'].split('/').last];
}

List<J> fields(String op) {
  final spec = catalog['ops'][op] as J?;
  if (spec == null) return [];
  final body = resolve(spec['schema']);
  return [
    for (final p in rows(spec['params']))
      if (p['in'] != 'header')
        {
          'name': p['name'],
          'in': p['in'],
          'required': p['required'],
          'field': resolve(p['schema']),
        },
    for (final e in (body['properties'] as J? ?? {}).entries)
      {
        'name': e.key,
        'in': 'body',
        'required': (body['required'] ?? []).contains(e.key),
        'field': resolve(e.value),
      },
  ];
}

Future<dynamic> action(
  BuildContext c,
  String title,
  String op, [
  J seed = const {},
]) async {
  if (op.startsWith('delete') && !await confirm(c, '$title?')) return null;
  if (!c.mounted) return null;
  if (fields(op).isEmpty) return perform(c, op);
  return showModalBottomSheet<dynamic>(
    context: c,
    isScrollControlled: true,
    useSafeArea: true,
    showDragHandle: true,
    builder: (_) => Editor(title, op, seed),
  );
}

class Editor extends StatefulWidget {
  final String title, op;
  final J seed;
  const Editor(this.title, this.op, this.seed, {super.key});
  @override
  State<Editor> createState() => _Editor();
}

class _Editor extends State<Editor> {
  late final entries = fields(widget.op);
  final values = <String, dynamic>{};
  final files = <String>[];
  String error = '';
  bool busy = false;
  final token = CancelToken();
  @override
  void dispose() {
    token.cancel();
    super.dispose();
  }

  @override
  void initState() {
    super.initState();
    for (final e in entries) {
      final String k = e['name'];
      final J f = e['field'];
      dynamic v = widget.seed[k] ?? f['default'];
      if (v == null && ['start', 'start_date', 'from_date', 'day'].contains(k))
        v = date();
      if (v == null && ['exam', 'end_date'].contains(k))
        v = date(DateTime.now().add(const Duration(days: 30)));
      if (v == null && f['properties'] != null && k == 'daily_availability')
        v = {
          for (final p in (f['properties'] as J).entries)
            p.key: p.value['default'],
        };
      if (f['type'] == 'array' && resolve(f['items'])['properties'] != null) {
        v = v == null ? <J>[] : rows(jsonDecode(jsonEncode(v)));
      } else if (v is List || v is Map) {
        v = jsonEncode(v);
      }
      values[k] = v;
    }
  }

  Future<void> pick(bool camera) async {
    try {
      if (camera) {
        final img = await ImagePicker().pickImage(source: ImageSource.camera);
        if (img != null) files.add(img.path);
      } else {
        final r = await FilePicker.platform.pickFiles(
          allowMultiple: widget.op.contains('question-papers'),
        );
        if (r != null) files.addAll(r.paths.whereType<String>());
      }
      if (mounted) setState(() {});
    } catch (e) {
      if (mounted) setState(() => error = message(e));
    }
  }

  Future<MultipartFile> upload() async {
    final photo = RegExp(r'\.(jpg|jpeg|png|webp|bmp)$', caseSensitive: false);
    if (files.length == 1 && !photo.hasMatch(files.first))
      return MultipartFile.fromFile(files.first);
    if (!files.every(photo.hasMatch))
      throw 'Select one document or photos of a single paper.';
    final ocr = TextRecognizer();
    final pages = <String>[];
    try {
      for (final path in files) {
        final result = await ocr.processImage(InputImage.fromFilePath(path));
        if (result.text.trim().isEmpty)
          throw 'Could not read page ${pages.length + 1}. Try a clearer photo.';
        pages.add('[Page ${pages.length + 1}]\n${result.text}');
      }
    } finally {
      await ocr.close();
    }
    final text = pages.join('\n\n');
    if (text.length > 34000) throw 'Split this document into smaller groups.';
    return MultipartFile.fromBytes(
      utf8.encode(text),
      filename: 'study-pages.txt',
      contentType: DioMediaType('text', 'plain'),
    );
  }

  Future<void> submit() async {
    if (busy) return;
    setState(() {
      busy = true;
      error = '';
    });
    try {
      var route = widget.op;
      final body = <String, dynamic>{}, query = <String, String>{};
      for (final e in entries) {
        final String k = e['name'];
        final J f = e['field'];
        dynamic v = values[k];
        if (v is String) v = v.trim();
        if (f['format'] == 'binary') v = files.isEmpty ? null : await upload();
        if (v == null || v == '') {
          if (e['required'] == true) throw 'Enter ${label(k)}.';
          continue;
        }
        if (f['type'] == 'integer')
          v =
              int.tryParse('$v') ??
              (throw 'Enter a whole number for ${label(k)}.');
        if (f['type'] == 'number')
          v = num.tryParse('$v') ?? (throw 'Enter a number for ${label(k)}.');
        if (v is num &&
            (v < (f['minimum'] ?? double.negativeInfinity) ||
                v > (f['maximum'] ?? double.infinity)))
          throw 'Check ${label(k)} limits.';
        if (f['type'] == 'array' && v is String) {
          v = v.startsWith('[')
              ? jsonDecode(v)
              : v
                    .split(RegExp('[,\\n]'))
                    .map((x) => x.trim())
                    .where((x) => x.isNotEmpty)
                    .toList();
        }
        if (f['type'] == 'object' && v is String) v = jsonDecode(v);
        if (e['in'] == 'path') {
          route = route.replaceAll('{$k}', Uri.encodeComponent('$v'));
        } else if (e['in'] == 'query') {
          query[k] = '$v';
        } else {
          body[k] = v;
        }
      }
      if (body['start_date'] != null &&
          body['end_date'] != null &&
          body['start_date'].compareTo(body['end_date']) > 0)
        throw 'End date must follow start date.';
      if (query.isNotEmpty) route += '?${Uri(queryParameters: query).query}';
      if (!mounted) return;
      final result = await api(
        route,
        body: body.isEmpty ? null : body,
        cancel: token,
      );
      if (mounted)
        ProviderScope.containerOf(
          context,
          listen: false,
        ).invalidate(dataProvider);
      if (mounted && result != null) Navigator.pop(context, result);
    } catch (e) {
      error = message(e);
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Widget field(J e) {
    final String k = e['name'];
    final J f = e['field'];
    final title = label(k) + (e['required'] == true ? ' *' : '');
    final v = values[k];
    if (f['format'] == 'binary')
      return stack([
        wrap([
          outlinedBtn('Choose files', () => pick(false), icon: Icons.upload_file_outlined),
          outlinedBtn('Camera', () => pick(true), icon: Icons.camera_alt_outlined),
        ]),
        for (int i = 0; i < files.length; i++)
          ListTile(
            title: Text(files[i].split('/').last),
            leading: i == 0
                ? null
                : IconButton(
                    icon: const Icon(Icons.arrow_upward),
                    onPressed: () =>
                        setState(() => files.insert(i - 1, files.removeAt(i))),
                  ),
            trailing: IconButton(
              icon: const Icon(Icons.close),
              onPressed: () => setState(() => files.removeAt(i)),
            ),
          ),
      ]);
    if (f['type'] == 'array' && resolve(f['items'])['properties'] != null) {
      return GroupEditor(title: title, items: v, schema: resolve(f['items']));
    }
    if (f['type'] == 'boolean')
      return SwitchListTile(
        title: Text(title),
        value: v == true,
        onChanged: (b) => setState(() => values[k] = b),
      );
    if (f['enum'] is List)
      return DropdownButtonFormField<dynamic>(
        isExpanded: true,
        decoration: InputDecoration(labelText: title),
        initialValue: f['enum'].contains(v) ? v : null,
        items: [
          for (final o in f['enum'])
            DropdownMenuItem(value: o, child: Text('$o')),
        ],
        onChanged: (o) => values[k] = o,
      );
    if (f['format'] == 'date')
      return ListTile(
        title: Text(title),
        subtitle: Text(v ?? 'Select date'),
        trailing: const Icon(Icons.calendar_month),
        onTap: () async {
          final d = await showDatePicker(
            context: context,
            firstDate: DateTime(1900),
            lastDate: DateTime(2150),
            initialDate: DateTime.tryParse(v ?? '') ?? DateTime.now(),
          );
          if (mounted && d != null) setState(() => values[k] = date(d));
        },
      );
    if (k == 'daily_availability')
      return ExpansionTile(
        title: Text('Hours available per day'),
        children: [
          for (final key in (f['properties'] as J).keys)
            TextFormField(
              initialValue: '${jsonDecode(v)[key]}',
              decoration: InputDecoration(labelText: label(key)),
              keyboardType: TextInputType.number,
              onChanged: (s) {
                final a = jsonDecode(values[k]);
                a[key] = num.tryParse(s);
                values[k] = jsonEncode(a);
              },
            ),
        ],
      );
    final complex =
        f['type'] == 'object' ||
        (f['type'] == 'array' && resolve(f['items'])['type'] == 'object');
    return TextFormField(
      initialValue: v?.toString(),
      decoration: InputDecoration(
        labelText: title,
        helperText: complex
            ? 'JSON · ${(resolve(f['items'] ?? f)['properties'] as J?)?.keys.join(', ') ?? 'key and value pairs'}'
            : f['type'] == 'array'
            ? 'Separate values with commas'
            : null,
        helperMaxLines: 4,
      ),
      minLines: complex || k.contains('text') || k.contains('code') ? 3 : 1,
      maxLines: 8,
      onChanged: (x) => values[k] = x,
    );
  }

  @override
  Widget build(BuildContext c) => Padding(
    padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(c).bottom),
    child: SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(18, 0, 18, 28),
      child: stack([
        Row(
          children: [
            Expanded(child: heading(widget.title, 20)),
            const CloseButton(),
          ],
        ),
        for (final e in entries) field(e),
        if (error != '')
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color: rose.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(11),
              border: Border.all(color: rose.withValues(alpha: 0.3)),
            ),
            child: Text(
              error,
              style: const TextStyle(color: rose, fontSize: 13, fontWeight: FontWeight.w500),
            ),
          ),
        if (busy) const LinearProgressIndicator(),
        button(widget.title, busy ? null : submit, true),
      ]),
    ),
  );
}
