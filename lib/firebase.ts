import { initializeApp, getApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyAxj5FyMFqIa20-gqN7ZKikKf46cSkV39w",
  authDomain: "madrasati-pluse.firebaseapp.com",
  projectId: "madrasati-pluse",
  storageBucket: "madrasati-pluse.firebasestorage.app",
  messagingSenderId: "506468457049",
  appId: "1:506468457049:web:9771a581a7dfd4899def48"
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export default app;
