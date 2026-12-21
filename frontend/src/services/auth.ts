import { initializeApp } from "@firebase/app";
import { getAuth } from "@firebase/auth";
const {
  VITE_FIREBASE_API_KEY: apiKey,
  VITE_FIREBASE_APP_ID: appId,
  VITE_FIREBASE_PROJECT_ID: projectId = "ai-study-planner-9286e",
} = import.meta.env;
export const auth =
  apiKey && appId
    ? getAuth(
        initializeApp({
          apiKey,
          appId,
          projectId,
          authDomain:
            import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
            projectId + ".firebaseapp.com",
          storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
          messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
          measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
        }),
      )
    : null;
