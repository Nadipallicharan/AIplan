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
const violet = Color(0xff5b42d6);
const violetLight = Color(0xff7d62f0);
const emerald = Color(0xff129a67);
const amber = Color(0xffd97706);
const sky = Color(0xff2563eb);
const rose = Color(0xffdc2626);

ThemeData theme(bool dark) {
  final bg = Color(dark ? 0xff0d101c : 0xfff5f6fb),
      card = Color(dark ? 0xff161a2b : 0xffffffff),
      subtle = Color(dark ? 0xff1f243a : 0xfff1f2f8),
      ink = Color(dark ? 0xfff3f4ff : 0xff171a2d),
      muted = Color(dark ? 0xff9ea6c3 : 0xff626984),
      line = Color(dark ? 0xff2b3048 : 0xffe4e6f0),
      accent = Color(dark ? 0xffa996ff : 0xff5b42d6),
      tint = Color(dark ? 0xff2b254a : 0xffefebff);
  final shape = RoundedRectangleBorder(
    borderRadius: BorderRadius.circular(20),
    side: BorderSide(color: line),
  );
  final cs = ColorScheme.fromSeed(
    seedColor: violet,
    brightness: dark ? Brightness.dark : Brightness.light,
  ).copyWith(
    surface: card,
    onSurface: ink,
    primary: accent,
    onPrimary: dark ? const Color(0xff161133) : Colors.white,
    primaryContainer: tint,
    onPrimaryContainer: dark ? const Color(0xffd8d0ff) : const Color(0xff4631b5),
    secondaryContainer: subtle,
    onSecondaryContainer: ink,
    outline: line,
    outlineVariant: line,
    onSurfaceVariant: muted,
  );
  final btnShape = RoundedRectangleBorder(
    borderRadius: BorderRadius.circular(12),
  );
  const btnText = TextStyle(
    fontFamily: 'Jakarta',
    fontWeight: FontWeight.w600,
    fontSize: 13.5,
  );
  return ThemeData(
    useMaterial3: true,
    fontFamily: 'Inter',
    colorScheme: cs,
    scaffoldBackgroundColor: bg,
    dividerColor: line,
    dividerTheme: DividerThemeData(color: line, thickness: 1, space: 1),
    appBarTheme: AppBarTheme(
      centerTitle: false,
      backgroundColor: card,
      foregroundColor: ink,
      elevation: 0,
      scrolledUnderElevation: 0,
      surfaceTintColor: Colors.transparent,
      shape: Border(bottom: BorderSide(color: line)),
      titleTextStyle: TextStyle(
        fontFamily: 'Jakarta',
        fontWeight: FontWeight.w700,
        fontSize: 19,
        letterSpacing: -0.3,
        color: ink,
      ),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: card,
      surfaceTintColor: Colors.transparent,
      indicatorColor: tint,
      indicatorShape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
      ),
      height: 66,
      elevation: 0,
      labelTextStyle: WidgetStateProperty.resolveWith((states) {
        final selected = states.contains(WidgetState.selected);
        return TextStyle(
          fontFamily: 'Inter',
          color: selected ? accent : muted,
          fontSize: 11,
          fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
        );
      }),
      iconTheme: WidgetStateProperty.resolveWith((states) {
        final selected = states.contains(WidgetState.selected);
        return IconThemeData(
          color: selected ? accent : muted,
          size: 22,
        );
      }),
    ),
    cardTheme: CardThemeData(
      color: card,
      margin: EdgeInsets.zero,
      shape: shape,
      elevation: 0,
      surfaceTintColor: Colors.transparent,
    ),
    chipTheme: ChipThemeData(
      backgroundColor: card,
      selectedColor: tint,
      side: BorderSide(color: line),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(11)),
      labelStyle: TextStyle(
        fontFamily: 'Inter',
        fontSize: 12.5,
        fontWeight: FontWeight.w600,
        color: ink,
      ),
      secondaryLabelStyle: TextStyle(
        fontFamily: 'Inter',
        fontSize: 12.5,
        fontWeight: FontWeight.w700,
        color: accent,
      ),
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: subtle,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
      hintStyle: TextStyle(color: muted, fontSize: 14),
      labelStyle: TextStyle(color: muted, fontSize: 13.5),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(13),
        borderSide: BorderSide(color: line),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(13),
        borderSide: BorderSide(color: line),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(13),
        borderSide: BorderSide(color: accent, width: 1.5),
      ),
    ),
    // Keep filledButtonTheme strictly neutral in color so FilledButton.tonal
    // preserves Material 3 tonal surface colors instead of turning solid violet.
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        elevation: 0,
        minimumSize: const Size(0, 42),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        shape: btnShape,
        textStyle: btnText,
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size(0, 40),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
        foregroundColor: ink,
        side: BorderSide(color: line),
        shape: btnShape,
        textStyle: btnText,
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        minimumSize: const Size(0, 38),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        foregroundColor: accent,
        shape: btnShape,
        textStyle: btnText,
      ),
    ),
    listTileTheme: ListTileThemeData(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      iconColor: muted,
      textColor: ink,
    ),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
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
    final cs = Theme.of(context).colorScheme;
    Widget loading() => Scaffold(
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          spacing: 14,
          children: [
            const Brand(),
            const SizedBox(width: 28, height: 28, child: CircularProgressIndicator(strokeWidth: 2.8)),
          ],
        ),
      ),
    );
    Widget fail(Object e) => Scaffold(
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 420),
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: box([
                Center(
                  child: Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: rose.withValues(alpha: 0.12),
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(Icons.cloud_off_rounded, color: rose, size: 30),
                  ),
                ),
                Center(child: heading('Could not connect', 19)),
                Text(
                  message(e),
                  textAlign: TextAlign.center,
                  style: TextStyle(color: cs.onSurfaceVariant, height: 1.4),
                ),
                button('Retry', () => ref.invalidate(verify), true),
                button('Sign out', logout),
              ]),
            ),
          ),
        ),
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
  bool busy = false, obscure = true;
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
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final dark = Theme.of(context).brightness == Brightness.dark;
    final isReset = mode == 'Reset password';
    final isInfo = error.startsWith('Check your inbox');
    return Scaffold(
      body: Container(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: dark
                ? [const Color(0xff171530), const Color(0xff0d101c)]
                : [const Color(0xffeeebff), const Color(0xfff5f6fb)],
          ),
        ),
        child: SafeArea(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 460),
              child: ListView(
                shrinkWrap: true,
                padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
                children: [
                  const Center(child: Brand()),
                  const SizedBox(height: 12),
                  const Center(child: Mascot()),
                  const SizedBox(height: 6),
                  Text(
                    'Your AI-powered semester companion',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: cs.onSurfaceVariant, fontSize: 13.5),
                  ),
                  const SizedBox(height: 18),
                  box([
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      alignment: WrapAlignment.center,
                      children: [
                        for (final m in const [
                          'Sign in',
                          'Register',
                          'Reset password',
                        ])
                          ChoiceChip(
                            showCheckmark: false,
                            visualDensity: VisualDensity.compact,
                            padding: const EdgeInsets.symmetric(
                              horizontal: 8,
                              vertical: 4,
                            ),
                            label: Text(m, style: const TextStyle(fontSize: 12)),
                            selected: m == mode,
                            onSelected: (_) => setState(() {
                              error = '';
                              mode = m;
                            }),
                          ),
                      ],
                    ),
                    const SizedBox(height: 2),
                    heading(
                      mode == 'Sign in'
                          ? 'Welcome back'
                          : mode == 'Register'
                          ? 'Create your account'
                          : 'Reset password',
                      22,
                    ),
                    TextField(
                      controller: email,
                      keyboardType: TextInputType.emailAddress,
                      textInputAction: isReset ? TextInputAction.done : TextInputAction.next,
                      decoration: const InputDecoration(
                        labelText: 'Email address',
                        prefixIcon: Icon(Icons.mail_outline_rounded, size: 20),
                      ),
                    ),
                    if (!isReset)
                      TextField(
                        controller: pass,
                        obscureText: obscure,
                        textInputAction: TextInputAction.done,
                        onSubmitted: (_) => submit(false),
                        decoration: InputDecoration(
                          labelText: 'Password',
                          prefixIcon: const Icon(Icons.lock_outline_rounded, size: 20),
                          suffixIcon: IconButton(
                            onPressed: () => setState(() => obscure = !obscure),
                            icon: Icon(
                              obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined,
                              size: 20,
                            ),
                          ),
                        ),
                      ),
                    if (error.isNotEmpty)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                        decoration: BoxDecoration(
                          color: (isInfo ? emerald : rose).withValues(alpha: 0.1),
                          borderRadius: BorderRadius.circular(11),
                          border: Border.all(
                            color: (isInfo ? emerald : rose).withValues(alpha: 0.3),
                          ),
                        ),
                        child: Text(
                          error,
                          style: TextStyle(
                            color: isInfo ? emerald : rose,
                            fontSize: 13,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ),
                    if (busy)
                      const Padding(
                        padding: EdgeInsets.symmetric(vertical: 8),
                        child: LinearProgressIndicator(),
                      )
                    else ...[
                      button(mode, () => submit(false), true),
                      Row(
                        children: [
                          const Expanded(child: Divider()),
                          Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 10),
                            child: Text(
                              'or',
                              style: TextStyle(color: cs.onSurfaceVariant, fontSize: 12.5),
                            ),
                          ),
                          const Expanded(child: Divider()),
                        ],
                      ),
                      OutlinedButton.icon(
                        onPressed: () => submit(true),
                        icon: Container(
                          width: 20,
                          height: 20,
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            color: cs.primaryContainer,
                            shape: BoxShape.circle,
                          ),
                          child: Text(
                            'G',
                            style: TextStyle(
                              fontWeight: FontWeight.w800,
                              fontSize: 12,
                              color: cs.primary,
                            ),
                          ),
                        ),
                        label: const Text('Continue with Google'),
                      ),
                    ],
                  ]),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

final googleReady = GoogleSignIn.instance.initialize(
  serverClientId: config['webClientId'],
);
