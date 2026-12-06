/**
 * MagTimer — Stackmat Competition Timer Decoder
 * ────────────────────────────────────────────────────────────────────────────
 * Decodes WCA Stackmat Gen 3/4/5 competition timer signals via Web Audio API.
 *
 * HOW IT WORKS
 *   The Stackmat timer outputs a 1200-baud inverted-UART serial signal through
 *   its 3.5 mm audio jack. Connect:
 *     Stackmat audio OUT  →  Computer mic/line-in
 *   The browser reads the microphone stream and decodes each 9-byte packet.
 *
 * PACKET FORMAT (9 bytes at 1200 baud ≈ 75 ms/packet)
 *   [STATUS][M][S1][S2][C1][C2][CS][CR][LF]
 *   • STATUS : state character (see STATUS_* constants below)
 *   • M      : minute digit (0–9)
 *   • S1,S2  : tens and units of seconds (00–59)
 *   • C1,C2  : tens and units of centiseconds (00–99)
 *   • CS     : checksum = 0x40 + (M+S1+S2+C1+C2) as digit values
 *   • CR,LF  : 0x0D, 0x0A
 *
 * STATUS CHARACTER VALUES
 *   'A' (0x41) — Both hands on pads (ready to start)
 *   'C' (0x43) — Running / counting up
 *   'I' (0x49) — Idle
 *   'L' (0x4C) — Left hand on pad only
 *   'R' (0x52) — Right hand on pad only
 *   'S' (0x53) — Stopped (final time frozen)
 *   ' ' (0x20) — Reset / idle (at 0:00.00)
 *
 * USAGE
 *   const sm = new StackmatDecoder();
 *   sm.onSignal = (connected) => { ... };
 *   sm.onStatus = (status, timeMs) => { ... };
 *   sm.onError  = (code) => { ... };  // 'mic_denied' | 'not_supported' | 'error'
 *   await sm.connect();   // asks browser for microphone
 *   sm.disconnect();
 *
 * @license MIT
 */
(function () {
    'use strict';

    // ─── Constants ─────────────────────────────────────────────────────────────
    const BAUD        = 1200;
    const THRESHOLD   = 0.025;  // audio threshold for digital level detection
    const DEAD_ZONE   = 0.010;  // hysteresis dead-zone (avoids flicker near zero)
    const MAX_BUF     = 30;     // max buffered bytes before reset (> 3 full packets)
    const SIG_ON_MS   = 100;    // ms of continuous signal before "connected" fires
    const SIG_OFF_MS  = 600;    // ms of silence before "disconnected" fires

    // Valid status bytes
    const VALID_STATUS = new Set([0x20, 0x41, 0x43, 0x49, 0x4C, 0x52, 0x53]);

    // ─── Decoder Class ──────────────────────────────────────────────────────────
    class StackmatDecoder {
        constructor() {
            // Web Audio
            this._ctx    = null;
            this._stream = null;
            this._source = null;
            this._proc   = null;
            this._active = false;

            // ── UART decode state ──
            this._spb      = 36.75;  // samples per bit (recalculated on connect)
            this._inByte   = false;  // currently receiving a byte?
            this._bitTimer = 0.0;    // countdown (float) to next bit sample
            this._dataBits = 0;      // data bits received so far (0–7)
            this._byteVal  = 0;      // accumulated byte value
            this._lastLvl  = 1;      // last stable digital level
            this._buf      = [];     // received byte buffer

            // ── Polarity auto-detection ──
            // Some cables invert the signal. Try both and use whichever parses.
            this._polarity  = 1;     // 1 = normal, -1 = inverted
            this._errStreak = 0;     // consecutive framing errors
            this._okStreak  = 0;     // consecutive good bytes

            // ── Signal presence detection ──
            this._sampleRate  = 44100;
            this._sigOnCount  = 0;   // samples above threshold
            this._sigOffCount = 0;   // samples below threshold
            this._hasSig      = false;

            // ── State deduplication ──
            this._lastStatus = -1;
            this._lastTime   = -1;

            // ── Public callbacks ──
            /** @type {((connected: boolean) => void)|null} */
            this.onSignal = null;
            /** @type {((status: number, timeMs: number) => void)|null} */
            this.onStatus = null;
            /** @type {((code: string) => void)|null} */
            this.onError  = null;
        }

        // ─── Public API ──────────────────────────────────────────────────────────

        /**
         * Request microphone access and start decoding.
         * Resolves when the audio stream is active.
         * Rejects if mic permission is denied.
         */
        async connect() {
            if (this._active) return;

            if (!navigator.mediaDevices?.getUserMedia) {
                if (this.onError) this.onError('not_supported');
                throw new Error('getUserMedia not supported');
            }

            let stream;
            try {
                stream = await navigator.mediaDevices.getUserMedia({
                    audio: {
                        echoCancellation: false,
                        noiseSuppression: false,
                        autoGainControl:  false,
                        channelCount:     1,
                    }
                });
            } catch (e) {
                if (this.onError) this.onError('mic_denied');
                throw e;
            }

            this._stream     = stream;
            this._ctx        = new (window.AudioContext || window.webkitAudioContext)();
            this._sampleRate = this._ctx.sampleRate;
            this._spb        = this._sampleRate / BAUD;
            this._source     = this._ctx.createMediaStreamSource(stream);

            // ScriptProcessorNode: deprecated but widely supported without worker setup.
            // AudioWorklet would be ideal, but requires serving over HTTPS with correct
            // MIME type for the worklet script — too fragile for a static site.
            this._proc = this._ctx.createScriptProcessor(2048, 1, 1);
            this._proc.onaudioprocess = ev => this._onAudio(ev.inputBuffer.getChannelData(0));
            this._source.connect(this._proc);
            // Connect to destination (required in some browsers for processing to run)
            this._proc.connect(this._ctx.destination);

            // Reset decode state
            this._inByte    = false;
            this._lastLvl   = 1;
            this._polarity  = 1;
            this._errStreak = 0;
            this._okStreak  = 0;
            this._buf       = [];
            this._hasSig    = false;
            this._sigOnCount  = 0;
            this._sigOffCount = 0;
            this._lastStatus  = -1;
            this._lastTime    = -1;

            this._active = true;
        }

        /** Stop decoding and release the microphone. */
        disconnect() {
            if (!this._active) return;
            try { this._proc?.disconnect();   } catch {}
            try { this._source?.disconnect(); } catch {}
            try { this._ctx?.close();         } catch {}
            try { this._stream?.getTracks().forEach(t => t.stop()); } catch {}
            this._proc = this._source = this._ctx = this._stream = null;
            this._active = false;
            this._buf    = [];
            this._inByte = false;
            this._lastStatus = this._lastTime = -1;
            if (this._hasSig) {
                this._hasSig = false;
                if (this.onSignal) this.onSignal(false);
            }
        }

        /** @returns {boolean} Whether the decoder is active (mic open). */
        get active() { return this._active; }

        /** @returns {boolean} Whether a Stackmat signal is currently detected. */
        get hasSignal() { return this._hasSig; }

        // ─── Audio Processing ─────────────────────────────────────────────────────

        _onAudio(samples) {
            const pol      = this._polarity;
            const spb      = this._spb;
            const sigOnTh  = (this._sampleRate * SIG_ON_MS)  / 1000;
            const sigOffTh = (this._sampleRate * SIG_OFF_MS) / 1000;

            for (let i = 0; i < samples.length; i++) {
                const s = samples[i];
                const abs = s < 0 ? -s : s;

                // ── Signal presence ───────────────────────────────────────────────
                if (abs > THRESHOLD) {
                    this._sigOnCount  = Math.min(this._sigOnCount + 1, sigOnTh + 1);
                    this._sigOffCount = 0;
                    if (!this._hasSig && this._sigOnCount >= sigOnTh) {
                        this._hasSig = true;
                        if (this.onSignal) this.onSignal(true);
                    }
                } else {
                    this._sigOffCount = Math.min(this._sigOffCount + 1, sigOffTh + 1);
                    this._sigOnCount  = 0;
                    if (this._hasSig && this._sigOffCount >= sigOffTh) {
                        this._hasSig    = false;
                        this._buf       = [];
                        this._inByte    = false;
                        this._lastStatus = -1;
                        this._lastTime   = -1;
                        if (this.onSignal) this.onSignal(false);
                    }
                }

                // ── Digital level with hysteresis ─────────────────────────────────
                // Apply polarity, then apply threshold/dead-zone
                const scaled = s * pol;
                let lvl;
                if      (scaled >  DEAD_ZONE) lvl = 1;
                else if (scaled < -DEAD_ZONE) lvl = 0;
                else                          lvl = this._lastLvl; // hold in dead zone

                // ── UART decode state machine ─────────────────────────────────────
                if (!this._inByte) {
                    // Idle: look for start bit = falling edge (1 → 0)
                    if (this._lastLvl === 1 && lvl === 0) {
                        this._inByte   = true;
                        this._dataBits = 0;
                        this._byteVal  = 0;
                        // Sample first data bit at 1.5 bit periods after the start edge
                        this._bitTimer = spb * 1.5;
                    }
                } else {
                    this._bitTimer -= 1;
                    if (this._bitTimer <= 0) {
                        if (this._dataBits < 8) {
                            // Read data bit (LSB first)
                            this._byteVal |= (lvl << this._dataBits);
                            this._dataBits++;
                            this._bitTimer += spb;
                        } else {
                            // Stop bit: must be mark (1)
                            if (lvl === 1) {
                                // ✓ Valid byte received
                                this._errStreak = 0;
                                this._okStreak++;
                                this._buf.push(this._byteVal);
                                if (this._buf.length > MAX_BUF) this._buf.shift();
                                this._tryParse();
                            } else {
                                // ✗ Framing error — flip polarity after 4 errors in a row
                                this._errStreak++;
                                this._okStreak  = 0;
                                this._buf       = [];
                                if (this._errStreak >= 4) {
                                    this._polarity  = -this._polarity;
                                    this._errStreak = 0;
                                }
                            }
                            this._inByte = false;
                        }
                    }
                }

                this._lastLvl = lvl;
            }
        }

        // ─── Packet Parsing ───────────────────────────────────────────────────────

        /** Scan the byte buffer for complete packets. */
        _tryParse() {
            const buf = this._buf;
            // Need at least 9 bytes for a complete packet
            while (buf.length >= 9) {
                // Find CR (0x0D) followed immediately by LF (0x0A)
                let crIdx = -1;
                for (let i = 0; i < buf.length - 1; i++) {
                    if (buf[i] === 0x0D && buf[i + 1] === 0x0A) {
                        crIdx = i;
                        break;
                    }
                }
                if (crIdx < 0) {
                    // No terminator yet — discard oldest byte if buffer is too full
                    if (buf.length >= MAX_BUF) buf.shift();
                    break;
                }

                // Packet is [STATUS][M][S1][S2][C1][C2][CS][CR][LF] = 9 bytes
                // The last 2 bytes are CR+LF at crIdx and crIdx+1
                // The first byte (STATUS) is at crIdx - 6
                const pktStart = crIdx - 6;
                if (pktStart < 0) {
                    // Not enough bytes before the terminator — discard up to LF
                    buf.splice(0, crIdx + 2);
                    continue;
                }

                const pkt = buf.slice(pktStart, crIdx + 2); // 9 bytes
                buf.splice(0, crIdx + 2);                    // consume bytes up to LF

                this._parsePacket(pkt);
            }
        }

        /**
         * Parse and validate a 9-byte Stackmat packet.
         * @param {number[]} pkt - Array of 9 byte values
         */
        _parsePacket(pkt) {
            if (pkt.length < 9) return;

            const status = pkt[0];
            if (!VALID_STATUS.has(status)) return;

            // Extract digit values (ASCII '0'–'9' → 0–9)
            const digits = new Array(5);
            for (let i = 0; i < 5; i++) {
                const d = pkt[i + 1] - 0x30;
                if (d < 0 || d > 9) return; // invalid digit
                digits[i] = d;
            }

            // Validate checksum: CS = 0x40 + sum(digit values)
            const csExpected = 0x40 + digits[0] + digits[1] + digits[2] + digits[3] + digits[4];
            if (pkt[6] !== csExpected) return;

            // Validate time components
            const minutes = digits[0];              // 0–9
            const seconds = digits[1] * 10 + digits[2]; // 00–59
            const centis  = digits[3] * 10 + digits[4]; // 00–99
            if (seconds >= 60 || centis >= 100) return;

            const timeMs = (minutes * 60 + seconds) * 1000 + centis * 10;

            // Emit only when something changed
            if (status === this._lastStatus && timeMs === this._lastTime) return;
            this._lastStatus = status;
            this._lastTime   = timeMs;

            if (this.onStatus) this.onStatus(status, timeMs);
        }
    }

    // Export to global scope
    window.StackmatDecoder = StackmatDecoder;

    // Status code constants for external use
    StackmatDecoder.ST_IDLE    = 0x20;
    StackmatDecoder.ST_ARMS    = 0x41; // Both hands on pads
    StackmatDecoder.ST_RUNNING = 0x43; // Counting
    StackmatDecoder.ST_INSPECT = 0x49; // Idle/inspection
    StackmatDecoder.ST_LEFT    = 0x4C; // Left hand only
    StackmatDecoder.ST_RIGHT   = 0x52; // Right hand only
    StackmatDecoder.ST_STOPPED = 0x53; // Stopped with final time

})();
