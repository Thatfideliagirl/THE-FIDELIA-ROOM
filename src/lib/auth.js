import { supabase } from "./supabaseClient.js";
import { ADMIN_EMAIL } from "./data.js";

const isEmail = (v) => v.includes("@");
// supabase-js doesn't always throw when the browser's own fetch fails (a
// dropped connection, a blocked domain, no signal) -- sometimes it resolves
// normally with an {error} whose message is the raw "Failed to fetch",
// which would otherwise show as an opaque "something went wrong" instead
// of the connection problem it actually is.
const isFetchFailure = (message) => /fetch/i.test(message || "");

// People sign in by email or Student ID. Supabase only signs in by email, so a Student ID is looked up
// first, and the database gives the email only when the password is right (supabase-private-student-emails.sql).
async function emailForNumber(number, password) {
  const { data, error } = await supabase.rpc("login_email", { p_identifier: number, p_password: password });
  if (!error) return data?.email ? { email: data.email } : { error: data?.reason === "wait" ? "too-many" : "no-match" };
  if (isFetchFailure(error.message)) return { error: "network" };
  // That file hasn't been run yet: the older lookup.
  const old = await supabase.rpc("email_for_login", { identifier: number });
  if (old.error && isFetchFailure(old.error.message)) return { error: "network" };
  return old.data ? { email: old.data } : { error: "not-found" };
}

// Every function below wraps its network call in try/catch: a blocked or
// dropped connection throws instead of returning Supabase's own {error}
// shape, and left uncaught that stalls the caller's loading state forever
// with no message shown. Network failures surface as "network" so the UI
// can say so, instead of hanging.
export async function signIn(identifier, password) {
  try {
    const typed = identifier.trim(); const found = isEmail(typed) ? { email: typed } : await emailForNumber(typed, password);
    if (found.error) return { error: found.error };
    const email = found.email;
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    // Any other Supabase error (unconfirmed email, rate limit, etc.) is rare
    // enough that it's more useful to show the real reason than to hide it
    // behind one generic "something went wrong" -- that's what made the last
    // occurrence of this impossible to diagnose without guessing.
    if (error) {
      if (isFetchFailure(error.message)) return { error: "network" };
      return { error: error.message.toLowerCase().includes("invalid") ? "wrong-password" : "unknown", detail: error.message };
    }
    return { user: data.user };
  } catch {
    return { error: "network" };
  }
}

// If the project requires email confirmation, signUp returns a user with no
// session -- the application itself can't be saved yet (nothing is signed
// in to authenticate that write). So the whole application is carried as
// signup metadata instead, and a database trigger creates the real
// applicants row automatically the moment their email gets confirmed (see
// supabase-email-confirm-trigger.sql). If confirmation is off, Supabase
// returns a session immediately and the caller inserts the applicant row
// itself right away, same as before -- this covers both cases without
// needing to know which mode the project is in.
export async function signUpApplicant({ name, email, phone, password, courseId, answers }) {
  try {
    const { data, error } = await supabase.auth.signUp({
      email, password,
      options: {
        emailRedirectTo: window.location.origin,
        data: { pendingApplication: true, name, phone: phone || "", courseId: courseId || "", answers: answers || [] },
      },
    });
    if (error) return { error: error.message };
    return { authUserId: data.user?.id || null, needsConfirmation: !data.session };
  } catch {
    return { error: "network" };
  }
}

export async function sendPasswordReset(email) {
  try {
    // Without an explicit redirectTo, Supabase sends the user back to
    // whatever "Site URL" is configured in the project's own Auth settings
    // -- which may not be this deployment at all. Pointing it at the page
    // that's actually running is what makes the link go anywhere useful.
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
    return { error: error?.message || null };
  } catch {
    return { error: "network" };
  }
}

export async function signOut() {
  await supabase.auth.signOut();
}

// Changing your own password from inside your profile: re-verify the old
// password first (signInWithPassword against your own email), then apply
// the new one -- same safety check as any "change password" flow, without
// needing the email-link route this app already has for "forgot password".
export async function changePassword(email, oldPassword, newPassword) {
  try {
    const { error: reauthError } = await supabase.auth.signInWithPassword({ email, password: oldPassword });
    if (reauthError) return { error: reauthError.message.toLowerCase().includes("invalid") ? "wrong-password" : reauthError.message };
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { error: error.message };
    return {};
  } catch {
    return { error: "network" };
  }
}

export function isAdminEmail(email) {
  return (email || "").toLowerCase() === ADMIN_EMAIL.toLowerCase();
}

export async function getCurrentUser() {
  const { data } = await supabase.auth.getUser();
  return data.user || null;
}
