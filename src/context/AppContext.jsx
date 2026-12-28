import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../services/supabase.js";

const AppContext = createContext(null);
const BOOKINGS_KEY = "lastbite-demo-bookings";
const PROFILE_FIELDS = "id, display_name, role, shop_name, fssai_number, shop_latitude, shop_longitude";

async function fetchProfile(userId) {
  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_FIELDS)
    .eq("id", userId)
    .single();
  if (error) {
    if (error.code === "PGRST205" || /Could not find the table 'public\.profiles' in the schema cache/i.test(error.message)) {
      throw new Error("Your Supabase database is missing public.profiles. Run supabase/schema.sql in the Supabase SQL Editor. If the table already exists, run NOTIFY pgrst, 'reload schema'; then refresh and log in again.");
    }
    throw new Error(`Could not load your account profile: ${error.message}`);
  }
  return data;
}

function requireSupabase() {
  if (!supabase) throw new Error("Configure Supabase URL and anon key before using account features.");
  return supabase;
}

export function AppProvider({ children }) {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const sessionUserId = useRef(null);
  const authEventObserved = useRef(false);

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return undefined;
    }

    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      authEventObserved.current = true;
      const nextUserId = nextSession?.user?.id ?? null;
      if (nextUserId !== sessionUserId.current) {
        sessionUserId.current = nextUserId;
        setProfile(null);
        setProfileLoading(Boolean(nextUserId));
        setAuthError("");
      }
      setSession(nextSession);
      setAuthReady(true);
    });
    supabase.auth.getSession()
      .then(({ data, error }) => {
        if (!active || authEventObserved.current) return;
        if (error) setAuthError(`Could not restore your session: ${error.message}`);
        sessionUserId.current = data.session?.user?.id ?? null;
        setProfileLoading(Boolean(data.session?.user));
        setSession(data.session);
        setAuthReady(true);
      })
      .catch((error) => {
        if (active && !authEventObserved.current) {
          setAuthError(`Could not restore your session: ${error.message}`);
          setAuthReady(true);
        }
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!authReady || !session?.user) {
      setProfile(null);
      setProfileLoading(false);
      return undefined;
    }

    setProfileLoading(true);
    fetchProfile(session.user.id)
      .then((nextProfile) => {
        if (active) {
          setProfile(nextProfile);
          setAuthError("");
        }
      })
      .catch((error) => {
        if (active) setAuthError(error.message);
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });

    return () => { active = false; };
  }, [authReady, session?.user?.id]);

  const value = useMemo(() => ({
    session,
    user: session?.user ?? null,
    profile,
    currentUser: profile,
    authReady,
    profileLoading,
    authError,
    async signIn(email, password) {
      const client = requireSupabase();
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
      if (!data.user) throw new Error("Supabase did not return a signed-in user.");
      const nextProfile = await fetchProfile(data.user.id);
      setProfile(nextProfile);
      return nextProfile;
    },
    async signUp({ email, password, role, shopName, fssaiNumber }) {
      const client = requireSupabase();
      const emailRedirectTo = import.meta.env.WEBSITE_LINK?.trim();
      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: {
          ...(emailRedirectTo ? { emailRedirectTo } : {}),
          data: {
            role,
            ...(role === "seller" ? { shop_name: shopName, fssai_number: fssaiNumber } : {}),
          },
        },
      });
      if (error) throw new Error(error.message);
      if (data.session && data.user) {
        const nextProfile = await fetchProfile(data.user.id);
        setProfile(nextProfile);
        return { needsEmailConfirmation: false, profile: nextProfile };
      }
      return { needsEmailConfirmation: true, profile: null };
    },
    async signOut() {
      const client = requireSupabase();
      const { error } = await client.auth.signOut();
      if (error) throw new Error(error.message);
    },
    getBookings() {
      const bookings = JSON.parse(localStorage.getItem(BOOKINGS_KEY) ?? "[]");
      const now = Date.now();
      const current = bookings.map((booking) =>
        booking.status === "reserved" && new Date(booking.expires_at).getTime() <= now
          ? { ...booking, status: "expired" }
          : booking,
      );
      if (current.some((booking, index) => booking.status !== bookings[index].status)) {
        localStorage.setItem(BOOKINGS_KEY, JSON.stringify(current));
      }
      return current;
    },
    saveBooking(booking) {
      const bookings = JSON.parse(localStorage.getItem(BOOKINGS_KEY) ?? "[]");
      localStorage.setItem(BOOKINGS_KEY, JSON.stringify([booking, ...bookings]));
    },
    updateBooking(id, status) {
      const bookings = JSON.parse(localStorage.getItem(BOOKINGS_KEY) ?? "[]");
      localStorage.setItem(BOOKINGS_KEY, JSON.stringify(bookings.map((booking) => booking.id === id ? { ...booking, status } : booking)));
    },
  }), [session, profile, authReady, profileLoading, authError]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used inside AppProvider");
  return context;
}
