"use client";
// Browser-side proctoring helpers.
// The camera/microphone stream and the screen-share stream are kept in this
// module (not in React state) so they survive client-side navigation from the
// "start" page to the test page. A full page reload loses them, and the test
// page then asks for the permissions again.

type Streams = { camera: MediaStream | null; screen: MediaStream | null };
const streams: Streams = { camera: null, screen: null };

const live = (t: MediaStreamTrack | undefined) => Boolean(t && t.readyState === "live");

export const proctor = {
  /** Can this browser do camera + screen sharing at all? (Phones cannot share the screen.) */
  supported(): boolean {
    return typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia) && Boolean(navigator.mediaDevices?.getDisplayMedia);
  },
  cameraOn: () => live(streams.camera?.getVideoTracks()[0]),
  micOn: () => live(streams.camera?.getAudioTracks()[0]),
  screenOn: () => live(streams.screen?.getVideoTracks()[0]),
  allOn(): boolean {
    return proctor.cameraOn() && proctor.micOn() && proctor.screenOn();
  },
  cameraStream: () => streams.camera,
  screenStream: () => streams.screen,

  /** Ask for camera and microphone together. Throws if the student refuses. */
  async requestCamera(): Promise<void> {
    streams.camera?.getTracks().forEach((t) => t.stop());
    streams.camera = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
      audio: true,
    });
  },

  /** Ask for screen sharing. The whole screen must be shared, not one tab or window. */
  async requestScreen(): Promise<void> {
    streams.screen?.getTracks().forEach((t) => t.stop());
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: "monitor" } as any, audio: false });
    const surface = stream.getVideoTracks()[0]?.getSettings().displaySurface;
    if (surface && surface !== "monitor") {
      stream.getTracks().forEach((t) => t.stop());
      throw new Error("Please share your entire screen, not a single window or tab.");
    }
    streams.screen = stream;
  },

  /** Switch everything off (after submitting). */
  stopAll(): void {
    streams.camera?.getTracks().forEach((t) => t.stop());
    streams.screen?.getTracks().forEach((t) => t.stop());
    streams.camera = null;
    streams.screen = null;
  },

  /** Small JPEG of the current webcam picture, as evidence for a flag. */
  snapshot(video: HTMLVideoElement | null): string | null {
    if (!video || !proctor.cameraOn() || video.videoWidth === 0) return null;
    const canvas = document.createElement("canvas");
    canvas.width = 240;
    canvas.height = Math.round((240 * video.videoHeight) / video.videoWidth);
    canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.55);
  },
};
