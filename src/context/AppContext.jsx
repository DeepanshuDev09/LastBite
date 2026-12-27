import React from "react";
import { createContext, useContext, useMemo, useState } from "react";
import { demoUsers } from "../data/demoData.js";

const AppContext = createContext(null);
const ACTIVE_USER_KEY = "lastbite-demo-user";
const BOOKINGS_KEY = "lastbite-demo-bookings";

export function AppProvider({ children }) {
  const [users] = useState(demoUsers);
  const [currentUserId, setCurrentUserId] = useState(() => {
    const savedId = localStorage.getItem(ACTIVE_USER_KEY);
    return demoUsers.some((user) => user.id === savedId) ? savedId : demoUsers[1].id;
  });
  const currentUser = users.find((user) => user.id === currentUserId) ?? users[1];
  const value = useMemo(() => ({
    users,
    currentUser,
    switchUser(id) {
      if (users.some((user) => user.id === id)) {
        localStorage.setItem(ACTIVE_USER_KEY, id);
        setCurrentUserId(id);
      }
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
  }), [users, currentUser]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used inside AppProvider");
  return context;
}
