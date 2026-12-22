import 'dart:convert';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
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
  testWidgets('Planner renders TodayPlanCard, Agenda, and Calendar at 360px', (t) async {
    t.view.physicalSize = const Size(360, 780);
    t.view.devicePixelRatio = 1;
    addTearDown(t.view.resetPhysicalSize);
    addTearDown(t.view.resetDevicePixelRatio);
    final today = date();
    await t.pumpWidget(
      ProviderScope(
        overrides: [
          dataProvider('/semester/current').overrideWith((ref) async => {
            'plan': {'id': 'p1', 'title': 'Fall Plan', 'strategy': 'mastery'},
            'sessions': [
              {
                'id': 's1',
                'subject': 'OS',
                'topic': 'Deadlocks',
                'session_type': 'study',
                'scheduled_date': today,
                'start_time': '09:00',
                'duration_minutes': 60,
                'status': 'pending',
              },
              {
                'id': 's2',
                'subject': 'Covered Topics',
                'topic': 'Weekly Revision & Self-Assessment',
                'session_type': 'revision',
                'scheduled_date': today,
                'start_time': '11:00',
                'duration_minutes': 30,
                'status': 'completed',
              },
            ],
          }),
          dataProvider('/studio/materials').overrideWith((ref) async => {'items': []}),
          dataProvider('/studio').overrideWith((ref) async => {'cards': [{'due': today}]}),
        ],
        child: MaterialApp(
          theme: theme(false),
          home: Scaffold(body: ListView(padding: const EdgeInsets.all(16), children: const [Planner()])),
        ),
      ),
    );
    await t.pumpAndSettle();
    expect(t.takeException(), isNull);
    expect(find.text('Deadlocks'), findsWidgets);
    expect(find.textContaining('Recall and self-test'), findsOneWidget);
    expect(find.textContaining('1 card due'), findsOneWidget);
    await t.tap(find.text('Calendar'));
    await t.pumpAndSettle();
    expect(t.takeException(), isNull);
    await t.pumpWidget(const SizedBox());
  });
  testWidgets('InteractiveQuiz scores answers, shows explanation and results', (t) async {
    t.view.physicalSize = const Size(360, 780);
    t.view.devicePixelRatio = 1;
    addTearDown(t.view.resetPhysicalSize);
    addTearDown(t.view.resetDevicePixelRatio);
    await t.pumpWidget(
      MaterialApp(
        theme: theme(false),
        home: Scaffold(
          body: ListView(
            padding: const EdgeInsets.all(16),
            children: const [
              InteractiveQuiz(
                data: {
                  'topic': 'Binary Search',
                  'questions': [
                    {
                      'question': 'What is the time complexity of binary search?',
                      'options': ['A) O(n)', 'B) O(log n)', 'C) O(n^2)', 'D) O(1)'],
                      'correct_answer': 'B',
                      'explanation': 'Each step halves the search interval.',
                    },
                    {
                      'question': 'Binary search requires the array to be?',
                      'options': ['A) Sorted', 'B) Empty', 'C) Random', 'D) Linked'],
                      'correct_answer': 'A',
                      'explanation': 'Sorting enables discarding half each step.',
                    },
                  ],
                },
              ),
            ],
          ),
        ),
      ),
    );
    await t.pumpAndSettle();
    expect(find.text('Q1 / 2'), findsOneWidget);
    await t.tap(find.text('B) O(log n)'));
    await t.pumpAndSettle();
    expect(find.text('CORRECT!'), findsOneWidget);
    expect(find.text('Each step halves the search interval.'), findsOneWidget);
    await t.tap(find.text('Next question'));
    await t.pumpAndSettle();
    expect(find.text('Q2 / 2'), findsOneWidget);
    await t.tap(find.text('C) Random'));
    await t.pumpAndSettle();
    expect(find.text('EXPLANATION'), findsOneWidget);
    await t.tap(find.text('See results'));
    await t.pumpAndSettle();
    expect(find.text('50%'), findsOneWidget);
    expect(find.text('1 / 2'), findsOneWidget);
    expect(t.takeException(), isNull);
    await t.pumpWidget(const SizedBox());
  });
  testWidgets('PartnersView handles no-profile and matched states cleanly', (t) async {
    t.view.physicalSize = const Size(360, 780);
    t.view.devicePixelRatio = 1;
    addTearDown(t.view.resetPhysicalSize);
    addTearDown(t.view.resetDevicePixelRatio);
    await t.pumpWidget(
      ProviderScope(
        overrides: [
          dataProvider('/studio/connections').overrideWith(
            (ref) async => {'items': [], 'profile': null},
          ),
        ],
        child: MaterialApp(
          theme: theme(false),
          home: Scaffold(
            body: ListView(
              padding: const EdgeInsets.all(16),
              children: const [PartnersView()],
            ),
          ),
        ),
      ),
    );
    await t.pumpAndSettle();
    expect(find.text('Create partner profile'), findsOneWidget);
    expect(t.takeException(), isNull);
    await t.pumpWidget(const SizedBox());

    await t.pumpWidget(
      ProviderScope(
        overrides: [
          dataProvider('/studio/connections').overrideWith(
            (ref) async => {
              'profile': {
                'display_name': 'Charan',
                'subjects': ['DSA', 'OS'],
                'preferred_language': 'English',
                'learning_style': 'visual',
              },
              'items': [
                {
                  'id': 'm1',
                  'incoming': true,
                  'status': 'pending',
                  'message': 'Study OS together?',
                  'partner': {
                    'user_id': 'u2',
                    'display_name': 'Priya',
                    'preferred_language': 'English',
                    'learning_style': 'discussion',
                  },
                },
              ],
            },
          ),
          dataProvider('/partners/recommendations').overrideWith(
            (ref) async => {
              'items': [
                {
                  'match_score': 82.5,
                  'partner': {
                    'user_id': 'u3',
                    'display_name': 'Arjun',
                    'subjects': ['DSA'],
                    'preferred_language': 'English',
                    'learning_style': 'practice',
                    'bio': 'Preparing for placements',
                  },
                },
              ],
            },
          ),
        ],
        child: MaterialApp(
          theme: theme(false),
          home: Scaffold(
            body: ListView(
              padding: const EdgeInsets.all(16),
              children: const [PartnersView()],
            ),
          ),
        ),
      ),
    );
    await t.pumpAndSettle();
    expect(find.text('83% match'), findsOneWidget);
    expect(find.text('Accept'), findsOneWidget);
    expect(find.text('Send request'), findsOneWidget);
    expect(t.takeException(), isNull);
    await t.pumpWidget(const SizedBox());
  });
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
