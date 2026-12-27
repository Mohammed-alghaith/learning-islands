# The games' voice

The voice is [SILMA TTS v1](https://github.com/SILMA-AI/silma-tts) by SILMA AI (code MIT, model Apache 2.0), with the reference voice SILMA allows for public use. `silma/` holds the four source files we need from it, plus `rotary.py`, written here to avoid extra packages.

It runs through `speak.sh`, which shuts it in with macOS's sandbox (`box.sb`): no internet, no keychain, no other folders, no other programs. `voice.lock` pins every package by hash.

To record new lines after changing the games' text:

    node make-audio.js jobs && ./voice/speak.sh out/jobs.json && node make-audio.js && node check.js
