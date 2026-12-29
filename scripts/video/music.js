// The intro video's background tracks, synthesized here so they carry no
// third-party rights. All run at 120 BPM, one chord per bar (2 s), so the
// scene changes, which start on the half second, land on a beat: the drums
// come in with the icon wall and a final chord rings out under the outro.
//
// - `bright`: Cmaj9, Am9, Fmaj7, G6sus on a warm pad with a plucked
//   arpeggio, a soft kick, hats and bass.
// - `drive`: Am9, Fmaj7, C6, G in a house groove, with off-beat chord stabs,
//   an octave bass, a four-on-the-floor kick, claps and a bell motif.
// - `calm`: Fmaj9, Em7, Dm9, Cmaj9, two bars each, on a slow pad with a felt
//   piano line and no drums.
import { writeFileSync } from 'node:fs'

const SR = 44100
const BEAT = 0.5
const BAR = 2

const hz = (m) => 440 * Math.pow(2, (m - 69) / 12)

// Two channels of `duration` seconds and the way to mix a voice into them.
const mixer = (duration) => {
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

    return { n, left, right, add, noise }
}

// A stereo delay as a light reverb, fades, normalization, then the WAV.
const finish = (file, { n, left, right }, duration, echo) => {
    const delay = Math.floor(0.375 * SR)
    for (let i = delay; i < n; i++) {
        left[i] += right[i - delay] * echo
        right[i] += left[i - delay] * echo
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

// A chord of MIDI notes ringing out from `start`.
const ring = (mix, notes, start, gain, decay) =>
    notes.forEach((m, k) => {
        mix.add(
            start,
            6,
            (t) =>
                Math.sin(2 * Math.PI * hz(m) * t) *
                Math.exp(-t * decay) *
                Math.min(1, t / 0.02),
            (k % 3) * 0.4 - 0.4,
            gain,
        )
    })

const kick = (mix, t0, gain) =>
    mix.add(
        t0,
        0.4,
        (t) =>
            Math.sin(2 * Math.PI * (45 + 90 * Math.exp(-t * 30)) * t) *
            Math.exp(-t * 9),
        0,
        gain,
    )

const bright = (mix, outro, beatFrom) => {
    // Cmaj9, Am9, Fmaj7, G6sus as MIDI notes: pad voicing, arpeggio, bass.
    const chords = [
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

    // Pad and bass, one chord per bar, until the outro chord takes over.
    for (let bar = 0; bar * BAR < outro; bar++) {
        const chord = chords[bar % 4]
        const t0 = bar * BAR
        const len = Math.min(BAR + 0.6, outro + 0.6 - t0)
        chord.pad.forEach((m, k) => {
            const pan = (k / (chord.pad.length - 1)) * 1.2 - 0.6
            mix.add(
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
        if (t0 >= beatFrom) {
            mix.add(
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
        const f = hz(chords[Math.floor(t0 / BAR) % 4].arp[i % 8] + 12)
        mix.add(
            t0,
            0.9,
            (t) =>
                (Math.sin(2 * Math.PI * f * t) +
                    0.25 * Math.sin(4 * Math.PI * f * t) * Math.exp(-t * 8)) *
                Math.exp(-t * 5) *
                Math.min(1, t / 0.004),
            i % 2 ? 0.35 : -0.35,
            t0 < beatFrom ? 0.035 : 0.05,
        )
    }

    // Kick on 1 and 3, a soft clap on 2 and 4, hats on the off-beats.
    for (let b = beatFrom / BEAT; b * BEAT < outro; b++) {
        const t0 = b * BEAT
        if (b % 2 === 0) kick(mix, t0, 0.32)
        if (b % 4 === 2) {
            mix.add(t0, 0.2, (t) => mix.noise() * Math.exp(-t * 25), 0.1, 0.05)
        }
        mix.add(
            t0 + BEAT / 2,
            0.06,
            (t) => mix.noise() * Math.exp(-t * 80),
            0.25,
            0.04,
        )
    }

    // The final chord under the logo.
    ring(mix, chords[0].pad.concat([72, 76, 79]), outro, 0.03, 0.9)

    return 0.28
}

const drive = (mix, outro, beatFrom) => {
    // Am9, Fmaj7, C6, G as MIDI notes: stab voicing, bass root and a bell
    // motif, one note per beat (0 for a rest).
    const chords = [
        { stab: [57, 60, 64, 67, 71], bass: 33, bell: [76, 0, 79, 76] },
        { stab: [53, 57, 60, 64, 69], bass: 29, bell: [72, 0, 76, 0] },
        { stab: [52, 55, 60, 64, 69], bass: 36, bell: [79, 0, 76, 72] },
        { stab: [55, 59, 62, 67, 71], bass: 31, bell: [74, 0, 71, 0] },
    ]
    // A bright pluck with a few fading harmonics, like a filtered saw.
    const pluck = (f) => (t) =>
        (Math.sin(2 * Math.PI * f * t) +
            0.5 * Math.sin(4 * Math.PI * f * t) * Math.exp(-t * 12) +
            0.25 * Math.sin(6 * Math.PI * f * t) * Math.exp(-t * 20)) *
        Math.exp(-t * 14) *
        Math.min(1, t / 0.003)

    for (let bar = 0; bar * BAR < outro; bar++) {
        const chord = chords[bar % 4]
        const t0 = bar * BAR
        const beat = t0 >= beatFrom
        // Before the beat, the chord swells in under the stabs.
        if (!beat) {
            chord.stab.forEach((m, k) =>
                mix.add(
                    t0,
                    BAR + 0.3,
                    (t) =>
                        Math.sin(2 * Math.PI * hz(m) * t) *
                        Math.min(1, t / 0.8) *
                        Math.min(1, Math.max(0, (BAR + 0.3 - t) / 0.5)),
                    (k / 4) * 1.2 - 0.6,
                    0.03,
                ),
            )
        }
        for (let b = 0; b < 4 && t0 + b * BEAT < outro; b++) {
            const tb = t0 + b * BEAT
            // Off-beat stabs, quieter before the beat.
            chord.stab.forEach((m, k) =>
                mix.add(
                    tb + BEAT / 2,
                    0.3,
                    pluck(hz(m)),
                    (k / 4) * 1.4 - 0.7,
                    beat ? 0.022 : 0.012,
                ),
            )
            if (!beat) continue
            // Octave bass in eighth notes.
            for (const [dt, up] of [
                [0, 0],
                [BEAT / 2, 12],
            ]) {
                mix.add(
                    tb + dt,
                    0.24,
                    (t) =>
                        Math.sin(2 * Math.PI * hz(chord.bass + up) * t) *
                        Math.exp(-t * 7) *
                        Math.min(1, t / 0.005),
                    0,
                    0.14,
                )
            }
            // The bell motif, from the beat's second bar.
            const bell = chord.bell[b]
            if (bell && t0 >= beatFrom + BAR) {
                const f = hz(bell)
                mix.add(
                    tb,
                    1.2,
                    (t) =>
                        (Math.sin(2 * Math.PI * f * t) +
                            0.4 *
                                Math.sin(2 * Math.PI * f * 3.01 * t) *
                                Math.exp(-t * 6)) *
                        Math.exp(-t * 3.5) *
                        Math.min(1, t / 0.002),
                    b % 2 ? 0.3 : -0.3,
                    0.045,
                )
            }
        }
    }

    // A noise riser into the beat.
    mix.add(beatFrom - 1.5, 1.5, (t) => mix.noise() * (t / 1.5) ** 2, 0, 0.05)
    // Four-on-the-floor kick, claps on 2 and 4, open hats on the off-beats.
    for (let b = beatFrom / BEAT; b * BEAT < outro; b++) {
        const t0 = b * BEAT
        kick(mix, t0, 0.34)
        if (b % 2 === 1) {
            for (const dt of [0, 0.012]) {
                mix.add(
                    t0 + dt,
                    0.18,
                    (t) => mix.noise() * Math.exp(-t * 30),
                    -0.1,
                    0.045,
                )
            }
        }
        mix.add(
            t0 + BEAT / 2,
            0.12,
            (t) => mix.noise() * Math.exp(-t * 35),
            0.3,
            0.035,
        )
    }

    // One last kick and the final chord under the logo.
    kick(mix, outro, 0.34)
    ring(mix, [45, 57, 64, 67, 71, 72, 76], outro, 0.035, 0.8)

    return 0.22
}

const calm = (mix, outro) => {
    // Fmaj9, Em7, Dm9, Cmaj9 as MIDI notes, two bars each: pad voicing, bass
    // root and a slow piano line, one note per beat (0 for a rest).
    const chords = [
        {
            pad: [53, 57, 60, 64, 67],
            bass: 41,
            line: [72, 0, 76, 0, 79, 0, 76, 72],
        },
        {
            pad: [52, 55, 59, 62, 67],
            bass: 40,
            line: [71, 0, 74, 0, 79, 0, 74, 0],
        },
        {
            pad: [50, 53, 57, 60, 64],
            bass: 38,
            line: [69, 0, 72, 0, 77, 0, 76, 72],
        },
        {
            pad: [48, 52, 55, 59, 62],
            bass: 36,
            line: [67, 0, 71, 0, 74, 0, 76, 0],
        },
    ]
    // A felt piano: a soft attack, the overtones gone before the note is.
    const piano = (f) => (t) =>
        (Math.sin(2 * Math.PI * f * t) +
            0.22 * Math.sin(4 * Math.PI * f * t) * Math.exp(-t * 3) +
            0.06 * Math.sin(6 * Math.PI * f * t) * Math.exp(-t * 6)) *
        Math.exp(-t * 1.6) *
        Math.min(1, t / 0.012) *
        Math.min(1, (3 - t) / 0.5)

    const span = BAR * 2
    for (let i = 0; i * span < outro; i++) {
        const { pad, bass, line } = chords[i % 4]
        const t0 = i * span
        // The pad and bass overlap the next chord, so none starts or ends hard.
        const len = Math.min(span, outro - t0) + 1.5
        const swell = (t) =>
            Math.min(1, t / 1.5) * Math.min(1, Math.max(0, (len - t) / 1.5))
        pad.forEach((m, k) => {
            for (const detune of [-0.05, 0.05]) {
                const f = hz(m + detune)
                mix.add(
                    t0,
                    len,
                    (t) =>
                        (Math.sin(2 * Math.PI * f * t) +
                            0.12 * Math.sin(4 * Math.PI * f * t)) *
                        swell(t),
                    (k / 4) * 1.2 - 0.6 + detune * 4,
                    0.02,
                )
            }
        })
        mix.add(
            t0,
            len,
            (t) => Math.sin(2 * Math.PI * hz(bass) * t) * swell(t),
            0,
            0.05,
        )
        line.forEach((m, b) => {
            const tb = t0 + b * BEAT
            if (m && tb < outro) {
                mix.add(tb, 3, piano(hz(m)), b % 4 ? 0.25 : -0.25, 0.06)
            }
        })
    }

    ring(mix, [41, 53, 60, 64, 67, 72, 79], outro, 0.035, 0.7)

    return 0.35
}

export const TRACKS = { bright, drive, calm }

// Writes a 16-bit stereo WAV of `duration` seconds of `track`, the beat
// coming in at `beatFrom` (rounded to a beat) and the outro from `outro`.
export const writeMusic = (file, duration, outro, beatFrom, track) => {
    const mix = mixer(duration)
    const echo = TRACKS[track](mix, outro, Math.round(beatFrom / BEAT) * BEAT)
    finish(file, mix, duration, echo)
}
