# 014. Remember recording preferences across sessions

Status: accepted for implementation after this architecture PR merges. Factory review traces the decision to Magnus Hedemark's request to keep preferences across sessions. This supersedes the fresh-session mode default in [ADR 011](011-select-tab-recording-mode-and-portable-download.md). Implementation evidence is pending.

The recording popup remembers the last selected recording mode and the separate Google Meet caption opt-in after closing the popup, finishing a recording or restarting Chrome. On first use or when a saved value is invalid, use **Audio only** and leave captions unchecked. The popup shows the remembered choice and the existing video capture notice before Start. Starting a recording remains an explicit toolbar action and locks the mode and caption choice for the session. The caption preference remains visible and editable on eligible Meet tabs and does not enable structured caption collection elsewhere.

Store the two preferences in `chrome.storage.local` for the current Chrome profile. Keep the preference store separate from the recording journal. A failed preference read falls back to the safe defaults. A failed write leaves the current popup selection usable and reports that Chrome could not remember it. The storage and lifecycle contract is local to the extension. [Chrome extension storage](https://developer.chrome.com/docs/extensions/reference/api/storage#storage_areas)

Verify initial defaults, changes in both directions, popup close and reopen, repeat recording, a same-profile Chrome restart and caption scoping on an unfamiliar tab. Existing session rows and exports retain their recorded mode and coverage.
