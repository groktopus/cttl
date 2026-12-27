# First-release popup design

Status: proposal for review by Magnus Hedemark. The product direction comes from the owner discussion about a simple, lovable, complete first release. The interaction details below are design proposals. Chrome behavior and usability still need verification.

The proposed follow-up adds one pre-recording mode control while retaining the single start/stop/download flow. See [ADR 011](../adr/011-select-tab-recording-mode-and-portable-download.md).

A person attending a call or webinar can start recording from Chrome, tell at a glance that recording is active, and leave with a usable copy of the meeting. They can come back later to find, download or delete a saved recording. The full flow works locally without an account. Remote services require an explicit opt-in. Transcription belongs with Zglo or another consumer.

## What opens from the toolbar

**Current tab** is the starting view. Show the tab title and **Start recording**. When capture begins, the toolbar icon changes shape or gains a badge, with a tooltip that says recording is active. The popup shows the recording tab, elapsed time, what audio is included, and **Stop recording**. Closing the popup or switching tabs leaves capture running on the original tab. Reopening the popup shows that tab and its Stop control, even when another tab is selected. One active recording at a time is proposed for the first release.

**Recordings** opens the local library in the same popup. Show newest first, with title, date and duration. If there is no usable meeting title, use the tab title or a dated recording label. Every saved item has **Download** and **Delete**. A title search is proposed so people can find an older recording without scanning the whole list. The empty view says **No recordings yet** and offers a route back to the current tab.

## Start, stop and download

1. Select **Start recording** for the current tab. Show **Starting…** while Chrome authorizes and starts capture. Change the toolbar indicator to recording only once capture is active. On denial or failure, show what happened and how to retry when retry is possible.
2. An unfamiliar tab uses the same start flow. Google Meet is the proposed first adapter and can add captions when that category is enabled and available. Show **Tab audio only** when applicable and make the absence of direct microphone input explicit. If captions stop coming through, audio continues and the recording records the gap. A path that includes microphone input requires evidence of the actual selected meeting input and effective mute before encoding.
3. Select **Stop recording**. Show **Saving…** while the remaining audio is committed and the session is finalized. When ready, show **Download meeting** and add the session to Recordings. The proposed download is one ZIP with a playable audio file and a machine-readable YAML sidecar. The sidecar carries timing and known gaps, plus any captured and enabled context as source observations. The audio can be opened on its own after unpacking.
4. Give feedback when the download starts. If preparation fails or Chrome reports cancellation or failure, leave the saved recording available to try again. Downloading leaves the source recording in the library until the user deletes it.

## When something goes wrong

- **Chrome or the tab closes.** On return, offer any playable audio recovered through the last commit in Recordings and mark it **Interrupted**. Include the known gap or end reason in the sidecar. If there is no playable audio, say so and leave the Download action unavailable.
- **Storage runs out or a write fails.** Surface the failure when CTTL can no longer save. Stop capture if durable recording cannot continue, and offer any playable portion already saved. Show a direct route to Recordings to free space.
- **The user deletes a recording.** Show the title and date in the confirmation. Explain that it permanently removes CTTL's local copy and already downloaded copies remain on disk. Cancel returns to the same item. Remove the row after deletion succeeds. On failure, keep the row and offer a retry.

## Review in Chrome

Use synthetic meetings and recordings. Verify starting and stopping from the toolbar, switching tabs, closing and reopening the popup, and hearing the captured tab while recording. Run the same flow on an unfamiliar tab and on Google Meet with captions enabled, including a caption interruption. Take Chrome offline and confirm someone can still download and open a saved bundle. Force an interruption and confirm the recovered audio plays and the sidecar identifies incomplete coverage. Exercise a full journal, failed download, and both canceling and confirming deletion. Verify that keyboard users can reach each control, focus returns to a useful place after closing a confirmation, and long titles or zoomed text leave status and actions readable. The recording indicator must be distinguishable without color or motion.

For review, the proposed choices are one active recording at a time, a ZIP with YAML, and title search. Storage limits and retention still need a maintainer decision before release. After review, record the accepted flow and settle the download and storage decisions in the applicable architecture and ADRs before implementation.

See the [architecture](../architecture/arc42.md), [capture contract](../architecture/capture-contract.md), [integration boundary](../architecture/integration-boundary.md) and [validation plan](../architecture/validation.md).
