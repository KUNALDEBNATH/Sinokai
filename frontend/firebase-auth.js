import { getApp, getApps, initializeApp } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  linkWithCredential,
  linkWithPopup,
  linkWithRedirect,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  validatePassword
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

const dialog = document.getElementById("authDialog");
const openButton = document.getElementById("authOpen");
const navInitials = document.getElementById("authNavInitials");
const navPhoto = document.getElementById("authNavPhoto");
const closeButton = document.getElementById("authClose");
const signOutButton = document.getElementById("authSignOut");
const dialogSignOutButton = document.getElementById("authDialogSignOut");
const googleButton = document.getElementById("googleSignIn");
const authMethods = document.getElementById("authMethods");
const emailForm = document.getElementById("emailAuthForm");
const emailInput = document.getElementById("authEmail");
const nameInput = document.getElementById("authName");
const nameField = document.getElementById("authNameField");
const passwordInput = document.getElementById("authPassword");
const passwordToggle = document.getElementById("authPasswordToggle");
const confirmInput = document.getElementById("authConfirmPassword");
const confirmField = document.getElementById("authConfirmField");
const confirmToggle = document.getElementById("authConfirmToggle");
const passwordStrength = document.getElementById("authPasswordStrength");
const strengthTrack = passwordStrength.querySelector('[role="meter"]');
const strengthFill = passwordStrength.querySelector(".auth-strength-fill");
const strengthLabel = document.getElementById("authStrengthLabel");
const submitButton = document.getElementById("emailAuthSubmit");
const resetButton = document.getElementById("passwordReset");
const resetForm = document.getElementById("resetPasswordForm");
const resetEmail = document.getElementById("resetEmail");
const resetSubmit = document.getElementById("resetPasswordSubmit");
const resetBack = document.getElementById("passwordResetBack");
const profilePanel = document.getElementById("authProfile");
const profilePhoto = document.getElementById("authUserPhoto");
const profileInitials = document.getElementById("authUserInitials");
const profileName = document.getElementById("authUserName");
const profileEmail = document.getElementById("authUserEmail");
const detailName = document.getElementById("authDetailName");
const detailEmail = document.getElementById("authDetailEmail");
const detailProvider = document.getElementById("authDetailProvider");
const detailVerification = document.getElementById("authDetailVerification");
const detailCreated = document.getElementById("authDetailCreated");
const detailLastSignIn = document.getElementById("authDetailLastSignIn");
const detailUid = document.getElementById("authDetailUid");
const avatarButtons = [...document.querySelectorAll("[data-profile-avatar]")];
const googleAvatarButton = document.getElementById("authUseGoogleAvatar");
const verificationMessage = document.getElementById("authVerificationMessage");
const resendVerificationButton = document.getElementById("authResendVerification");
const refreshVerificationButton = document.getElementById("authRefreshVerification");
const linkGoogleButton = document.getElementById("authLinkGoogle");
const status = document.getElementById("authStatus");
const title = document.getElementById("authTitle");
const intro = document.getElementById("authIntro");
const modeButtons = [...document.querySelectorAll("[data-auth-mode]")];
const actionButtons = [
  googleButton,
  submitButton,
  resetButton,
  resetSubmit,
  signOutButton,
  dialogSignOutButton,
  resendVerificationButton,
  refreshVerificationButton,
  linkGoogleButton,
  googleAvatarButton,
  ...avatarButtons
];

let auth = null;
let currentUser = null;
let authReady = false;
let busy = false;
let activeMode = "sign-in";
let pendingGoogleCredential = null;
let pendingGoogleEmail = "";
let unavailableMessage = "";

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

function setStatus(message, kind = "info") {
  status.textContent = message;
  status.dataset.kind = kind;
}

function setActionAvailability() {
  actionButtons.forEach((button) => {
    button.disabled = !authReady || busy || button.hidden;
  });
}

function authErrorCode(error) {
  return error && typeof error.code === "string" ? error.code : "auth/unknown";
}

function authErrorMessage(error) {
  const messages = {
    "auth/account-exists-with-different-credential": "This email already uses another sign-in method. Sign in with that method to securely link Google.",
    "auth/cancelled-popup-request": "Google sign-in was cancelled.",
    "auth/credential-already-in-use": "That Google account is already linked to another Sinokai account. No accounts were merged.",
    "auth/configuration-not-found": "Firebase Authentication isn't configured for this project. Finish Authentication setup in Firebase Console, then enable Google and Email/Password under Sign-in method.",
    "auth/email-already-in-use": "An account already uses this email. Sign in with that account instead.",
    "auth/invalid-credential": "The email or password is incorrect.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/invalid-login-credentials": "The email or password is incorrect.",
    "auth/network-request-failed": "A network error interrupted sign-in. Check your connection and try again.",
    "auth/operation-not-allowed": "This sign-in method is disabled in Firebase Console. Enable it under Authentication > Sign-in method.",
    "auth/popup-blocked": "Your browser blocked the Google sign-in window. Allow popups or try again.",
    "auth/popup-closed-by-user": "Google sign-in was cancelled.",
    "auth/requires-recent-login": "Please sign in again, then retry that account change.",
    "auth/too-many-requests": "Too many attempts. Wait a little and try again.",
    "auth/unauthorized-domain": "This website isn't authorized to sign in. Add its hostname under Firebase Console > Authentication > Settings > Authorized domains.",
    "auth/user-disabled": "This account is disabled. Please contact Sinokai support.",
    "auth/user-not-found": "The email or password is incorrect.",
    "auth/weak-password": "Choose a stronger password that meets the project's password policy.",
    "auth/password-does-not-meet-requirements": "Choose a stronger password that meets the project's password policy.",
    "auth/wrong-password": "The email or password is incorrect."
  };
  return messages[authErrorCode(error)] || "We couldn't complete that request. Please try again.";
}

function reportError(error) {
  const code = authErrorCode(error);
  if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request") {
    console.error("Firebase Authentication error code:", code);
  }
  setStatus(authErrorMessage(error), code.includes("popup-closed") || code.includes("cancelled-popup") ? "info" : "error");
}

function showSignInMode(mode = "sign-in") {
  activeMode = mode;
  const registering = mode === "register";
  authMethods.hidden = false;
  emailForm.hidden = false;
  resetButton.hidden = registering;
  resetForm.hidden = true;
  resetBack.hidden = true;
  profilePanel.hidden = true;
  nameField.hidden = !registering;
  nameInput.disabled = !registering;
  nameInput.required = registering;
  confirmField.hidden = !registering;
  confirmInput.disabled = !registering;
  confirmInput.required = registering;
  passwordStrength.hidden = !registering;
  passwordInput.autocomplete = registering ? "new-password" : "current-password";
  passwordInput.minLength = registering ? 8 : 0;
  title.textContent = registering ? "Create your account" : "Welcome back";
  intro.textContent = registering
    ? "Create your Sinokai account. We'll send an email verification link."
    : "Sign in to your Sinokai account or create one to get started.";
  submitButton.textContent = registering ? "Create account" : "Sign in";
  modeButtons.forEach((button) => {
    const selected = button.dataset.authMode === mode;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  updatePasswordStrength();
  setActionAvailability();
}

function showResetMode() {
  authMethods.hidden = true;
  emailForm.hidden = true;
  resetButton.hidden = true;
  resetForm.hidden = false;
  resetBack.hidden = false;
  profilePanel.hidden = true;
  title.textContent = "Reset your password";
  intro.textContent = "Enter your account email and we'll send a secure password-reset link.";
  resetEmail.value = emailInput.value.trim();
  setActionAvailability();
  window.requestAnimationFrame(() => resetEmail.focus());
}

function photoUrlFor(user) {
  if (!user.photoURL) return "";
  try {
    const url = new URL(user.photoURL, window.location.href);
    if (url.protocol === "https:" || (url.protocol === "http:" && url.origin === window.location.origin)) {
      return url.href;
    }
    return "";
  } catch {
    return "";
  }
}

function initialsFor(name) {
  const words = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "Q";
  const initials = words.length > 1 ? [words[0], words[words.length - 1]] : [words[0]];
  return initials.map((word) => Array.from(word)[0] || "").join("").toLocaleUpperCase();
}

function updateAccountButton(user) {
  if (!user) {
    openButton.classList.remove("is-signed-in");
    openButton.setAttribute("aria-label", "Log in");
    openButton.removeAttribute("title");
    navInitials.hidden = false;
    navInitials.textContent = "Log in";
    navPhoto.hidden = true;
    navPhoto.removeAttribute("src");
    return;
  }

  const name = user.displayName || user.email || "Sinokai account";
  const photo = photoUrlFor(user);
  openButton.classList.add("is-signed-in");
  openButton.setAttribute("aria-label", `Open account for ${name}`);
  openButton.title = name;
  navInitials.textContent = initialsFor(user.displayName || user.email);
  navInitials.hidden = Boolean(photo);
  navPhoto.hidden = !photo;
  if (photo) navPhoto.src = photo;
  else navPhoto.removeAttribute("src");
}

function providerLabel(user) {
  const labels = {
    "google.com": "Google",
    password: "Email and password",
    phone: "Phone"
  };
  const methods = [...new Set((user.providerData || [])
    .map((provider) => labels[provider.providerId] || provider.providerId)
    .filter(Boolean))];
  return methods.length ? methods.join(", ") : "Firebase";
}

function dateLabel(value) {
  if (!value) return "Unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Unavailable"
    : new Intl.DateTimeFormat(undefined, { year: "numeric", month: "short", day: "numeric" }).format(date);
}

function googlePhotoUrlFor(user) {
  const googleProvider = (user.providerData || []).find((provider) => provider.providerId === "google.com");
  return googleProvider ? photoUrlFor({ photoURL: googleProvider.photoURL }) : "";
}

function hasProvider(user, providerId) {
  return user.providerData.some((provider) => provider.providerId === providerId);
}

function showProfile(user) {
  authMethods.hidden = true;
  emailForm.hidden = true;
  resetButton.hidden = true;
  resetForm.hidden = true;
  resetBack.hidden = true;
  profilePanel.hidden = false;
  title.textContent = "Your account";
  intro.textContent = "You're signed in to Sinokai.";

  const name = user.displayName || user.email || "Sinokai account";
  profileName.textContent = name;
  profileEmail.textContent = user.email || "";
  updateAccountButton(user);
  signOutButton.hidden = false;

  const photo = photoUrlFor(user);
  profilePhoto.hidden = !photo;
  profileInitials.hidden = Boolean(photo);
  profileInitials.textContent = initialsFor(user.displayName || user.email);
  if (photo) profilePhoto.src = photo;
  else profilePhoto.removeAttribute("src");

  detailName.textContent = user.displayName || "Not set";
  detailEmail.textContent = user.email || "Not available";
  detailProvider.textContent = providerLabel(user);
  detailVerification.textContent = user.email
    ? (user.emailVerified ? "Verified" : "Not verified")
    : "Not applicable";
  detailCreated.textContent = dateLabel(user.metadata && user.metadata.creationTime);
  detailLastSignIn.textContent = dateLabel(user.metadata && user.metadata.lastSignInTime);
  detailUid.textContent = user.uid;

  const googlePhoto = googlePhotoUrlFor(user);
  googleAvatarButton.hidden = !googlePhoto || googlePhoto === photo;
  avatarButtons.forEach((button) => {
    const avatarUrl = new URL(button.dataset.profileAvatar, window.location.href).href;
    button.setAttribute("aria-pressed", String(avatarUrl === photo));
  });

  const passwordAccount = hasProvider(user, "password") && Boolean(user.email);
  const needsVerification = passwordAccount && !user.emailVerified;
  verificationMessage.hidden = !needsVerification;
  verificationMessage.textContent = needsVerification
    ? "Verify your email before using any account-only features. Check your inbox, then refresh your verification status here."
    : "";
  resendVerificationButton.hidden = !needsVerification;
  refreshVerificationButton.hidden = !needsVerification;
  linkGoogleButton.hidden = !passwordAccount || hasProvider(user, "google.com");
  dialogSignOutButton.hidden = false;
  setActionAvailability();
}

function renderAuthState(user) {
  const wasSignedIn = Boolean(currentUser);
  currentUser = user;
  notifyRouteAuthState(user);
  if (!user) {
    updateAccountButton(null);
    signOutButton.hidden = true;
    if (wasSignedIn) showSignInMode("sign-in");
    setStatus("", "info");
    setActionAvailability();
    return;
  }

  showProfile(user);
  if (hasProvider(user, "password") && user.email && !user.emailVerified) {
    setStatus("Please verify your email address. You can resend the verification link below.", "info");
  } else {
    setStatus("Signed in successfully.", "success");
  }
}

function notifyRouteAuthState(user) {
  const emailNeedsVerification = user &&
    hasProvider(user, "password") &&
    Boolean(user.email) &&
    !user.emailVerified;
  window.dispatchEvent(new CustomEvent("sinokai:auth-state", {
    detail: { authenticated: Boolean(user) && !emailNeedsVerification }
  }));
}

function getActionCodeSettings() {
  const continueUrl = new URL(window.location.pathname, window.location.origin);
  continueUrl.hash = "#home";
  return { url: continueUrl.href, handleCodeInApp: false };
}

function completeSignIn(user) {
  currentUser = user;
  notifyRouteAuthState(user);
  clearPasswordFields();
  if (hasProvider(user, "password") && user.email && !user.emailVerified) {
    showProfile(user);
    setStatus("You're signed in, but verify your email before using account-only features.", "info");
    return;
  }
  if (dialog.open) dialog.close();
}

function captureGoogleCollision(error) {
  if (authErrorCode(error) !== "auth/account-exists-with-different-credential") return false;
  pendingGoogleCredential = GoogleAuthProvider.credentialFromError(error);
  pendingGoogleEmail = error.customData && typeof error.customData.email === "string"
    ? error.customData.email.toLowerCase()
    : "";
  showSignInMode("sign-in");
  setStatus(authErrorMessage(error), "error");
  return true;
}

async function linkPendingGoogleAccount(user) {
  if (!pendingGoogleCredential) return false;
  const credential = pendingGoogleCredential;
  const googleEmail = pendingGoogleEmail;
  pendingGoogleCredential = null;
  pendingGoogleEmail = "";
  if (!googleEmail || !user.email || googleEmail !== user.email.toLowerCase()) {
    setStatus("You signed in, but the Google account couldn't be linked because the account emails didn't match. No accounts were merged.", "error");
    return false;
  }
  try {
    const result = await linkWithCredential(user, credential);
    currentUser = result.user;
    renderAuthState(result.user);
    return true;
  } catch (error) {
    console.error("Firebase account-link error code:", authErrorCode(error));
    setStatus(authErrorMessage(error), "error");
    return false;
  }
}

async function runAction(button, progressMessage, action) {
  if (!authReady || busy) return;
  busy = true;
  button.setAttribute("aria-busy", "true");
  setActionAvailability();
  setStatus(progressMessage, "info");
  try {
    await action();
  } catch (error) {
    reportError(error);
  } finally {
    busy = false;
    button.removeAttribute("aria-busy");
    setActionAvailability();
  }
}

function updatePasswordStrength() {
  const value = passwordInput.value;
  const checks = [
    value.length >= 8,
    value.length >= 12,
    /[a-z]/.test(value),
    /[A-Z]/.test(value),
    /\d/.test(value),
    /[^A-Za-z0-9]/.test(value)
  ];
  const score = Math.max(0, Math.min(4, checks.filter(Boolean).length - 1));
  const strength = score >= 4 ? "strong" : score === 3 ? "good" : score === 2 ? "fair" : "weak";
  const label = score >= 4 ? "Strong" : score === 3 ? "Good" : score === 2 ? "Fair" : "Weak";
  passwordStrength.dataset.strength = strength;
  strengthLabel.textContent = label;
  strengthFill.style.width = `${(score / 4) * 100}%`;
  strengthTrack.setAttribute("aria-valuenow", String(score));
  strengthTrack.setAttribute("aria-valuetext", label);
}

function togglePasswordVisibility(input, button) {
  const revealing = input.type === "password";
  input.type = revealing ? "text" : "password";
  button.textContent = revealing ? "Hide" : "Show";
  button.setAttribute("aria-label", `${revealing ? "Hide" : "Show"} ${input.id === "authConfirmPassword" ? "confirm password" : "password"}`);
  button.setAttribute("aria-pressed", String(revealing));
}

function showUnavailable(message) {
  authReady = false;
  unavailableMessage = message;
  setActionAvailability();
  setStatus(unavailableMessage, "error");
  notifyRouteAuthState(null);
}

function isConfigured(config) {
  return config && ["apiKey", "authDomain", "projectId", "appId"].every((key) => (
    typeof config[key] === "string" && config[key].trim().length > 0
  ));
}

function isSupportedOrigin() {
  if (window.location.protocol === "https:") return true;
  return window.location.protocol === "http:" &&
    ["localhost", "127.0.0.1"].includes(window.location.hostname);
}

function getUnavailableMessage(config) {
  const reasons = [];
  if (!isSupportedOrigin()) {
    reasons.push("Open this site through localhost or HTTPS, not as a local file.");
  }
  if (!isConfigured(config)) {
    reasons.push("Connect a Firebase web app and enable Google and Email/Password sign-in.");
  }
  return `Authentication is disabled until setup is complete. ${reasons.join(" ")}`;
}

function normalizeEmail(input) {
  const value = input.value.trim();
  input.value = value;
  return value;
}

function clearPasswordFields() {
  passwordInput.value = "";
  confirmInput.value = "";
  if (passwordInput.type !== "password") togglePasswordVisibility(passwordInput, passwordToggle);
  if (confirmInput.type !== "password") togglePasswordVisibility(confirmInput, confirmToggle);
  updatePasswordStrength();
}

function reportResetResult(error) {
  if (authErrorCode(error) === "auth/user-not-found") {
    setStatus("If an account exists for this address, a password-reset email has been sent. Check your inbox and spam folder.", "success");
    return;
  }
  reportError(error);
}

function finishActionCodeRedirect(result) {
  if (result.operationType === "link") {
    currentUser = result.user;
    showProfile(result.user);
    setStatus("Your Google account is now linked.", "success");
    if (!dialog.open) dialog.showModal();
    return;
  }
  completeSignIn(result.user);
}

async function initializeAuthentication() {
  const config = window.SINOKAI_FIREBASE_CONFIG;
  if (!isConfigured(config) || !isSupportedOrigin()) {
    unavailableMessage = getUnavailableMessage(config);
    console.warn(unavailableMessage);
    showUnavailable(unavailableMessage);
    return;
  }

  try {
    const app = getApps().length ? getApp() : initializeApp(config);
    auth = getAuth(app);
    await setPersistence(auth, browserLocalPersistence);
    authReady = true;
    unavailableMessage = "";
    setStatus("", "info");
    setActionAvailability();
    onAuthStateChanged(auth, renderAuthState, reportError);

    try {
      const redirectResult = await getRedirectResult(auth);
      if (redirectResult) finishActionCodeRedirect(redirectResult);
    } catch (error) {
      if (captureGoogleCollision(error)) {
        if (!dialog.open) dialog.showModal();
      } else {
        reportError(error);
        if (!dialog.open) dialog.showModal();
      }
    }
  } catch (error) {
    console.error("Firebase Authentication initialization error code:", authErrorCode(error));
    showUnavailable("Authentication could not connect to Firebase. Check the Firebase web-app configuration and authorized domain.");
  }
}

modeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    showSignInMode(button.dataset.authMode);
    setStatus(authReady ? "" : unavailableMessage, authReady ? "info" : "error");
  });
});

openButton.addEventListener("click", () => {
  if (!dialog.open) dialog.showModal();
});

window.addEventListener("sinokai:login-required", () => {
  if (!dialog.open) dialog.showModal();
});

closeButton.addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener("close", () => {
  clearPasswordFields();
  if (currentUser) showProfile(currentUser);
  else showSignInMode("sign-in");
});

passwordReset.addEventListener("click", () => showResetMode());
resetBack.addEventListener("click", () => {
  showSignInMode("sign-in");
  setStatus(authReady ? "" : unavailableMessage, authReady ? "info" : "error");
  emailInput.focus();
});
passwordToggle.addEventListener("click", () => togglePasswordVisibility(passwordInput, passwordToggle));
confirmToggle.addEventListener("click", () => togglePasswordVisibility(confirmInput, confirmToggle));
passwordInput.addEventListener("input", updatePasswordStrength);

emailForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!emailForm.reportValidity()) return;
  const email = normalizeEmail(emailInput);
  const password = passwordInput.value;
  const registering = activeMode === "register";
  const name = nameInput.value.trim();

  if (registering && name.length < 2) {
    setStatus("Enter your full name (at least 2 characters).", "error");
    nameInput.focus();
    return;
  }
  if (registering && password.length < 8) {
    setStatus("Choose a password with at least 8 characters.", "error");
    passwordInput.focus();
    return;
  }
  if (registering && password !== confirmInput.value) {
    setStatus("The passwords don't match.", "error");
    confirmInput.focus();
    return;
  }

  await runAction(submitButton, registering ? "Creating your account..." : "Signing in...", async () => {
    if (registering) {
      const policy = await validatePassword(auth, password);
      if (!policy.isValid) {
        setStatus("Choose a stronger password that meets the project's password policy.", "error");
        passwordInput.focus();
        return;
      }

      const credential = await createUserWithEmailAndPassword(auth, email, password);
      currentUser = credential.user;
      clearPasswordFields();
      showProfile(credential.user);
      let profileUpdated = true;
      try {
        await updateProfile(credential.user, { displayName: name });
        currentUser = auth.currentUser;
      } catch (error) {
        profileUpdated = false;
        console.error("Firebase profile update error code:", authErrorCode(error));
      }

      try {
        await sendEmailVerification(credential.user, getActionCodeSettings());
        const nameNotice = profileUpdated ? "" : " Your account was created, but the profile name could not be saved.";
        setStatus(`Account created. A verification link was sent to ${email}. Check your inbox and spam folder.${nameNotice}`, profileUpdated ? "success" : "error");
      } catch (error) {
        console.error("Firebase email-verification error code:", authErrorCode(error));
        setStatus(`Account created, but the verification email could not be sent. Use “Resend verification email” to try again.${profileUpdated ? "" : " Your profile name could not be saved."}`, "error");
      }
      showProfile(auth.currentUser || credential.user);
      return;
    }

    const hadPendingGoogleLink = Boolean(pendingGoogleCredential);
    const credential = await signInWithEmailAndPassword(auth, email, password);
    const linked = hadPendingGoogleLink ? await linkPendingGoogleAccount(credential.user) : false;
    if (hadPendingGoogleLink) {
      showProfile(currentUser || credential.user);
      if (linked) setStatus("Signed in and Google was linked to your existing account.", "success");
      return;
    }
    completeSignIn(credential.user);
  });
});

resetForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!resetForm.reportValidity()) return;
  const email = normalizeEmail(resetEmail);
  await runAction(resetSubmit, "Sending reset email...", async () => {
    try {
      await sendPasswordResetEmail(auth, email, getActionCodeSettings());
    } catch (error) {
      if (authErrorCode(error) === "auth/user-not-found") {
        reportResetResult(error);
        return;
      }
      throw error;
    }
    setStatus("If an account exists for this address, a password-reset email has been sent. Check your inbox and spam folder.", "success");
  });
});

googleButton.addEventListener("click", () => {
  runAction(googleButton, "Connecting to Google...", async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      completeSignIn(result.user);
    } catch (error) {
      if (captureGoogleCollision(error)) return;
      if (authErrorCode(error) === "auth/popup-blocked") {
        setStatus("Popup blocked. Continuing with Google sign-in...", "info");
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      throw error;
    }
  });
});

resetSubmit.addEventListener("click", () => {
  if (!resetEmail.value.trim()) {
    setStatus("Enter the email address for your account.", "error");
    resetEmail.focus();
  }
});

resendVerificationButton.addEventListener("click", () => {
  runAction(resendVerificationButton, "Sending verification email...", async () => {
    if (!currentUser) throw new Error("No signed-in user is available.");
    await sendEmailVerification(currentUser, getActionCodeSettings());
    setStatus("Verification email sent. Check your inbox and spam folder.", "success");
  });
});

refreshVerificationButton.addEventListener("click", () => {
  runAction(refreshVerificationButton, "Checking verification...", async () => {
    if (!currentUser) throw new Error("No signed-in user is available.");
    await reload(currentUser);
    currentUser = auth.currentUser;
    renderAuthState(currentUser);
    if (currentUser.emailVerified) setStatus("Your email is verified.", "success");
    else setStatus("Your email is not verified yet. Open the link in your inbox, then try again.", "info");
  });
});

linkGoogleButton.addEventListener("click", () => {
  runAction(linkGoogleButton, "Linking Google account...", async () => {
    if (!currentUser) throw new Error("Sign in before linking a provider.");
    try {
      const result = await linkWithPopup(currentUser, googleProvider);
      currentUser = result.user;
      renderAuthState(currentUser);
      setStatus("Google account linked to your existing Sinokai account.", "success");
    } catch (error) {
      if (authErrorCode(error) === "auth/popup-blocked") {
        await linkWithRedirect(currentUser, googleProvider);
        return;
      }
      throw error;
    }
  });
});

avatarButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const avatarUrl = new URL(button.dataset.profileAvatar, window.location.href).href;
    runAction(button, "Updating your avatar...", async () => {
      if (!auth.currentUser) throw new Error("Sign in before changing your avatar.");
      await updateProfile(auth.currentUser, { photoURL: avatarUrl });
      currentUser = auth.currentUser;
      showProfile(currentUser);
      setStatus("Your avatar has been updated.", "success");
    });
  });
});

googleAvatarButton.addEventListener("click", () => {
  runAction(googleAvatarButton, "Restoring your Google photo...", async () => {
    if (!auth.currentUser) throw new Error("Sign in before changing your avatar.");
    const googlePhoto = googlePhotoUrlFor(auth.currentUser);
    if (!googlePhoto) throw new Error("No Google profile photo is available for this account.");
    await updateProfile(auth.currentUser, { photoURL: googlePhoto });
    currentUser = auth.currentUser;
    showProfile(currentUser);
    setStatus("Your Google profile photo has been restored.", "success");
  });
});

async function signOutUser(button) {
  await runAction(button, "Signing out...", async () => {
    await signOut(auth);
    if (dialog.open) dialog.close();
    if (window.location.hash && window.location.hash !== "#home") window.location.hash = "#home";
    setStatus("You have signed out.", "success");
  });
}

signOutButton.addEventListener("click", () => signOutUser(signOutButton));
dialogSignOutButton.addEventListener("click", () => signOutUser(dialogSignOutButton));

void initializeAuthentication();
