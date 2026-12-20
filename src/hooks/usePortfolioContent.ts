"use client";

import { resolveTalkEntries, type SavedTalkEntry } from "@/src/lib/talkEntries";
import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, orderBy, query, where, type Unsubscribe } from "firebase/firestore";
import { resolvePressContent } from "@/src/lib/press";
import { seedContent } from "@/src/data/seed";
import { firebaseEnvironment, getPublicDatabase } from "@/src/lib/firebase";
import type { PortfolioContent, PortfolioLabel, PortfolioSection, Profile, TimelineItem } from "@/src/types/content";

type Page = "home" | "careers" | "portfolio" | "admin";

export function usePortfolioContent(page: Page = "admin") {
  const [state, setState] = useState<{
    content: PortfolioContent;
    loading: boolean;
    source: "firebase" | "seed";
  }>({ content: seedContent, loading: firebaseEnvironment.configured, source: "seed" });

  useEffect(() => {
    if (!firebaseEnvironment.configured) return;
    const db = getPublicDatabase();
    const content = { ...seedContent };
    let entries: SavedTalkEntry[] = [];
    const pending = new Set<string>();
    const listeners: Unsubscribe[] = [];
    let received = false;
    let stopped = false;

    // Keep the first coherent snapshot together. A failed collection retains its seed.
    const publish = () => {
      if (stopped || pending.size) return;
      clearTimeout(timeout);
      const timeline = content.timeline.map((item) => resolveTalkEntries(item, entries));
      setState({ content: { ...content, timeline }, loading: false, source: received ? "firebase" : "seed" });
    };
    const timeout = window.setTimeout(() => {
      pending.clear();
      publish();
    }, 4500);

    function watch(key: string, subscribe: (done: (ok: boolean) => void) => Unsubscribe) {
      pending.add(key);
      listeners.push(subscribe((ok) => {
        received ||= ok;
        pending.delete(key);
        publish();
      }));
    }

    watch("profile", (done) => onSnapshot(doc(db, "profile", "main"), (snapshot) => {
      if (snapshot.exists()) content.profile = { ...snapshot.data(), id: "main" } as Profile;
      done(snapshot.exists());
    }, () => done(false)));

    if (page === "home" || page === "admin") {
      watch("press", (done) => onSnapshot(collection(db, "press"), (snapshot) => {
        content.press = resolvePressContent(snapshot.docs.map((item) => ({ id: item.id, data: item.data() })), seedContent.press);
        done(!snapshot.empty);
      }, () => done(false)));
    }
    if (page !== "portfolio") {
      const timeline = collection(db, "timeline");
      const records = page === "home" ? query(timeline, where("section", "==", "talks")) : query(timeline, orderBy("order"));
      watch("timeline", (done) => onSnapshot(records, (snapshot) => {
        if (!snapshot.empty) content.timeline = snapshot.docs.map((item) => ({ ...item.data(), id: item.id }) as TimelineItem);
        done(!snapshot.empty);
      }, () => done(false)));
      watch("entries", (done) => onSnapshot(collection(db, "talkEntries"), (snapshot) => {
        entries = snapshot.docs.map((item) => item.data() as SavedTalkEntry);
        done(!snapshot.empty);
      }, () => done(false)));
    }
    if (page === "careers" || page === "admin") {
      watch("sections", (done) => onSnapshot(query(collection(db, "sections"), orderBy("order")), (snapshot) => {
        if (!snapshot.empty) content.sections = snapshot.docs.map((item) => ({ ...item.data(), id: item.id }) as PortfolioSection);
        done(!snapshot.empty);
      }, () => done(false)));
      watch("labels", (done) => onSnapshot(query(collection(db, "labels"), orderBy("order")), (snapshot) => {
        if (!snapshot.empty) content.labels = snapshot.docs.map((item) => ({ ...item.data(), id: item.id }) as PortfolioLabel);
        done(!snapshot.empty);
      }, () => done(false)));
    }

    return () => {
      stopped = true;
      clearTimeout(timeout);
      listeners.forEach((unsubscribe) => unsubscribe());
    };
  }, [page]);

  return state;
}
