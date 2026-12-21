import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
} from "@firebase/auth";
import { auth } from "../../services/auth";
import Companion from "../../components/scene/Companion";
import { GraduationCap, ArrowRight } from "lucide-react";
export function Brand() {
  return (
    <strong className="brand">
      <i>
        <GraduationCap size={23} />
      </i>
      <span>StudyMind</span>
      <em>AI</em>
    </strong>
  );
}
export default function Login() {
  const [mode, set] = useState("Sign in"),
    [msg, say] = useState("");
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<{ email: string; password: string }>();
  async function run(action: () => Promise<unknown>) {
    say("");
    try {
      await action();
    } catch (e) {
      const code = (e as { code?: string }).code || "";
      say(
        (
          {
            "auth/invalid-credential": "Check your email and password.",
            "auth/email-already-in-use":
              "There’s already an account for that email. Sign in or reset your password.",
            "auth/network-request-failed":
              "Check your internet connection and try again.",
            "auth/popup-closed-by-user": "Sign-in window closed.",
            "auth/popup-blocked": "Allow pop-ups to continue with Google.",
            "auth/too-many-requests": "Try signing in again in a few minutes.",
            "auth/weak-password": "Choose a longer password.",
          } as Record<string, string>
        )[code] ||
          (e instanceof z.ZodError
            ? "Enter a valid email address."
            : "Sign-in failed. Check your details and try again."),
      );
    }
  }
  return (
    <main className="login">
      <section>
        <Brand />
        <Companion />
        <h1>
          Turn your syllabus
          <br />
          into a <i>study plan.</i>
        </h1>
        <p>
          Plan your semester, explore difficult concepts and follow your
          progress in one place.
        </p>
      </section>
      <article>
        <form
          onSubmit={handleSubmit(({ email, password }) =>
            run(async () => {
              if (!auth) return;
              z.string().email().parse(email);
              if (mode === "Reset password") {
                await sendPasswordResetEmail(auth, email);
                say("Check your inbox for a reset link.");
              } else
                await (
                  mode === "Sign in"
                    ? signInWithEmailAndPassword
                    : createUserWithEmailAndPassword
                )(auth, email, password);
            }),
          )}
        >
          <h2>{mode === "Sign in" ? "Welcome back" : mode}</h2>
          <p>
            {mode === "Sign in"
              ? "Sign in to your StudyMind account."
              : "Use your student email address."}
          </p>
          <fieldset disabled={!auth || isSubmitting}>
            <label>
              Email address
              <input
                required
                type="email"
                autoComplete="email"
                placeholder="you@university.edu"
                {...register("email")}
              />
            </label>
            {mode !== "Reset password" && (
              <label>
                Password
                <input
                  required
                  type="password"
                  minLength={6}
                  autoComplete={
                    mode === "Sign in" ? "current-password" : "new-password"
                  }
                  {...register("password")}
                />
              </label>
            )}
            <button className="primary w-full">
              {mode}
              <ArrowRight size={17} />
            </button>
            <button
              type="button"
              className="w-full"
              onClick={() =>
                run(() => signInWithPopup(auth!, new GoogleAuthProvider()))
              }
            >
              Continue with Google
            </button>
          </fieldset>
          <div className="flex justify-between">
            {["Sign in", "Create account", "Reset password"]
              .filter((m) => m !== mode)
              .map((m) => (
                <button
                  className="link"
                  key={m}
                  type="button"
                  onClick={() => {
                    set(m);
                    say("");
                  }}
                >
                  {m}
                </button>
              ))}
          </div>
          <p role="status">
            {auth
              ? msg
              : "Firebase setup required. Add the web API key and app ID to .env.local and restart Vite."}
          </p>
        </form>
      </article>
    </main>
  );
}
