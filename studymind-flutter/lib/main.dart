import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:flutter/foundation.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:dio/dio.dart';
import 'package:file_picker/file_picker.dart';
import 'package:image_picker/image_picker.dart';
import 'package:google_mlkit_text_recognition/google_mlkit_text_recognition.dart';
import 'package:path_provider/path_provider.dart';
import 'package:open_filex/open_filex.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:flutter_markdown_plus/flutter_markdown_plus.dart';
import 'package:table_calendar/table_calendar.dart';
import 'package:fl_chart/fl_chart.dart';
import 'package:flutter_tts/flutter_tts.dart';
import 'package:speech_to_text/speech_to_text.dart';
import 'package:wakelock_plus/wakelock_plus.dart';
import 'package:flutter_webrtc/flutter_webrtc.dart' as rtc;
import 'package:cached_network_image/cached_network_image.dart';
part 'network.dart';
part 'workspace.dart';
part 'forms.dart';
part 'study.dart';
part 'practice.dart';
part 'meeting.dart';
part 'components.dart';

typedef J = Map<String, dynamic>;
List<J> rows(dynamic v) => v is List ? v.whereType<J>().toList() : [];
String label(String key) => key
    .replaceAll('_', ' ')
    .replaceFirstMapped(RegExp('^.'), (m) => m[0]!.toUpperCase());
String date([DateTime? d]) =>
    (d ?? DateTime.now()).toIso8601String().substring(0, 10);
late J catalog, config;
late List<J> pages;
const vault = FlutterSecureStorage();
final themeProvider = StateProvider<ThemeMode>((ref) => initialTheme);
ThemeMode initialTheme = ThemeMode.system;
final auth = FirebaseAuth.instance;
const violet = Color(0xff6044da);
ThemeData theme(bool dark) {
  final bg = Color(dark ? 0xff101221 : 0xfff7f8fd),
      card = Color(dark ? 0xff1b1e32 : 0xffffffff),
      ink = Color(dark ? 0xfff5f5ff : 0xff1b1e38),
      line = Color(dark ? 0xff32374f : 0xffe3e6f1),
      accent = Color(dark ? 0xffb5a3ff : 0xff6044da),
      tint = Color(dark ? 0xff322d56 : 0xffeeecff);
  final shape = RoundedRectangleBorder(
    borderRadius: BorderRadius.circular(20),
    side: BorderSide(color: line),
  );
  final cs =
      ColorScheme.fromSeed(
        seedColor: violet,
        brightness: dark ? Brightness.dark : Brightness.light,
      ).copyWith(
        surface: card,
        onSurface: ink,
        primary: accent,
        primaryContainer: tint,
        onPrimaryContainer: accent,
        outlineVariant: line,
        onSurfaceVariant: Color(dark ? 0xffafb7cf : 0xff626984),
      );
  return ThemeData(
    useMaterial3: true,
    fontFamily: 'Inter',
    colorScheme: cs,
    scaffoldBackgroundColor: bg,
    dividerColor: line,
    appBarTheme: AppBarTheme(
      centerTitle: false,
      backgroundColor: card,
      foregroundColor: ink,
      titleTextStyle: TextStyle(
        fontFamily: 'Jakarta',
        fontWeight: FontWeight.w800,
        fontSize: 20,
        color: ink,
      ),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: card,
      indicatorColor: tint,
      height: 68,
      labelTextStyle: WidgetStatePropertyAll(
        TextStyle(color: ink, fontSize: 11, fontWeight: FontWeight.w600),
      ),
    ),
    cardTheme: CardThemeData(
      color: card,
      margin: EdgeInsets.zero,
      shape: shape,
      elevation: 1,
      shadowColor: const Color(0x29292368),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: bg,
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: BorderSide(color: line),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: violet,
        foregroundColor: Colors.white,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(13)),
        textStyle: const TextStyle(
          fontFamily: 'Jakarta',
          fontWeight: FontWeight.bold,
        ),
      ),
    ),
  );
}

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  catalog = jsonDecode(await rootBundle.loadString('assets/catalog.json'));
  pages = rows(catalog['pages']);
  config = jsonDecode(await rootBundle.loadString('assets/firebase.json'));
  await Firebase.initializeApp(
    options: FirebaseOptions(
      apiKey: config['apiKey'],
      appId: config['appId'],
      messagingSenderId: config['messagingSenderId'],
      projectId: config['projectId'],
    ),
  );
  themeName = await vault.read(key: 'theme') ?? '';
  initialTheme = ThemeMode.values.firstWhere(
    (m) => m.name == themeName,
    orElse: () => ThemeMode.system,
  );
  runApp(const ProviderScope(child: StudyApp()));
}

String themeName = '';
final router = GoRouter(
  initialLocation: '/dashboard',
  routes: [
    GoRoute(
      path: '/:page',
      builder: (ctx, s) =>
          Gate(page: s.pathParameters['page']!, args: s.uri.queryParameters),
    ),
  ],
);

class StudyApp extends ConsumerWidget {
  const StudyApp({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) => MaterialApp.router(
    title: 'StudyMind AI',
    debugShowCheckedModeBanner: false,
    theme: theme(false),
    darkTheme: theme(true),
    themeMode: ref.watch(themeProvider),
    routerConfig: router,
  );
}

final session = StreamProvider<User?>((ref) => auth.authStateChanges());
final verify = FutureProvider.family<dynamic, String>(
  (ref, uid) => api('post /auth/verify'),
);

class Gate extends ConsumerWidget {
  final String page;
  final Map<String, String> args;
  const Gate({required this.page, required this.args, super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    Widget loading() =>
        const Scaffold(body: Center(child: CircularProgressIndicator()));
    Widget fail(Object e) => Scaffold(
      body: Center(
        child: box([
          Text(message(e)),
          button('Retry', () => ref.invalidate(verify)),
          button('Sign out', logout),
        ]),
      ),
    );
    return ref
        .watch(session)
        .when(
          loading: loading,
          error: (e, _) => fail(e),
          data: (u) => u == null
              ? const Login()
              : ref
                    .watch(verify(u.uid))
                    .when(
                      loading: loading,
                      error: (e, _) => fail(e),
                      data: (_) => Workspace(
                        key: ValueKey('$page$args${u.uid}'),
                        page: page,
                        args: args,
                      ),
                    ),
        );
  }
}

Future<void> logout() async {
  await auth.signOut();
  router.go('/dashboard');
}

class Login extends StatefulWidget {
  const Login({super.key});
  @override
  State<Login> createState() => _Login();
}

class _Login extends State<Login> {
  final email = TextEditingController(), pass = TextEditingController();
  String mode = 'Sign in', error = '';
  bool busy = false;
  Future<void> submit(bool google) async {
    if (busy) return;
    setState(() {
      busy = true;
      error = '';
    });
    try {
      if (google) {
        await googleReady;
        final a = await GoogleSignIn.instance.authenticate();
        await auth.signInWithCredential(
          GoogleAuthProvider.credential(idToken: a.authentication.idToken),
        );
      } else {
        final e = email.text.trim();
        if (!e.contains('@')) throw 'Enter a valid email address.';
        if (mode == 'Reset password') {
          await auth.sendPasswordResetEmail(email: e);
          error = 'Check your inbox for the reset link.';
        } else if (mode == 'Register') {
          await auth.createUserWithEmailAndPassword(
            email: e,
            password: pass.text,
          );
        } else {
          await auth.signInWithEmailAndPassword(email: e, password: pass.text);
        }
      }
    } catch (e) {
      error = message(e);
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  void dispose() {
    email.dispose();
    pass.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 490),
          child: ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.all(20),
            children: [
              const Brand(),
              const Mascot(),
              box([
                heading(mode == 'Sign in' ? 'Welcome back' : mode, 24),
                TextField(
                  controller: email,
                  keyboardType: TextInputType.emailAddress,
                  decoration: const InputDecoration(labelText: 'Email address'),
                ),
                if (mode != 'Reset password')
                  TextField(
                    controller: pass,
                    obscureText: true,
                    decoration: const InputDecoration(labelText: 'Password'),
                  ),
                if (error.isNotEmpty) Text(error),
                if (busy)
                  const LinearProgressIndicator()
                else ...[
                  button(mode, () => submit(false), true),
                  button('Continue with Google', () => submit(true)),
                  wrap([
                    for (final m in ['Sign in', 'Register', 'Reset password'])
                      if (mode != m)
                        TextButton(
                          onPressed: () => setState(() {
                            error = '';
                            mode = m;
                          }),
                          child: Text(m),
                        ),
                  ]),
                ],
              ]),
            ],
          ),
        ),
      ),
    ),
  );
}

final googleReady = GoogleSignIn.instance.initialize(
  serverClientId: config['webClientId'],
);
