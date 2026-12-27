import { isMeet, MAX_BYTES, MAX_VIDEO_BYTES, type CaptureStatus, type RecordingMode, type Session } from "./model.js";

function element<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

const statusLine = element("status");
const record = element<HTMLButtonElement>("record");
const feedback = element("feedback");
const search = element<HTMLInputElement>("search");
const confirm = element<HTMLDialogElement>("confirm");
const captions = element<HTMLInputElement>("captions");
const modeField = element<HTMLFieldSetElement>("mode");
const audioMode = element<HTMLInputElement>("audioMode");
const videoMode = element<HTMLInputElement>("videoMode");
const recent = element("recent");
const items = element("items");
let view = "current";
let tab: chrome.tabs.Tab | undefined;
let state: CaptureStatus & { recordings: Session[] } = { phase: "idle", session: null, recordings: [] };
let initialized = false;
let ready = false;
let busy = false;
let refreshInFlight = false;
let lastList = "";
let targetToDelete: Session | undefined;
let offeredRecording: string | undefined;
let requestingStop = false;

async function request<T>(kind: string, values: Record<string, unknown> = {}): Promise<T> {
  const response = await chrome.runtime.sendMessage({ ...values, target: "worker", kind });
  if (!response?.ok) throw new Error(response?.error ?? "CTTL is unavailable. Reopen the popup and try again.");
  return response.value as T;
}

function announce(text: string): void {
  feedback.textContent = text;
  feedback.hidden = !text;
}

function selectedMode(): RecordingMode {
  return videoMode.checked ? "video" : "audio";
}

function remember(preferences: { recordingMode?: RecordingMode; meetCaptions?: boolean }): void {
  void chrome.storage.local.set(preferences).catch(() => {
    announce("Chrome couldn’t remember this recording choice.");
  });
}

function duration(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  const rest = String(seconds % 60).padStart(2, "0");
  return minutes < 60 ? `${minutes}:${rest}` : `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}:${rest}`;
}

function render(): void {
  const { session, phase, recordings } = state;
  const isRecording = phase === "recording";
  const changing = phase === "starting" || phase === "saving";
  const displayPhase = busy && requestingStop && phase !== "idle" ? "saving" : phase;
  element("tabTitle").textContent = session?.title ?? tab?.title ?? "Current tab";
  const statusText = !ready ? "Loading recording status…"
    : displayPhase === "saving" ? "Saving recording…"
    : phase === "starting" ? "Starting recording…"
    : isRecording && session ? `Recording · ${duration(Date.now() - session.startedAt)}`
    : "Ready to record";
  if (statusLine.textContent !== statusText) {
    statusLine.setAttribute("aria-live", isRecording ? "off" : "polite");
    statusLine.textContent = statusText;
  }
  statusLine.dataset.recording = String(isRecording);
  statusLine.dataset.quiet = String(ready && phase === "idle");
  const video = session ? session.mode === "video" : videoMode.checked;
  element("audioDetail").textContent = video
    ? isRecording ? "Tab audio + video · No microphone input" : "Includes visible tab content, such as chat. No microphone input."
    : "Tab audio only · No microphone input";
  modeField.disabled = !ready || busy || phase !== "idle";
  captions.disabled = modeField.disabled;
  element("captionsOption").hidden = !ready || phase !== "idle" || !isMeet(tab?.url);
  const captionStatus = element("captionStatus");
  captionStatus.hidden = !session || session.captions === "disabled";
  captionStatus.textContent = session?.captions === "observed" ? "Meet captions detected"
    : session?.captions === "unavailable" ? "Meet captions unavailable"
    : "Waiting for Meet captions";
  record.textContent = displayPhase === "saving" ? "Saving…" : phase === "starting" ? "Starting…" : isRecording ? "Stop recording" : "Start recording";
  record.disabled = !ready || busy || changing || (!isRecording && typeof tab?.id !== "number");

  const latest = recordings.find((row) => row.id === offeredRecording);
  recent.hidden = !latest || phase !== "idle";
  modeField.hidden = !ready || phase !== "idle" || !recent.hidden;
  record.classList.toggle("primary", recent.hidden);
  record.classList.toggle("secondary-action", !recent.hidden);
  if (!recent.hidden) {
    record.textContent = "Record another";
    element("tabTitle").hidden = true;
    element("audioDetail").hidden = true;
    element("captionsOption").hidden = true;
  } else {
    element("tabTitle").hidden = false;
    element("audioDetail").hidden = false;
  }
  if (latest) {
    element("recentTitle").textContent = latest.state === "interrupted"
      ? `${latest.title} · Interrupted` : `${latest.title} · Saved`;
    const download = element<HTMLButtonElement>("recentDownload");
    download.disabled = !latest.chunks || busy;
    download.onclick = () => { void run(() => downloadMeeting(latest)); };
  }
  if (view === "library") renderLibrary();
}

function renderLibrary(): void {
  const query = search.value.trim().toLocaleLowerCase();
  const recordings = state.recordings;
  const stored = state.session ? [...recordings, state.session] : recordings;
  const videoBytes = stored.filter((row) => row.mode === "video").reduce((total, row) => total + row.bytes, 0);
  const audioBytes = stored.filter((row) => row.mode !== "video").reduce((total, row) => total + row.bytes, 0);
  const mib = (bytes: number) => (bytes / 1024 / 1024).toFixed(1);
  element("storage").textContent = videoBytes
    ? `Audio ${mib(audioBytes)} / ${mib(MAX_BYTES)} MiB · Video ${mib(videoBytes)} / ${mib(MAX_VIDEO_BYTES)} MiB`
    : `${mib(audioBytes)} MiB of ${mib(MAX_BYTES)} MiB used for audio`;
  const matches = recordings.filter((row) => row.title.toLocaleLowerCase().includes(query));
  const empty = element("empty");
  empty.hidden = !!matches.length;
  empty.textContent = recordings.length ? "No matching recordings." : "No recordings yet.";
  const key = JSON.stringify([busy, ...matches]);
  if (key === lastList) return;
  lastList = key;
  items.replaceChildren();
  for (const row of matches) {
    const item = document.createElement("li");
    const title = document.createElement("strong");
    title.textContent = row.title;
    const details = document.createElement("p");
    details.className = "secondary";
    const day = new Date(row.startedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
    details.textContent = `${day} · ${duration(row.mediaEndMs)}${row.mode === "video" ? " · Video" : ""}${row.state === "interrupted" ? " · Interrupted" : ""}`;
    const actions = document.createElement("div");
    actions.className = "actions";
    const download = document.createElement("button");
    download.dataset.session = row.id;
    download.dataset.action = "download";
    download.textContent = "Download";
    download.setAttribute("aria-label", `Download ${row.title}`);
    download.disabled = !row.chunks || busy;
    download.onclick = () => { void run(() => downloadMeeting(row), [row.id, "download"]); };
    const remove = document.createElement("button");
    remove.dataset.session = row.id;
    remove.dataset.action = "delete";
    remove.textContent = "Delete";
    remove.setAttribute("aria-label", `Delete ${row.title}`);
    remove.disabled = busy;
    remove.onclick = () => {
      targetToDelete = row;
      confirm.returnValue = "cancel";
      element("confirmText").textContent = `Remove “${row.title}” from ${day} from this Chrome profile?`;
      confirm.showModal();
    };
    actions.append(download, remove);
    item.append(title, details, actions);
    if (row.reason) {
      const reason = document.createElement("p");
      reason.className = "secondary";
      reason.textContent = row.reason;
      item.append(reason);
    }
    items.append(item);
  }
}

function setView(next: string): void {
  view = next;
  element("current").hidden = next !== "current";
  element("library").hidden = next !== "library";
  element("currentView").hidden = next === "current";
  element("libraryView").hidden = next === "library";
  (next === "current" ? element("libraryView") : element("currentView")).focus();
  render();
}

async function refresh(): Promise<void> {
  if (refreshInFlight) return;
  refreshInFlight = true;
  try {
    state = await request<typeof state>("state");
    ready = true;
    render();
  } finally {
    refreshInFlight = false;
  }
}

async function run(operation: () => Promise<void>, returnTo?: [string, string]): Promise<void> {
  if (busy) return;
  busy = true;
  announce("");
  render();
  try {
    await operation();
  } catch (error) {
    announce(error instanceof Error ? error.message : "CTTL could not complete that action.");
  } finally {
    busy = false;
    requestingStop = false;
    render();
    await refresh().catch((error: unknown) => { announce(String(error)); });
    if (returnTo) {
      const [id, action] = returnTo;
      const button = [...items.querySelectorAll("button")].find((candidate) =>
        candidate.dataset.session === id && candidate.dataset.action === action);
      (button ?? search).focus();
    }
  }
}

async function downloadMeeting(row: Session): Promise<void> {
  announce("Preparing meeting download…");
  await request("download", { id: row.id });
  announce("Download started. Check Chrome Downloads for the file.");
}

record.onclick = () => {
  if (!recent.hidden) {
    offeredRecording = undefined;
    render();
    record.focus();
    return;
  }
  const session = state.session;
  requestingStop = !!session;
  void run(async () => {
    if (session) {
      await request("stop");
      offeredRecording = session.id;
    } else {
      offeredRecording = undefined;
      state.phase = "starting";
      render();
      await request("start", { tabId: tab?.id, captions: isMeet(tab?.url) && captions.checked, mode: selectedMode() });
      offeredRecording = undefined;
    }
  });
};
confirm.addEventListener("close", () => {
  const row = targetToDelete;
  targetToDelete = undefined;
  if (confirm.returnValue !== "delete" || !row) return;
  void run(async () => {
    await request("delete", { id: row.id });
    announce("Recording deleted.");
  }, [row.id, "delete"]);
});
element("currentView").onclick = () => setView("current");
element("libraryView").onclick = () => setView("library");
search.oninput = () => renderLibrary();
modeField.onchange = () => {
  remember({ recordingMode: selectedMode() });
  render();
};
captions.onchange = () => remember({ meetCaptions: captions.checked });

const savedPreferences = chrome.storage.local.get(["recordingMode", "meetCaptions"]).catch(() => {
  announce("Chrome couldn’t load your recording choices. Using audio only with captions off.");
  return { recordingMode: "audio", meetCaptions: false };
});
void Promise.all([chrome.tabs.query({ active: true, currentWindow: true }), savedPreferences]).then(async ([[activeTab], saved]) => {
  tab = activeTab;
  videoMode.checked = saved.recordingMode === "video";
  audioMode.checked = !videoMode.checked;
  captions.checked = saved.meetCaptions === true;
  initialized = true;
  await refresh();
}).catch((error: unknown) => announce(String(error)));
window.setInterval(() => {
  if (initialized && !busy) void refresh().catch((error: unknown) => announce(String(error)));
}, 1_000);
