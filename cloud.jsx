import React, { useState, useEffect } from "react";
import { createClient } from "@supabase/supabase-js";
import { Cloud, Trash2, UserRound } from "lucide-react";
export async function request(body, session) {
  const res = await fetch("/api/check", {
    method: body ? "POST" : "GET",
    headers: {
      "content-type": "application/json",
      ...(session ? { authorization: "Bearer " + session.access_token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.headers.get("content-type")?.includes("application/json"))
    throw Error("Cloud unavailable.");
  const result = await res.json();
  if (!res.ok) throw Error(result.error || "Cloud check failed.");
  return result;
}
export function useCloud() {
  const [cloud, set] = useState({ loading: true });
  useEffect(() => {
    let active = true,
      subscription;
    request()
      .then((config) => {
        if (!active) return;
        if (!config.auth) return set({ config });
        const client = createClient(config.url, config.key);
        subscription = client.auth.onAuthStateChange((event, session) => {
          if (active) set({ config, client, session });
        }).data.subscription;
      })
      .catch(() => {
        if (active) set({});
      });
    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);
  return cloud;
}
export function Account({ cloud, report, open }) {
  const { client, session } = cloud;
  const [message, set] = useState(""),
    [items, load] = useState([]),
    [pending, lock] = useState(false);
  const [signup, choose] = useState(false);
  const table = () => client.from("submitcheck_reports");
  async function refresh() {
    const { data, error } = await table()
      .select("id,title,created_at,score")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw Error("Could not load reports. Check the database setup.");
    load(data);
  }
  async function run(action) {
    lock(true);
    set("");
    try {
      await action();
    } catch (e) {
      set(e.message);
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    load([]);
    if (session) run(refresh);
  }, [session?.user.id]);
  async function sign(event) {
    event.preventDefault();
    const { email, password } = Object.fromEntries(
      new FormData(event.currentTarget),
    );
    await run(async () => {
      const { data, error } = signup
        ? await client.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: location.origin },
          })
        : await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (!data.session)
        set("Check your email to confirm your account, then sign in.");
    });
  }
  return (
    <div className="account">
      <h2>
        <UserRound size={20} /> My account
      </h2>
      {!client ? (
        <p>
          {cloud.loading
            ? "Checking connection…"
            : "Cloud accounts are unavailable. You can still check work and save history on this device."}
        </p>
      ) : !session ? (
        <form onSubmit={sign}>
          <p>
            Sign in to save reports across devices. Local checks work without an
            account.
          </p>
          <label>
            Email
            <input name="email" required type="email" autoComplete="email" />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              minLength={8}
              required
              autoComplete={signup ? "new-password" : "current-password"}
            />
          </label>
          <button className="primary" disabled={pending}>
            {signup ? "Create account" : "Sign in"}
          </button>
          <button
            className="example"
            type="button"
            onClick={() => {
              choose(!signup);
              set("");
            }}
          >
            {signup ? "Already registered? Sign in" : "Create an account"}
          </button>
        </form>
      ) : (
        <>
          <p>{session.user.email}</p>
          <button
            disabled={pending}
            onClick={() =>
              run(async () => {
                const { error } = await client.auth.signOut({ scope: "local" });
                if (error) throw error;
              })
            }
          >
            Sign out
          </button>
          {report && (
            <>
              <p>
                Save a private copy of this report, including the full rubric
                and draft, to Supabase.
              </p>
              <button
                disabled={pending}
                className="primary"
                onClick={() =>
                  run(async () => {
                    const { error } = await table().insert({
                      title: report.doc.name.slice(0, 255),
                      score: report.score,
                      report,
                    });
                    if (error)
                      throw Error(
                        "Could not save this report. Check the database setup and 2 MB limit.",
                      );
                    await refresh();
                    set("Saved a new copy.");
                  })
                }
              >
                <Cloud /> Save report to cloud
              </button>
            </>
          )}
          <h3>Recent cloud reports</h3>
          {!items.length && !pending && <p>No cloud reports loaded.</p>}
          {items.map((item) => (
            <div className="row item" key={item.id}>
              <button
                disabled={pending}
                onClick={() =>
                  run(async () => {
                    const { data, error } = await table()
                      .select("report")
                      .eq("id", item.id)
                      .single();
                    if (
                      error ||
                      !data?.report?.doc?.text ||
                      !data.report.rows?.length
                    )
                      throw Error("Report unavailable.");
                    open(data.report);
                  })
                }
              >
                {item.title} · {item.score}% ·{" "}
                {new Date(item.created_at).toLocaleDateString()}
              </button>
              <button
                disabled={pending}
                aria-label="Delete cloud report"
                onClick={() => {
                  if (window.confirm("Delete this cloud copy permanently?"))
                    run(async () => {
                      const { error } = await table()
                        .delete()
                        .eq("id", item.id);
                      if (error) throw error;
                      await refresh();
                    });
                }}
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </>
      )}
      <p role="status">{pending ? "Working…" : message}</p>
    </div>
  );
}
