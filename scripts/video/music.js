// The intro video's background track, synthesized here so it carries no
// third-party rights: 120 BPM, one chord per bar (2 s), a warm pad and a
// plucked arpeggio, with a soft kick, hats and bass from the icon wall until
// the outro, where a final chord rings out.
import { writeFileSync } from 'node:fs'

const SR = 44100
const BEAT = 0.5
const BAR = 2

const hz = (m) => 440 * Math.pow(2, (m - 69) / 12)

// Cmaj9, Am9, Fmaj7, G6sus as MIDI notes: pad voicing, arpeggio, bass.
const CHORDS = [
    {
        pad: [48, 55, 64, 71, 74],
        arp: [60, 64, 67, 71, 74, 71, 67, 64],
        bass: 36,
    },
    {
        pad: [45, 52, 60, 67, 71],
        arp: [57, 60, 64, 67, 71, 67, 64, 60],
        bass: 33,
    },
    {
        pad: [41, 48, 57, 64, 67],
        arp: [53, 57, 60, 64, 69, 64, 60, 57],
        bass: 29,
    },
    {
        pad: [43, 50, 59, 62, 69],
        arp: [55, 59, 62, 67, 69, 67, 62, 59],
        bass: 31,
    },
]

// Writes a 16-bit stereo WAV of `duration` seconds, the beat coming in at
// `beatFrom` (rounded to a beat) and the outro from `outro`.
export const writeMusic = (file, duration, outro, beatFrom) => {
    const BEAT_FROM = Math.round(beatFrom / BEAT) * BEAT
    const n = Math.round(SR * duration)
    const left = new Float32Array(n)
    const right = new Float32Array(n)
    let seed = 1
    const noise = () => {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff

        return (seed / 0x7fffffff) * 2 - 1
    }

    // Mixes fn(t) from `start` for `len` seconds, panned -1 (left) to 1.
    const add = (start, len, fn, pan, gain) => {
        const s0 = Math.floor(start * SR)
        const gl = gain * Math.cos(((pan + 1) * Math.PI) / 4)
        const gr = gain * Math.sin(((pan + 1) * Math.PI) / 4)
        for (let i = 0; i < Math.floor(len * SR) && s0 + i < n; i++) {
            const v = fn(i / SR)
            left[s0 + i] += v * gl
            right[s0 + i] += v * gr
        }
    }

    // Pad and bass, one chord per bar, until the outro chord takes over.
    for (let bar = 0; bar * BAR < outro; bar++) {
        const chord = CHORDS[bar % 4]
        const t0 = bar * BAR
        const len = Math.min(BAR + 0.6, outro + 0.6 - t0)
        chord.pad.forEach((m, k) => {
            const pan = (k / (chord.pad.length - 1)) * 1.2 - 0.6
            add(
                t0,
                len,
                (t) => {
                    const env =
                        Math.min(1, t / 0.5) *
                        Math.min(1, Math.max(0, (len - t) / 0.8))
                    let v = 0
                    for (const detune of [-0.12, 0.12]) {
                        const f = hz(m) * Math.pow(2, detune / 12)
                        v +=
                            Math.sin(2 * Math.PI * f * t) +
                            0.3 * Math.sin(4 * Math.PI * f * t) +
                            0.1 * Math.sin(6 * Math.PI * f * t)
                    }

                    return v * env
                },
                pan,
                0.022,
            )
        })
        if (t0 >= BEAT_FROM) {
            add(
                t0,
                BAR,
                (t) =>
                    Math.sin(2 * Math.PI * hz(chord.bass) * t) *
                    Math.exp(-t * 1.2) *
                    Math.min(1, t / 0.01),
                0,
                0.16,
            )
        }
    }

    // Arpeggio in eighth notes from 1 s, louder once the beat comes in.
    for (let i = 0; 1 + (i * BEAT) / 2 < outro; i++) {
        const t0 = 1 + (i * BEAT) / 2
        const f = hz(CHORDS[Math.floor(t0 / BAR) % 4].arp[i % 8] + 12)
        add(
            t0,
            0.9,
            (t) =>
                (Math.sin(2 * Math.PI * f * t) +
                    0.25 * Math.sin(4 * Math.PI * f * t) * Math.exp(-t * 8)) *
                Math.exp(-t * 5) *
                Math.min(1, t / 0.004),
            i % 2 ? 0.35 : -0.35,
            t0 < BEAT_FROM ? 0.035 : 0.05,
        )
    }

    // Kick on 1 and 3, a soft clap on 2 and 4, hats on the off-beats.
    for (let b = BEAT_FROM / BEAT; b * BEAT < outro; b++) {
        const t0 = b * BEAT
        if (b % 2 === 0) {
            add(
                t0,
                0.4,
                (t) =>
                    Math.sin(2 * Math.PI * (45 + 90 * Math.exp(-t * 30)) * t) *
                    Math.exp(-t * 9),
                0,
                0.32,
            )
        }
        if (b % 4 === 2) {
            add(t0, 0.2, (t) => noise() * Math.exp(-t * 25), 0.1, 0.05)
        }
        add(t0 + BEAT / 2, 0.06, (t) => noise() * Math.exp(-t * 80), 0.25, 0.04)
    }

    // The final chord under the logo.
    CHORDS[0].pad.concat([72, 76, 79]).forEach((m, k) => {
        add(
            outro,
            duration - outro,
            (t) =>
                Math.sin(2 * Math.PI * hz(m) * t) *
                Math.exp(-t * 0.9) *
                Math.min(1, t / 0.02),
            (k % 3) * 0.4 - 0.4,
            0.03,
        )
    })

    // A stereo delay as a light reverb, then fades and normalization.
    const delay = Math.floor(0.375 * SR)
    for (let i = delay; i < n; i++) {
        left[i] += right[i - delay] * 0.28
        right[i] += left[i - delay] * 0.28
    }
    let peak = 0
    for (let i = 0; i < n; i++) {
        const t = i / SR
        const fade = Math.min(1, t) * Math.min(1, (duration - t) / 2.5)
        left[i] *= fade
        right[i] *= fade
        peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]))
    }
    const gain = 0.8 / peak
    const sample = (v) =>
        Math.round(Math.max(-1, Math.min(1, v * gain)) * 32767)

    const wav = Buffer.alloc(44 + n * 4)
    wav.write('RIFF', 0)
    wav.writeUInt32LE(36 + n * 4, 4)
    wav.write('WAVEfmt ', 8)
    wav.writeUInt32LE(16, 16)
    wav.writeUInt16LE(1, 20)
    wav.writeUInt16LE(2, 22)
    wav.writeUInt32LE(SR, 24)
    wav.writeUInt32LE(SR * 4, 28)
    wav.writeUInt16LE(4, 32)
    wav.writeUInt16LE(16, 34)
    wav.write('data', 36)
    wav.writeUInt32LE(n * 4, 40)
    for (let i = 0; i < n; i++) {
        wav.writeInt16LE(sample(left[i]), 44 + i * 4)
        wav.writeInt16LE(sample(right[i]), 46 + i * 4)
    }
    writeFileSync(file, wav)
}
