"use client";

import { useEffect, useRef, useState } from "react";
import { subscribeToast } from "@/lib/clipboard";

export function Toast() {
  const [message, setMessage] = useState("");
  const [visible, setVisible] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return subscribeToast((next) => {
      setMessage(next);
      setVisible(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setVisible(false), 1700);
    });
  }, []);

  return (
    <div id="toast" role="status" className={visible ? "on" : undefined}>
      {message}
    </div>
  );
}
