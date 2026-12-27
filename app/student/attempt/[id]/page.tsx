"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
// The test screen.
// - The deadline comes from the server (fixed when the attempt started), so a
//   page refresh reloads the same deadline and the countdown simply continues.
// - Every answer is saved to the server as soon as it is picked.
// - When the countdown reaches zero the attempt is submitted automatically.
// - Proctored tests: camera, microphone and screen share must be on. Leaving
//   the tab, stopping a stream, copying or reloading is reported to the server
//   (POST .../proctor) and shown to the instructor and admin.
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import ProctorGate from "@/components/ProctorGate";
import { proctor } from "@/components/proctor";
import { api, Button, Card, ErrorBox, Modal, Notice, Spinner } from "@/components/ui";

function formatTime(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export default function AttemptPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [answers, setAnswers] = useState<Record<number, number | null>>({});
  const [remaining, setRemaining] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(0); // number of answer saves in flight
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submitted = useRef(false); // guards against double submit in this tab
  const deadline = useRef(0); // deadline expressed in THIS browser's clock

  // ---- proctoring state ----
  const [streamsOn, setStreamsOn] = useState(false); // camera + mic + screen all live
  const [flags, setFlags] = useState(0);
  const [warning, setWarning] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastSent = useRef<Record<string, number>>({});
  const hiddenAt = useRef(0);

  useEffect(() => {
    api(`/api/student/attempts/${id}`)
      .then((d) => {
        if (d.status === "submitted") {
          proctor.stopAll();
          router.replace(`/student/results/${id}`);
          return;
        }
        // correct for a wrong local clock: use the server's "now" as reference
        const offset = new Date(d.serverNow).getTime() - Date.now();
        deadline.current = new Date(d.deadlineAt).getTime() - offset;
        setData(d);
        setAnswers(d.answers);
        setRemaining(deadline.current - Date.now());
        setStreamsOn(proctor.allOn());
      })
      .catch((e) => setError(e.message));
  }, [id, router]);

  /** Report one suspicious event. The same type is sent at most once every 4 seconds. */
  const flag = useCallback(
    (type: string, detail: string, message: string) => {
      if (submitted.current) return;
      const now = Date.now();
      if (now - (lastSent.current[type] ?? 0) < 4000) return;
      lastSent.current[type] = now;
      setWarning(message);
      api(`/api/student/attempts/${id}/proctor`, { json: { type, detail, snapshot: proctor.snapshot(videoRef.current) } })
        .then((r) => setFlags(r.flags))
        .catch(() => {});
    },
    [id],
  );

  const submit = useCallback(async () => {
    if (submitted.current) return;
    submitted.current = true;
    setSubmitting(true);
    try {
      await api(`/api/student/attempts/${id}/submit`, { method: "POST" });
    } catch {
      // 409 = already submitted (for example from another tab): show the result anyway
    }
    proctor.stopAll(); // camera, microphone and screen share off
    router.replace(`/student/results/${id}`);
  }, [id, router]);

  // countdown
  useEffect(() => {
    if (!data) return;
    const t = setInterval(() => {
      const left = deadline.current - Date.now();
      setRemaining(left);
      if (left <= 0) {
        clearInterval(t);
        submit(); // time is up
      }
    }, 500);
    return () => clearInterval(t);
  }, [data, submit]);

  const proctored = Boolean(data?.proctored);
  const watching = proctored && streamsOn;

  // show my own camera in the small preview (also the source of snapshots)
  useEffect(() => {
    if (watching && videoRef.current) videoRef.current.srcObject = proctor.cameraStream();
  }, [watching]);

  // ---- cheating detection (only while the test is visible and streams are on) ----
  useEffect(() => {
    if (!watching) return;

    // 1. a stream was stopped -> flag it and hide the questions until it is back
    const lost = (type: string, detail: string) => () => {
      flag(type, detail, `${detail}. This has been recorded. Allow it again to continue.`);
      setStreamsOn(false);
    };
    const cam = proctor.cameraStream();
    const scr = proctor.screenStream();
    const onCam = lost("camera_stopped", "The camera was switched off during the test");
    const onMic = lost("microphone_stopped", "The microphone was switched off during the test");
    const onScreen = lost("screen_share_stopped", "Screen sharing was stopped during the test");
    cam?.getVideoTracks()[0]?.addEventListener("ended", onCam);
    cam?.getAudioTracks()[0]?.addEventListener("ended", onMic);
    scr?.getVideoTracks()[0]?.addEventListener("ended", onScreen);

    // 2. leaving the tab (other tab, minimised) and coming back
    const onVisibility = () => {
      if (document.hidden) {
        hiddenAt.current = Date.now();
      } else if (hiddenAt.current) {
        const seconds = Math.max(1, Math.round((Date.now() - hiddenAt.current) / 1000));
        hiddenAt.current = 0;
        flag("tab_hidden", `Left the test tab for ${seconds} seconds`, "You left the test tab. This has been recorded and your instructor can see it.");
      }
    };
    // 3. clicking into another window while the tab stays visible
    const onBlur = () => {
      setTimeout(() => {
        if (!document.hidden && !document.hasFocus()) {
          flag("window_blur", "Clicked outside the test window", "You clicked outside the test window. This has been recorded.");
        }
      }, 400);
    };
    // 4. copy, cut, paste and right-click are blocked and recorded
    const onClipboard = (e: Event) => {
      e.preventDefault();
      flag("copy_attempt", `Tried to ${e.type === "contextmenu" ? "open the right-click menu" : e.type + " text"} in the test`, "Copying and pasting are not allowed in this test. This has been recorded.");
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    for (const ev of ["copy", "cut", "paste", "contextmenu"]) document.addEventListener(ev, onClipboard);

    // 5. a second monitor
    if ((window.screen as any).isExtended) {
      flag("multiple_displays", "More than one display was connected", "A second display is connected. This has been recorded.");
    }

    return () => {
      cam?.getVideoTracks()[0]?.removeEventListener("ended", onCam);
      cam?.getAudioTracks()[0]?.removeEventListener("ended", onMic);
      scr?.getVideoTracks()[0]?.removeEventListener("ended", onScreen);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      for (const ev of ["copy", "cut", "paste", "contextmenu"]) document.removeEventListener(ev, onClipboard);
    };
  }, [watching, flag]);

  async function choose(questionId: number, index: number) {
    if (submitted.current) return;
    setAnswers((a) => ({ ...a, [questionId]: index }));
    setSaving((n) => n + 1);
    setError("");
    try {
      await api(`/api/student/attempts/${id}/answer`, { method: "PUT", json: { questionId, selectedIndex: index } });
    } catch (e) {
      setError((e as Error).message);
    }
    setSaving((n) => n - 1);
  }

  if (error && !data) return <ErrorBox message={error} />;
  if (!data || remaining === null) return <Spinner label="Loading your assessment..." />;

  const answered = data.questions.filter((q: any) => answers[q.id] !== undefined && answers[q.id] !== null).length;
  const low = remaining < 60_000;

  const timer = (
    <div className={"rounded-lg px-3 py-1.5 text-center " + (low ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-900")} role="timer" aria-live="off">
      <p className="text-[10px] font-medium uppercase tracking-wide opacity-70">Time left</p>
      <p className="font-mono text-lg font-semibold tabular-nums leading-none">{formatTime(remaining)}</p>
    </div>
  );

  // Proctored but the streams are not on (page was reloaded, or one was stopped):
  // the questions stay hidden until the permissions are given again.
  if (proctored && !streamsOn) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">{data.title}</h1>
            <p className="text-sm text-slate-500">The timer is still running. Allow the permissions to continue.</p>
          </div>
          {timer}
        </div>
        {warning && <Notice color="amber">{warning}</Notice>}
        <ProctorGate
          readyLabel="Continue the test"
          onReady={() => {
            // arriving here without live streams means the page was reloaded or reopened
            if (!lastSent.current.camera_stopped && !lastSent.current.microphone_stopped && !lastSent.current.screen_share_stopped) {
              api(`/api/student/attempts/${id}/proctor`, { json: { type: "page_reloaded", detail: "Reloaded or reopened the test page" } })
                .then((r) => setFlags(r.flags))
                .catch(() => {});
            }
            setWarning("");
            setStreamsOn(true);
          }}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl select-none">
      {/* sticky bar with the timer */}
      <div className="sticky top-[56px] z-10 -mx-4 mb-4 border-b border-slate-200 bg-white/95 px-4 py-3 shadow-sm backdrop-blur sm:mx-0 sm:rounded-2xl sm:border lg:top-[72px]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold text-slate-900">{data.title}</h1>
            <p className="text-xs text-slate-500">{data.courseCode} · {answered} of {data.questions.length} answered · {saving > 0 ? "Saving..." : "All answers saved"}</p>
          </div>
          <div className="flex items-center gap-3">
            {proctored && (
              <span className={"hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium sm:flex " + (flags ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700")}>
                <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                Proctoring on{flags > 0 && ` · ${flags} flag${flags > 1 ? "s" : ""}`}
              </span>
            )}
            {timer}
            <Button onClick={() => setConfirming(true)} disabled={submitting}>Submit</Button>
          </div>
        </div>
      </div>

      {warning && (
        <div className="mb-3 flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          <span>{warning}</span>
          <button onClick={() => setWarning("")} className="shrink-0 font-medium underline">Dismiss</button>
        </div>
      )}
      <ErrorBox message={error} />

      <ol className="mt-3 space-y-4">
        {data.questions.map((q: any, i: number) => (
          <li key={q.id}>
            <Card className="p-4 sm:p-5">
              <p className="text-xs text-slate-500">Question {i + 1} of {data.questions.length} · {q.topic}</p>
              <p className="mt-1 text-sm font-medium text-slate-900">{q.text}</p>
              <div className="mt-3 space-y-2">
                {q.options.map((o: string, j: number) => {
                  const picked = answers[q.id] === j;
                  return (
                    <label
                      key={j}
                      className={
                        "flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 text-sm " +
                        (picked ? "border-indigo-500 bg-indigo-50 text-indigo-900" : "border-slate-200 text-slate-700 hover:bg-slate-50")
                      }
                    >
                      <input type="radio" name={`q${q.id}`} className="mt-0.5 h-4 w-4 accent-indigo-600" checked={picked} onChange={() => choose(q.id, j)} />
                      <span className="min-w-0 break-words"><span className="font-semibold">{"ABCD"[j]}.</span> {o}</span>
                    </label>
                  );
                })}
              </div>
            </Card>
          </li>
        ))}
      </ol>

      <div className="mt-5 flex justify-end">
        <Button onClick={() => setConfirming(true)} disabled={submitting}>Submit assessment</Button>
      </div>

      {/* my own camera, so the student knows it is on */}
      {proctored && (
        <div className="fixed bottom-4 left-4 z-30 w-32 overflow-hidden rounded-xl border-2 border-white bg-slate-900 shadow-lg lg:left-[17rem]">
          <video ref={videoRef} autoPlay muted playsInline className="aspect-[4/3] w-full -scale-x-100 object-cover" />
          <p className="flex items-center gap-1.5 bg-slate-900 px-2 py-1 text-[10px] font-medium text-white">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" /> Camera, mic, screen on
          </p>
        </div>
      )}

      {confirming && (
        <Modal title="Submit assessment?" onClose={() => setConfirming(false)}>
          <p className="text-sm text-slate-700">
            You have answered {answered} of {data.questions.length} questions.
            {answered < data.questions.length && " Unanswered questions will be marked wrong."} You cannot change your answers after submitting.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirming(false)}>Keep working</Button>
            <Button onClick={submit} disabled={submitting || saving > 0}>{submitting ? "Submitting..." : "Submit now"}</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
