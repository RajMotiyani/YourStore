"use client";
import { useEffect, useState } from "react";
import { useT } from "./lang";

/** Copy / share the public shop link. */
export function ShareShop({ path, shopName }: { path: string; shopName: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const url = () => origin + path;
  const text = () => `Shop from ${shopName} 🛍️ See photos, prices and order here: ${url()}`;
  return (
    <div className="db-share">
      <div>
        <b>{t("Share your shop")}</b>
        <div className="muted">{t("Post it in your WhatsApp status, groups and Instagram bio.")}</div>
      </div>
      <div className="row">
        <a className="btn db-wa" href={`https://wa.me/?text=${encodeURIComponent(text())}`} target="_blank" rel="noreferrer">
          {t("Share on WhatsApp")}
        </a>
        <button
          className="secondary"
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url());
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {}
          }}
        >
          {copied ? t("✓ Copied") : t("Copy link")}
        </button>
      </div>
    </div>
  );
}
