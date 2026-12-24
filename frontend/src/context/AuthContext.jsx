import { useState, useEffect } from "react";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";
import { auth, googleProvider } from "../firebase";
import { AuthContext } from "./authContextInstance";

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Track active role: either "user" (student) or "owner" (mess partner)
  const [activeRole, setActiveRoleState] = useState(() => {
    return localStorage.getItem("messta_role") || "user";
  });

  const setActiveRole = (role) => {
    setActiveRoleState(role);
    localStorage.setItem("messta_role", role);
  };

  // Signup accepting email, password, and chosen role
  const signup = async (email, password, role = "user") => {
    const res = await createUserWithEmailAndPassword(auth, email.trim(), password);
    setActiveRole(role);
    return res;
  };

  // Login accepting email, password, and chosen role
  const login = async (email, password, role = "user") => {
    const res = await signInWithEmailAndPassword(auth, email.trim(), password);
    setActiveRole(role);
    return res;
  };

  // Send password reset email
  const resetPassword = (email) => {
    return sendPasswordResetEmail(auth, email.trim());
  };

  // Google Sign-In with chosen role
  const loginWithGoogle = async (role = "user") => {
    // Explicitly prompt the user to choose their Google account each time
    googleProvider.setCustomParameters({
      prompt: "select_account",
    });
    const res = await signInWithPopup(auth, googleProvider);
    setActiveRole(role);
    return res;
  };

  // Logout function: clears session and stored role
  const logout = () => {
    localStorage.removeItem("messta_role");
    return signOut(auth);
  };

  // Listen to Firebase auth state changes on mount
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const value = {
    currentUser,
    activeRole,
    setActiveRole,
    signup,
    login,
    resetPassword,
    loginWithGoogle,
    logout,
    loading,
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
}

export { AuthContext };