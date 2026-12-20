import { useEffect, useState } from "react";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { seedProjects } from "@/src/data/seed";
import { firebaseEnvironment, getFirebaseServices } from "@/src/lib/firebase";
import { isValidProject } from "@/src/lib/projects";

export function useProjects(enabled = true) {
  const [projects, setProjects] = useState(seedProjects);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    firebaseEnvironment.configured ? "loading" : "ready"
  );

  useEffect(() => {
    if (!enabled || !firebaseEnvironment.configured) return;
    const { db } = getFirebaseServices();
    return onSnapshot(query(collection(db, "projects"), orderBy("order")), (snapshot) => {
      setProjects(snapshot.docs.flatMap((doc) => {
        const project = doc.data();
        return isValidProject(project, doc.id) ? [project] : [];
      }));
      setStatus("ready");
    }, () => setStatus("error"));
  }, [enabled]);

  return { projects, status };
}
