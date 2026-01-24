"use client";

import { useConvexAuth } from "convex/react";
import { useState } from "react";
import { ConvexLoginForm } from "./convex-login-form";

export function ConvexAuthStatus() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const [showForm, setShowForm] = useState(false);

  if (isLoading) {
    return (
      <div className="fixed bottom-4 right-4 rounded-lg bg-yellow-100 px-4 py-2 text-sm text-yellow-800 shadow-lg">
        Convex Auth: Loading...
      </div>
    );
  }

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
        Convex Auth: {isAuthenticated ? "Authenticated" : "Logged out"}
      </button>

      {showForm && (
        <div className="fixed bottom-16 right-4 z-50 w-80">
          <ConvexLoginForm />
        </div>
      )}
    </>
  );
}
