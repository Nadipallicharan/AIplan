import 'dart:convert';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:planner/main.dart';

void main() {
  setUpAll(() {
    catalog = jsonDecode(File('assets/catalog.json').readAsStringSync());
    pages = rows(catalog['pages']);
  });
  test('Live API operation and reference integrity', () {
    final spec = jsonDecode(File('live-openapi.json').readAsStringSync());
    expect(pages.length, 15);
    for (final p in pages) {
      for (final op in p['actions'].values) {
        expect(catalog['ops'].containsKey(op), true, reason: op);
      }
      if (p['url'] != '') expect(catalog['ops']['get ${p['url']}'], isNotNull);
    }
    for (final op in catalog['ops'].keys) {
      final x = Operation(op);
      expect(spec['paths']['/api/v1${x.path}'][x.method], isNotNull);
      for (final e in fields(op)) {
        expect(e['field'], isA<J>());
      }
    }
  });
  test('Day and upload contracts', () {
    expect(date(DateTime(2026, 12, 31)), '2026-12-31');
    expect(
      fields(
        'post /question-papers/upload',
      ).firstWhere((x) => x['name'] == 'file')['field']['format'],
      'binary',
    );
    expect(bind('notes', {'id': 'abc'})['note_id'], 'abc');
  });
  for (final dark in [false, true]) {
    testWidgets('Sign-in at 360px, dark=$dark', (t) async {
      t.view.physicalSize = const Size(360, 780);
      t.view.devicePixelRatio = 1;
      addTearDown(t.view.resetPhysicalSize);
      addTearDown(t.view.resetDevicePixelRatio);
      await t.pumpWidget(MaterialApp(theme: theme(dark), home: const Login()));
      await t.pump(const Duration(milliseconds: 350));
      expect(find.text('Continue with Google'), findsOneWidget);
      expect(t.takeException(), isNull);
      await t.tap(find.text('Reset password'));
      await t.pump();
      expect(find.text('Password'), findsNothing);
      await t.pumpWidget(const SizedBox());
    });
  }
  testWidgets('Every web action opens a native form without errors', (t) async {
    for (final p in pages) {
      for (final op in p['actions'].values) {
        await t.pumpWidget(
          MaterialApp(
            home: Scaffold(body: Editor('Form', op, {}, key: ValueKey(op))),
          ),
        );
        await t.pump();
        expect(t.takeException(), isNull, reason: op);
      }
    }
  });
}
