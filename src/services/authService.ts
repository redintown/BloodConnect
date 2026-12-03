import "server-only";
import type { User } from "@supabase/supabase-js";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { AppError } from "@/lib/errors/AppError";
import { loginSchema, registerSchema, type LoginInput, type RegisterInput } from "@/schemas/auth.schema";
import {
  isSelfAssignableRole,
  type AppRole,
} from "@/lib/constants/roles";
import {
  assertAuthenticated,
  ensureHasAnyRole,
  ensureHasRole,
} from "@/lib/auth/authorization";
import { mapAuthError } from "@/lib/auth/mapAuthError";
import { isObfuscatedDuplicateSignUp } from "@/lib/auth/signUpGuards";

/**
 * Owns auth.users, profiles (signup bootstrap), and user_roles.
 * Authorization helpers here are the source of truth for privileged
 * service methods and route-group layouts.
 */

type ProfileClient = Pick<Awaited<ReturnType<typeof createClient>>, "from">;

function isUniqueViolation(error: { code?: string } | null): boolean {
  return error?.code === "23505";
}

function profileFromUser(user: User) {
  const metadata = user.user_metadata ?? {};
  const fullName =
    typeof metadata.full_name === "string" && metadata.full_name.trim().length > 0
      ? metadata.full_name.trim()
      : "User";
  const phone = typeof metadata.phone === "string" && metadata.phone.trim().length > 0 ? metadata.phone.trim() : null;
  return { id: user.id, full_name: fullName, phone };
}

async function insertProfile(supabase: ProfileClient, user: User): Promise<boolean> {
  const { error } = await supabase.from("profiles").insert(profileFromUser(user));
  if (!error || isUniqueViolation(error)) return true;
  return false;
}

async function tryAdminInsertProfile(user: User): Promise<boolean> {
  try {
    return await insertProfile(createAdminClient(), user);
  } catch (cause) {
    // The caller checks whether the trigger already created the row.
    if (cause instanceof AppError) throw cause;
    return false;
  }
}

/**
 * Creates the profiles row if missing. Safe to retry (unique id).
 * Prefers the RLS-scoped user client; falls back to the service-role
 * client when there is no session yet (email confirmation).
 */
export async function ensureProfile(user: User): Promise<void> {
  const supabase = await createClient();
  const { data: existing, error: readError } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (readError) {
    const created = (await insertProfile(supabase, user)) || (await tryAdminInsertProfile(user));
    if (!created) throw AppError.server(readError);
    return;
  }

  if (existing) return;

  const created = (await insertProfile(supabase, user)) || (await tryAdminInsertProfile(user));
  if (!created) throw AppError.server();
}

export async function enableDonorOnboarding(): Promise<void> {
  await requireAuth();
  const supabase = await createClient();
  const { error } = await supabase.rpc("enable_own_donor_role");
  if (error) throw AppError.server(error);
}

async function bootstrapAccount(user: User): Promise<void> {
  await ensureProfile(user);
  // An intent can only opt the authenticated account into public donor onboarding.
  if ((user.user_metadata?.onboarding_intent ?? user.user_metadata?.initial_role) === "DONOR") {
    const roles = await getCurrentUserRoles();
    if (!roles.includes("DONOR")) await enableDonorOnboarding();
  }
}

export async function registerUser(input: RegisterInput) {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    throw AppError.validation("Invalid input");
  }
  if (!isSelfAssignableRole(parsed.data.initialRole)) {
    throw AppError.unauthorized("Unauthorized");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
        phone: parsed.data.phone,
        onboarding_intent: parsed.data.initialRole,
      },
    },
  });

  if (error) throw mapAuthError(error);
  if (!data.user) throw AppError.server();

  // Confirm-email projects: duplicate emails return a fake user (empty
  // identities) instead of an error. Match the new-signup UX so callers
  // cannot enumerate registered emails.
  if (isObfuscatedDuplicateSignUp(data.user)) {
    return { user: data.user, session: null };
  }

  if (data.session) await bootstrapAccount(data.user);

  return { user: data.user, session: data.session };
}

export async function loginUser(input: LoginInput) {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    throw AppError.validation("Invalid input");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) throw mapAuthError(error);
  if (!data.user) throw AppError.unauthenticated("Invalid credentials");

  await bootstrapAccount(data.user);
  return data.user;
}

export async function logoutUser() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) throw mapAuthError(error);
}

export async function getCurrentUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  // Callers treat a missing or invalid session as logged out.
  if (error || !user) return null;
  return user;
}

/**
 * Returns the caller's roles from `user_roles` for service and routing authorization.
 */
export async function getCurrentUserRoles(): Promise<AppRole[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", user.id);

  if (error) throw AppError.server(error);

  return (data ?? []).map((row: { role: AppRole }) => row.role);
}

/** Throws if there is no authenticated session. */
export async function requireAuth(): Promise<User> {
  return assertAuthenticated(await getCurrentUser());
}

/** Throws AppError.unauthorized() if the current user lacks `role`. */
export async function requireRole(role: AppRole): Promise<User> {
  const user = await requireAuth();
  ensureHasRole(await getCurrentUserRoles(), role);
  return user;
}

/** Throws if the current user has none of the listed roles. */
export async function requireAnyRole(roles: AppRole[]): Promise<User> {
  const user = await requireAuth();
  ensureHasAnyRole(await getCurrentUserRoles(), roles);
  return user;
}
