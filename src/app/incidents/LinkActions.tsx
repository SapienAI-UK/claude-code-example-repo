"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import styles from "./incidents.module.css";

type Action = "confirm" | "dismiss" | "undo";

const LABELS: Record<Action, { idle: string; pending: string }> = {
  confirm: { idle: "Confirm", pending: "Confirming..." },
  dismiss: { idle: "Dismiss", pending: "Dismissing..." },
  undo: { idle: "Undo dismissal", pending: "Undoing..." },
};

/** Admin buttons for one link. The API checks the role again; hiding the buttons is not the guard. */
export function LinkActions({ id, actions }: { id: number; actions: Action[] }) {
  const router = useRouter();
  const [pending, setPending] = useState<Action | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(action: Action) {
    setPending(action);
    setError(null);
    const res = await fetch(`/api/links/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "That didn't work. Try again in a moment.");
    }
    setPending(null);
    router.refresh();
  }

  return (
    <div className={styles.actions}>
      <div className={styles.buttons}>
        {actions.map((action) => (
          <button key={action} onClick={() => run(action)} disabled={pending !== null}>
            {pending === action ? LABELS[action].pending : LABELS[action].idle}
          </button>
        ))}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
