"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

declare global {
  interface Window {
    FB?: any;
    fbAsyncInit?: () => void;
  }
}

type Session = { waba_id?: string; phone_number_id?: string; business_app?: boolean };

/** Loads Facebook's SDK and opens Meta's WhatsApp signup popup. */
export function ConnectWhatsApp({ appId, configId, version, connectedNumber }: { appId: string; configId: string; version: string; connectedNumber: string }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<"idle" | "popup" | "saving" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");
  const session = useRef<Session>({});
  const code = useRef<string>("");

  useEffect(() => {
    if (!appId) return;
    window.fbAsyncInit = () => {
      window.FB.init({ appId, autoLogAppEvents: true, xfbml: false, version });
      setReady(true);
    };
    if (window.FB) window.fbAsyncInit();
    else if (!document.getElementById("facebook-jssdk")) {
      const s = document.createElement("script");
      s.id = "facebook-jssdk";
      s.src = "https://connect.facebook.net/en_US/sdk.js";
      s.async = true;
      s.crossOrigin = "anonymous";
      document.body.appendChild(s);
    }
    // The popup tells us which WhatsApp account and number the owner picked.
    const onMessage = (e: MessageEvent) => {
      if (!/(^|\.)facebook\.com$/.test(new URL(e.origin).hostname)) return;
      let d: any;
      try {
        d = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
      } catch {
        return;
      }
      if (d?.type !== "WA_EMBEDDED_SIGNUP") return;
      if (d.event === "CANCEL") {
        setState("idle");
        if (d.data?.error_message) setMsg(d.data.error_message);
        return;
      }
      if (String(d.event).startsWith("FINISH")) {
        session.current = {
          waba_id: d.data?.waba_id,
          phone_number_id: d.data?.phone_number_id,
          business_app: d.event === "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING",
        };
        void save();
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [appId, version]);

  // Needs both the code (from the login callback) and the account (from the popup message).
  async function save() {
    const c = code.current;
    if (!c || !session.current.waba_id) return;
    code.current = ""; // use the one-time code once
    setState("saving");
    setMsg("");
    const res = await fetch("/api/whatsapp/connect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: c, ...session.current }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setState("error");
      setMsg(j.error || "Could not connect. Please try again.");
      return;
    }
    setState("done");
    setMsg(j.number ? `Connected +${j.number}. Send "Hi" to it from another phone to test.` : "Connected.");
    router.refresh();
  }

  function start() {
    setMsg("");
    session.current = {};
    code.current = "";
    setState("popup");
    window.FB.login(
      (r: any) => {
        const c = r?.authResponse?.code;
        if (!c) {
          setState((s) => (s === "popup" ? "idle" : s));
          return;
        }
        code.current = c;
        void save();
      },
      {
        config_id: configId,
        response_type: "code",
        override_default_response_type: true,
        extras: { setup: {}, featureType: "whatsapp_business_app_onboarding", sessionInfoVersion: "3" },
      }
    );
  }

  if (!appId || !configId) {
    return (
      <p className="notice" style={{ margin: 0 }}>
        The &quot;Connect WhatsApp&quot; button turns on once the app&apos;s Meta setup is done (see the README, &quot;Use your existing WhatsApp number&quot;).
      </p>
    );
  }

  return (
    <div>
      <button type="button" className="wa-connect" onClick={start} disabled={!ready || state === "popup" || state === "saving"}>
        {state === "saving" ? "Setting up your number…" : state === "popup" ? "Finish in the Facebook window…" : connectedNumber ? "Reconnect WhatsApp" : "Connect my WhatsApp number"}
      </button>
      {msg && <p className={state === "error" ? "notice" : "muted"} style={{ marginBottom: 0 }}>{msg}</p>}
    </div>
  );
}
