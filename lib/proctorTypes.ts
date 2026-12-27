// Kinds of suspicious events the proctoring records. Shared by browser and server.
export const PROCTOR_TYPES: Record<string, string> = {
  tab_hidden: "Left the test tab",
  window_blur: "Clicked outside the test window",
  screen_share_stopped: "Stopped screen sharing",
  camera_stopped: "Camera switched off",
  microphone_stopped: "Microphone switched off",
  copy_attempt: "Copy / paste attempt",
  page_reloaded: "Reloaded the test page",
  multiple_displays: "Multiple displays connected",
  fullscreen_exit: "Left full screen",
};
