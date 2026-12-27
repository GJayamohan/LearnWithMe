"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
// Page shown after clicking "Start": the rules, and for proctored assessments
// the camera / microphone / screen-share check. The attempt (and its timer)
// is only created when the student presses the final start button.
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ProctorGate from "@/components/ProctorGate";
import { api, Button, Card, ErrorBox, Loader, PageHeader, useFetch } from "@/components/ui";

export default function StartPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const state = useFetch<any>("/api/student/dashboard");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const a = state.data?.assessments.find((x: any) => String(x.id) === id);

  // already started or finished: go to the right place
  useEffect(() => {
    if (a?.attemptStatus === "in_progress") router.replace(`/student/attempt/${a.attemptId}`);
    if (a?.attemptStatus === "submitted") router.replace(`/student/results/${a.attemptId}`);
  }, [a, router]);

  async function start() {
    setBusy(true);
    setError("");
    try {
      const r = await api(`/api/student/assessments/${id}/start`, { method: "POST" });
      router.push(`/student/attempt/${r.attemptId}`); // client-side navigation keeps the camera and screen streams
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <Loader state={state}>
      {() =>
        !a ? (
          <Card className="p-6 text-sm text-slate-600">This assessment is not available. <Link href="/student/assessments" className="font-medium text-indigo-700 hover:underline">Back to assessments</Link></Card>
        ) : a.attemptStatus !== "not_started" ? null : a.assessmentStatus === "closed" ? (
          <Card className="p-6 text-sm text-slate-600">This assessment is closed.</Card>
        ) : (
          <div className="mx-auto max-w-3xl">
            <PageHeader title={a.title} sub={`${a.courseCode} · ${a.questions} questions · ${a.durationMinutes} minutes · pass mark ${a.passPercent}%`} />
            <Card className="mb-5 p-5">
              <h2 className="text-sm font-semibold text-slate-900">Before you start</h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
                <li>The timer starts when you press the start button and keeps running even if you refresh or close the page.</li>
                <li>Your answers are saved as you go. When time runs out the test is submitted automatically.</li>
                <li>You can submit only once. Scores appear after your instructor releases the results.</li>
                {a.proctored && <li>This assessment is proctored: your camera, microphone and screen must stay on until you submit.</li>}
              </ul>
            </Card>
            <div className="mb-3"><ErrorBox message={error} /></div>
            {a.proctored ? (
              <ProctorGate onReady={start} readyLabel="Start assessment" busy={busy} />
            ) : (
              <div className="flex justify-end gap-2">
                <Link href="/student/assessments"><Button variant="secondary">Not now</Button></Link>
                <Button onClick={start} disabled={busy}>{busy ? "Starting..." : "Start assessment"}</Button>
              </div>
            )}
          </div>
        )
      }
    </Loader>
  );
}
