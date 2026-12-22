part of 'main.dart';

const server = String.fromEnvironment(
  'API_URL',
  defaultValue: 'http://127.0.0.1:8000/api/v1',
);
final http =
    Dio(
        BaseOptions(
          baseUrl: server,
          connectTimeout: const Duration(seconds: 10),
          receiveTimeout: const Duration(minutes: 2),
        ),
      )
      ..interceptors.add(
        InterceptorsWrapper(
          onRequest: (o, h) async {
            try {
              if (!server.startsWith('https://') &&
                  (!kDebugMode || server != 'http://127.0.0.1:8000/api/v1'))
                throw 'Set an HTTPS API_URL for release.';
              final token = await auth.currentUser?.getIdToken();
              if (token == null) throw 'Please sign in again.';
              o.headers['Authorization'] = 'Bearer $token';
              if (o.path == '/auth/verify') {
                o.contentType = Headers.jsonContentType;
                o.data = {'id_token': token};
              }
              h.next(o);
            } catch (e) {
              h.reject(DioException(requestOptions: o, error: e));
            }
          },
        ),
      );
String message(Object e) {
  if (e is FirebaseAuthException) return e.message ?? e.code;
  if (e is DioException) {
    final r = e.response?.data;
    if (r is Map) {
      final detail = r['detail'] ?? r['error']?['details'];
      if (detail is List && detail.isNotEmpty) {
        return detail
            .map(
              (x) => x is Map
                  ? '${x['field'] ?? (x['loc'] is List && (x['loc'] as List).isNotEmpty ? (x['loc'] as List).last : 'Input')} · ${x['issue'] ?? x['msg']}'
                  : '$x',
            )
            .join('\n');
      }
      final errMsg = r['error'] is Map ? r['error']['message'] : null;
      return (r['message'] ?? errMsg ?? 'Could not complete your request.')
          .toString();
    }
    if (CancelToken.isCancel(e)) return 'Cancelled';
    return e.response == null
        ? 'Check your USB connection and start the local backend.'
        : 'Request failed (${e.response?.statusCode}). Please retry.';
  }
  return '$e';
}

class Envelope {
  final bool success;
  final dynamic data;
  final String message;
  Envelope(J j)
    : success = j['success'] == true,
      data = j['data'],
      message = j['message'] ?? '';
}

class Operation {
  final String method, path;
  Operation(String op)
    : method = op.split(' ').first,
      path = op.split(' ').last;
}

Future<dynamic> api(
  String op, {
  J? body,
  CancelToken? cancel,
  bool retry = true,
}) async {
  final request = Operation(op), path = request.path;
  final pdf =
      path.endsWith('/export') ||
      path.endsWith('/download') ||
      path.endsWith('?pdf=true');
  try {
    final res = await http.request(
      path,
      data: body == null
          ? null
          : body.values.any((x) => x is MultipartFile)
          ? FormData.fromMap(body)
          : body,
      options: Options(
        method: request.method.toUpperCase(),
        responseType: pdf ? ResponseType.bytes : ResponseType.json,
      ),
      cancelToken: cancel,
    );
    if (pdf) {
      final file = File(
        '${(await getTemporaryDirectory()).path}/StudyMind-${DateTime.now().millisecondsSinceEpoch}.pdf',
      );
      await file.writeAsBytes(res.data);
      final result = await OpenFilex.open(file.path);
      if (result.type != ResultType.done) throw result.message;
      return {'message': 'PDF opened'};
    }
    final response = Envelope(res.data);
    if (!response.success) throw response.message;
    final v = response.data;
    if (v is Map && v['job_id'] != null && !path.startsWith('/jobs/')) {
      final user = auth.currentUser?.uid;
      for (int i = 0; i < 90 && auth.currentUser?.uid == user; i++) {
        await Future.delayed(const Duration(seconds: 3));
        final j = await api('get /jobs/${v['job_id']}', cancel: cancel);
        if (j['status'] == 'completed') return j['result'];
        if (j['status'] == 'failed') throw j['error'] ?? 'Processing failed';
      }
      throw 'Processing is taking longer than expected. Check Documents.';
    }
    return v;
  } on DioException catch (e) {
    if (e.response?.statusCode == 401 && retry && auth.currentUser != null) {
      await auth.currentUser!.getIdToken(true);
      return api(
        op,
        body: body?.map(
          (k, v) => MapEntry(k, v is MultipartFile ? v.clone() : v),
        ),
        cancel: cancel,
        retry: false,
      );
    }
    rethrow;
  }
}

final dataProvider = FutureProvider.autoDispose.family<dynamic, String>((
  ref,
  path,
) {
  ref.watch(session);
  final token = CancelToken();
  ref.onDispose(token.cancel);
  return api('get $path', cancel: token).catchError((Object e) {
    if (path == '/semester/current' &&
        e is DioException &&
        e.response?.statusCode == 404)
      return <String, dynamic>{'sessions': []};
    throw e;
  });
});

class Data extends ConsumerWidget {
  final String path;
  final Widget Function(dynamic) render;
  const Data(this.path, this.render, {super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) => ref
      .watch(dataProvider(path))
      .when(
        loading: () => const LinearProgressIndicator(),
        error: (e, _) => box([
          Text(message(e)),
          button('Retry', () => ref.invalidate(dataProvider(path))),
        ]),
        data: render,
      );
}

Future<dynamic> perform(BuildContext ctx, String op, {J? body}) async {
  final token = CancelToken();
  final nav = Navigator.of(ctx, rootNavigator: true);
  final route = DialogRoute<void>(
    context: ctx,
    barrierDismissible: false,
    builder: (c) => PopScope(
      canPop: false,
      child: AlertDialog(
        content: const LinearProgressIndicator(),
        actions: [
          TextButton(
            onPressed: () => token.cancel(),
            child: const Text('Cancel'),
          ),
        ],
      ),
    ),
  );
  nav.push(route);
  try {
    final value = await api(op, body: body, cancel: token);
    if (ctx.mounted && op.split(' ').first != 'get')
      ProviderScope.containerOf(ctx, listen: false).invalidate(dataProvider);
    return value;
  } catch (e) {
    if (ctx.mounted) toast(ctx, message(e));
    return null;
  } finally {
    if (route.isActive) nav.removeRoute(route);
  }
}

void toast(BuildContext c, String text) => ScaffoldMessenger.of(c)
  ..hideCurrentSnackBar()
  ..showSnackBar(SnackBar(content: Text(text)));
