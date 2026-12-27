# 012. Save recordings to a local folder automatically

Status: accepted for implementation after this architecture PR merges. Factory review traces the scope to Magnus Hedemark’s request for automatic saves, a persistent folder chooser, and a lowercase `cttl` directory under Documents by default. Implementation evidence is pending. This extends the handoff in [ADR 011](011-select-tab-recording-mode-and-portable-download.md).

## Behavior

Replace Download in the popup with **Save location** and a folder chooser. If the user has never chosen a folder, the first save creates `cttl` in the current user's Documents directory. A chosen folder applies to subsequent saves. Canceling leaves the destination unchanged. On stop or recovery, write the current portable ZIP and report **Saved** only after the file is committed. A failed save remains recoverable in Recordings and can be retried after the user fixes the destination. Existing recordings remain in the library and can be saved individually without rewriting older exports or bulk-writing them on upgrade. Deleting a library entry leaves any filesystem copy in place.

## Boundary

Chrome's Downloads API accepts destinations relative to Chrome’s download directory. To use Documents or a persistent arbitrary directory, ship a per-user, on-demand Chrome native messaging helper for desktop Chrome on macOS first. This helper runs under the user's OS identity and is installed locally and allowlisted to the extension ID. Use the OS folder picker and Documents resolver. The helper owns the destination setting. Extension messages may ask for the chooser or supply archive bytes and a recording identifier. They cannot provide a write path, execute a command, or delete an export. The extension and helper stay offline. Existing recording and evidence permissions are unchanged. [Chrome Downloads API](https://developer.chrome.com/docs/extensions/reference/api/downloads#type-DownloadOptions) · [Chrome native messaging](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging)

## Durability and qualification

Persist the pending save in the local journal. Stream bounded, acknowledged messages from the offscreen packaging runtime to the helper. Pin the destination for that write. Stage a temporary file in the target folder, validate transfer length, then commit it atomically without overwriting a previous file. Keep the committed journal until the user deletes it. Recover pending work after Chrome restarts. A missing helper, unavailable directory or full disk must never silently redirect a save to another location.

Qualify the helper in an isolated macOS environment and test default folder creation, folder persistence and cancel, missing or unavailable destinations, repeated saves, interrupted writes, and offline operation. Verify both previously defined ZIP formats and recovered recordings through the new path. Record exact tested environments. The first implementation adds no Windows or Linux host installer.
