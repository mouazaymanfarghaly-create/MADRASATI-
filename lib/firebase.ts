import { initializeApp, getApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

// إعدادات مشروع Firebase الخاص بمنصة مدرستي.
const firebaseConfig = {
  apiKey: "AIzaSyDj15BkWOWCyW45sm8y0Qnz4dPU0ub31jk",
  authDomain: "madrasati-44103.firebaseapp.com",
  projectId: "madrasati-44103",
  messagingSenderId: "338515591106",
  appId: "1:338515591106:web:c6e3772bcad4ce05f0e05b"
};
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export default app;
