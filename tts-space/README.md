---
title: Urumuri Voice
emoji: 🔊
colorFrom: blue
colorTo: yellow
sdk: docker
app_port: 7860
pinned: false
license: cc-by-nc-4.0
---

# Urumuri Kinyarwanda voice

Reads Urumuri's Kinyarwanda replies aloud. Only the Urumuri server can use it: every request needs
the secret `VOICE_TOKEN` (set it under **Settings → Variables and secrets → New secret**).

- `POST /speak` with `{"text": "..."}` and `Authorization: Bearer <VOICE_TOKEN>` returns a WAV file.
- `GET /health` returns `{"ok": true}`.

Nothing is stored or logged. The voice is Meta's MMS-TTS Kinyarwanda model (`facebook/mms-tts-kin`),
licensed CC BY-NC 4.0: **non-commercial use only**.
