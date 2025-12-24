import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyCUGY0sLQY-nO2XaxUjguSdcLiBtzOfPVI",
  authDomain: "docustore-21d5f.firebaseapp.com",
  projectId: "docustore-21d5f",
  storageBucket: "docustore-21d5f.firebasestorage.app",
  messagingSenderId: "1065862601514",
  appId: "1:1065862601514:web:6403ec3456873d9bb81c53",
  measurementId: "G-G6DHQBNFF2"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);
export const storage = getStorage(app);