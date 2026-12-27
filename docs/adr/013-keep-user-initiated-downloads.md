# 013. Keep user-initiated downloads

Status: accepted. Decision evidence comes from Magnus Hedemark's direction to keep Download. Supersedes [ADR 012](012-save-recordings-to-a-local-folder.md).

Keep **Download meeting** in the popup and **Download** in Recordings. CTTL keeps the recording in the local journal and prepares the ZIP when requested. Chrome manages the download destination. The existing MP3 or MP4 and YAML package contract remains in effect. The automatic save, folder picker, default Documents folder and native helper described in ADR 012 are retired. No application change is needed.
