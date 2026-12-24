"use client";
import { createContext, useContext } from "react";
import type { Product, Session } from "./shop";
export function go(page: string) {
  const prev = location.hash;
  location.hash = page;
  if (location.hash === prev) window.dispatchEvent(new Event("hashchange"));
}
export function readRoute() {
  const [path, ...parts] = location.hash.slice(1).split("/");
  try {
    return { page: path || "home", arg: decodeURIComponent(parts.join("/")) };
  } catch {
    return { page: "home", arg: "" };
  }
}
// The panel grant lives only in this tab's memory. It is never sent to product image hosts.
let panelGrant = "";
export function grantPanel(token: string) {
  panelGrant = token;
}
export function lockPanel() {
  if (!panelGrant) return;
  const token = panelGrant;
  panelGrant = "";
  void fetch("/api/store", {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json", "X-SwiftKart": "shop", "X-Store-Access": token },
    body: JSON.stringify({ action: "lock" }),
  }).catch(() => {});
}
export async function downloadSource() {
  if (!panelGrant || readRoute().page !== "admin") throw new Error("Unlock the panel first.");
  const response = await fetch("/api/source", {
    cache: "no-store",
    headers: { "X-Store-Access": panelGrant },
  });
  if (!response.ok || !response.headers.get("Content-Type")?.includes("application/zip"))
    throw new Error("Unlock the panel again to download the project.");
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = "Flipkart-Demo.zip";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

// Only browsers without working first-party cookies need the in-tab fallback.
let fallback = "";
export function setFallback(token: string) {
  fallback = token;
  try {
    if (token) sessionStorage.setItem("sk-session", token);
    else sessionStorage.removeItem("sk-session");
  } catch {
    /* Keep only in memory if storage is unavailable. */
  }
}
export async function finishLogin(ticket: string) {
  setFallback("");
  const result = await api({ action: "session", ticket });
  if (result.token) setFallback(result.token);
}
export async function api<T = any>(body?: Record<string, unknown>, query = ""): Promise<T> {
  const access: Record<string, string> =
    panelGrant && readRoute().page === "admin" ? { "X-Store-Access": panelGrant } : {};
  try {
    fallback ||= sessionStorage.getItem("sk-session") || "";
  } catch {}
  let guest=localStorage.getItem("swift-guest");
 if(!guest){guest=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,"0")).join("");localStorage.setItem("swift-guest",guest)}
 access["X-Guest-Id"]=guest;
  const res = await fetch(
    "/api/store" + query,
    body
      ? {
          method: "POST",
          headers: { ...access, "Content-Type": "application/json", "X-SwiftKart": "shop" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store", headers: access },
  );
  const data: any = await res.json().catch(() => null);
  if (!res.ok || data === null) throw new Error(data?.error || "Store is unavailable. Try again.");
  return data;
}
export const context = createContext<
  Session & {
    visible: Product[];
    page: string;
    arg: string;
    busy: boolean;
    unlock: (token: string) => Promise<void>;
    lockAdmin: () => void;
    signOut: () => void;
    coupon: boolean;
    setCoupon: (x: boolean) => void;
    refresh: () => Promise<void>;
    notify: (message: string) => void;
    run: (f: () => Promise<void>) => Promise<void>;
    save: (p: Product) => void;
    change: (p: Product, qty: number, open?: boolean) => void;
  }
>(null!);
export const useShop = () => useContext(context);
