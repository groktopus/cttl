// This script runs only in the isolated world of the selected Meet tab after consent.
(() => {
  const world = globalThis as typeof globalThis & { cttlCaptionsInstalled?: boolean };
  if (world.cttlCaptionsInstalled) return;
  world.cttlCaptionsInstalled = true;
  let sessionId: string | undefined;
  let timer: number | undefined;
  let running = false;
  let coverage = "";
  let known = new WeakMap<Element, { id: string; text: string; speaker: string }>();

  function stop(): void {
    clearInterval(timer);
    sessionId = undefined;
    coverage = "";
    known = new WeakMap();
  }

  async function sample(): Promise<void> {
    const id = sessionId;
    if (!id || running) return;
    running = true;
    try {
      const lease = await chrome.runtime.sendMessage({ target: "worker", kind: "captionLease", sessionId: id });
      if (sessionId !== id) return;
      if (!lease?.ok || !lease.value) { stop(); return; }
      const region = document.querySelector('[role="region"][aria-label="Captions"], [aria-live][aria-label="Captions"]');
      const events: Record<string, string>[] = [];
      const nextCoverage = region ? "observed" : coverage === "observed" || coverage === "unavailable" ? "unavailable" : "waiting";
      if (nextCoverage !== coverage) events.push({ kind: "coverage", coverage: nextCoverage });
      if (region) {
        // Meet markup varies. Only recognized text nodes inside an identified caption region are admitted.
        for (const row of Array.from(region.querySelectorAll(".nMcdL")).slice(-7)) {
          const text = row.querySelector(".ygicle")?.textContent?.trim().slice(0, 1000);
          const speaker = row.querySelector(".NWpY1d")?.textContent?.trim().slice(0, 120) ?? "";
          if (!text) continue;
          const previous = known.get(row);
          if (previous?.text === text && previous.speaker === speaker) continue;
          const observationId = previous && previous.speaker === speaker ? previous.id : crypto.randomUUID();
          known.set(row, { id: observationId, text, speaker });
          events.push({ kind: "caption", observationId, text, speaker });
        }
      }
      if (!events.length) return;
      const result = await chrome.runtime.sendMessage({ target: "worker", kind: "captions", sessionId: id, events });
      if (sessionId !== id) return;
      if (!result?.ok || !result.value) stop();
      else coverage = nextCoverage;
    } catch {
      if (sessionId === id) stop();
    } finally {
      running = false;
    }
  }

  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== chrome.runtime.id || sender.tab || sender.url !== chrome.runtime.getURL("worker.js")) return;
    if (message?.kind === "cttl-start-captions" && typeof message.sessionId === "string") {
      stop();
      sessionId = message.sessionId;
      timer = window.setInterval(() => { void sample(); }, 500);
      void sample();
      respond(true);
    } else if (message?.kind === "cttl-stop-captions") {
      stop();
      respond(true);
    }
  });
})();
