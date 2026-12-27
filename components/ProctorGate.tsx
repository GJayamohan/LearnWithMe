"use client";
// The permission screen shown before (and, after a reload, during) a proctored
// test. The student must allow camera, microphone and whole-screen sharing.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { proctor } from "./proctor";
import { Button, Card, ErrorBox, Notice } from "./ui";

function Row({ ok, title, text }: { ok: boolean; title: string; text: string }) {
  return (
    <li className="flex items-start gap-3 py-3">
      <span className={"mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full " + (ok ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-400")}>
        {ok ? (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
        ) : (
          <span className="h-2 w-2 rounded-full bg-current" />
        )}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-slate-900">{title} <span className={ok ? "text-emerald-700" : "text-slate-500"}>· {ok ? "allowed" : "not allowed yet"}</span></span>
        <span className="block text-xs text-slate-500">{text}</span>
      </span>
    </li>
  );
}

export default function ProctorGate({
  onReady,
  readyLabel,
  busy,
  children,
}: {
  onReady: () => void;
  readyLabel: string;
  busy?: boolean;
  children?: ReactNode; // extra text above the checklist
}) {
  const [, refresh] = useState(0);
  const [error, setError] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const rerender = () => refresh((n) => n + 1);

  // show the camera preview once it is on
  useEffect(() => {
    if (videoRef.current && proctor.cameraOn()) videoRef.current.srcObject = proctor.cameraStream();
  });

  async function ask(what: "camera" | "screen") {
    setError("");
    try {
      if (what === "camera") await proctor.requestCamera();
      else await proctor.requestScreen();
    } catch (e) {
      const err = e as Error;
      setError(
        err.name === "NotAllowedError"
          ? what === "camera"
            ? "Camera and microphone were blocked. Click the camera icon in the address bar, allow both, and try again."
            : "Screen sharing was cancelled. Click the button again and choose your entire screen."
          : err.name === "NotFoundError"
            ? "No camera or microphone was found on this device."
            : err.message || "Could not get permission.",
      );
    }
    rerender();
  }

  if (!proctor.supported()) {
    return (
      <Card className="p-6">
        <h2 className="text-base font-semibold text-slate-900">This assessment is proctored</h2>
        <p className="mt-2 text-sm text-slate-600">
          It needs a camera, a microphone and screen sharing. This browser cannot share its screen (phones and tablets usually cannot).
          Please open the assessment on a laptop or desktop in Chrome, Edge or Firefox.
        </p>
      </Card>
    );
  }

  const cam = proctor.cameraOn();
  const mic = proctor.micOn();
  const screen = proctor.screenOn();

  return (
    <Card className="overflow-hidden">
      <div className="bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-4 text-white">
        <h2 className="text-base font-semibold">Proctoring check</h2>
        <p className="text-sm text-indigo-100">Allow all three before the test can be shown.</p>
      </div>
      <div className="grid gap-5 p-5 md:grid-cols-[1fr_220px]">
        <div>
          {children}
          <ul className="divide-y divide-slate-100">
            <Row ok={cam} title="Camera" text="Your webcam stays on during the test." />
            <Row ok={mic} title="Microphone" text="Your microphone stays on during the test." />
            <Row ok={screen} title="Screen sharing" text="Share your entire screen, not one window or tab." />
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant={cam && mic ? "secondary" : "primary"} onClick={() => ask("camera")}>{cam && mic ? "Camera and microphone on" : "Allow camera and microphone"}</Button>
            <Button variant={screen ? "secondary" : "primary"} onClick={() => ask("screen")}>{screen ? "Screen shared" : "Share entire screen"}</Button>
          </div>
          <div className="mt-3"><ErrorBox message={error} /></div>
        </div>
        <div>
          <div className="aspect-[4/3] overflow-hidden rounded-xl bg-slate-900">
            {cam ? (
              <video ref={videoRef} autoPlay muted playsInline className="h-full w-full -scale-x-100 object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center px-3 text-center text-xs text-slate-400">Camera preview appears here</div>
            )}
          </div>
          <p className="mt-2 text-xs text-slate-500">Make sure your face is clearly visible.</p>
        </div>
      </div>
      <div className="border-t border-slate-100 bg-slate-50 px-5 py-4">
        <Notice color="amber">
          During the test these actions are recorded and shown to your instructor and the admin: leaving the tab or window, stopping the
          camera, microphone or screen share, copying or pasting, and reloading the page. A webcam picture is saved with each flag.
        </Notice>
        <div className="mt-3 flex justify-end">
          <Button disabled={!(cam && mic && screen) || busy} onClick={onReady}>{busy ? "Please wait..." : readyLabel}</Button>
        </div>
      </div>
    </Card>
  );
}
