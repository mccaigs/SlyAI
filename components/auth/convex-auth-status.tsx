"use client";

import { useConvexAuth, useQuery } from "convex/react";
import { useState } from "react";
import { ConvexLoginForm } from "./convex-login-form";
import { api } from "@/convex/_generated/api";

export function ConvexAuthStatus() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const [showForm, setShowForm] = useState(false);
  const currentUser = useQuery(api.users.getCurrentUser);

  if (isLoading) {
    return (
      <div className="fixed bottom-4 right-4 rounded-lg bg-yellow-100 px-4 py-2 text-sm text-yellow-800 shadow-lg">
        Convex Auth: Loading...
      </div>
    );
  }

  const getStatusText = () => {
    if (!isAuthenticated) return "Logged out";
    if (!currentUser) return "Authenticated";
    if (currentUser.role) return `Logged in as ${currentUser.role}`;
    return "Logged in (no role found)";
  };

  return (
    <>
      <button
        onClick={() => setShowForm(!showForm)}
        className={`fixed bottom-4 right-4 rounded-lg px-4 py-2 text-sm shadow-lg ${
          isAuthenticated
            ? "bg-green-100 text-green-800 hover:bg-green-200"
            : "bg-gray-100 text-gray-800 hover:bg-gray-200"
        }`}
      >
        Convex Auth: {getStatusText()}
      </button>

      {showForm && (
        <div className="fixed bottom-16 right-4 z-50 w-80">
          <ConvexLoginForm />
        </div>
      )}
    </>
  );
}
