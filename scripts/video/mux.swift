// Adds an audio file to a video without re-encoding either.
// Usage: swift mux.swift <video.mp4> <audio.m4a> <out.mp4>
import AVFoundation

let a = CommandLine.arguments
let video = AVURLAsset(url: URL(fileURLWithPath: a[1]))
let audio = AVURLAsset(url: URL(fileURLWithPath: a[2]))
let out = URL(fileURLWithPath: a[3])
try? FileManager.default.removeItem(at: out)

let sem = DispatchSemaphore(value: 0)
Task {
    do {
        let comp = AVMutableComposition()
        let vTrack = try await video.loadTracks(withMediaType: .video)[0]
        let aTrack = try await audio.loadTracks(withMediaType: .audio)[0]
        let duration = try await video.load(.duration)
        let aDur = try await audio.load(.duration)
        try comp.addMutableTrack(withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid)!
            .insertTimeRange(CMTimeRange(start: .zero, duration: duration), of: vTrack, at: .zero)
        try comp.addMutableTrack(withMediaType: .audio, preferredTrackID: kCMPersistentTrackID_Invalid)!
            .insertTimeRange(CMTimeRange(start: .zero, duration: CMTimeMinimum(duration, aDur)), of: aTrack, at: .zero)
        let export = AVAssetExportSession(asset: comp, presetName: AVAssetExportPresetPassthrough)!
        try await export.export(to: out, as: .mp4)
        print("ok")
    } catch {
        print("failed \(error)")
    }
    sem.signal()
}
sem.wait()
