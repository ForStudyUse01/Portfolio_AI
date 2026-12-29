import fixWebmDuration from "fix-webm-duration";

const FORMATS = ["video/webm;codecs=vp8,opus", "video/mp4"];
export const COMPRESSION_THRESHOLD = 8 * 1024 * 1024;
export const SOURCE_LIMIT = 100 * 1024 * 1024;

type CapturableVideo = HTMLVideoElement & { captureStream?: () => MediaStream };

export async function compressVideo(file: File, progress: (percent: number) => void, signal: AbortSignal) {
  const mimeType = typeof MediaRecorder !== "undefined" && FORMATS.find(type => MediaRecorder.isTypeSupported(type));
  const video = document.createElement("video") as CapturableVideo;
  if (!mimeType || !video.captureStream || !video.requestVideoFrameCallback) return file;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context || !canvas.captureStream) return file;

  const url = URL.createObjectURL(file);
  const job = new AbortController();
  const relay = () => job.abort(signal.reason);
  signal.addEventListener("abort", relay, { once: true });
  const timeout = window.setTimeout(() => job.abort(new Error("Compression timed out.")), 190_000);
  let source: MediaStream | undefined;
  let output: MediaStream | undefined;
  let recorder: MediaRecorder | undefined;
  let frame = 0;
  video.muted = true;
  video.playsInline = true;
  try {
    signal.throwIfAborted();
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error("This browser could not decode the video."));
      job.signal.addEventListener("abort", () => reject(job.signal.reason), { once: true });
      video.src = url;
    });
    const duration = video.duration;
    if (!Number.isFinite(duration) || duration <= 0 || duration > 180) return file;
    const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.max(2, Math.floor(video.videoWidth * scale / 2) * 2);
    canvas.height = Math.max(2, Math.floor(video.videoHeight * scale / 2) * 2);
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    source = video.captureStream();
    output = canvas.captureStream(24);
    source.getAudioTracks().forEach(track => output!.addTrack(track));
    const videoBitsPerSecond = Math.min(2_500_000, Math.max(300_000, Math.floor(22 * 1024 * 1024 * 8 / duration - 128_000)));
    recorder = new MediaRecorder(output, { mimeType, videoBitsPerSecond, audioBitsPerSecond: 96_000 });
    const active = recorder;
    const chunks: Blob[] = [];
    const encoded = new Promise<Blob>((resolve, reject) => {
      active.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      active.onstop = () => resolve(new Blob(chunks, { type: active.mimeType.split(";")[0] }));
      active.onerror = () => reject(new Error("Video encoding failed."));
      job.signal.addEventListener("abort", () => reject(job.signal.reason), { once: true });
      video.onended = () => { if (active.state !== "inactive") active.stop(); };
    });
    function draw() {
      context!.drawImage(video, 0, 0, canvas.width, canvas.height);
      progress(Math.min(99, Math.round(100 * video.currentTime / duration)));
      frame = video.requestVideoFrameCallback(draw);
    }
    active.start(1000);
    const [, recorded] = await Promise.all([video.play().then(() => {
      frame = video.requestVideoFrameCallback(draw);
    }), encoded]);
    let blob = recorded;
    if (blob.type === "video/webm") blob = await fixWebmDuration(blob, duration * 1000, { logger: false });
    signal.throwIfAborted();
    if (!blob.size || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + (blob.type === "video/mp4" ? ".mp4" : ".webm"), { type: blob.type });
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener("abort", relay);
    if (frame) video.cancelVideoFrameCallback(frame);
    if (recorder && recorder.state !== "inactive") recorder.stop();
    video.pause();
    source?.getTracks().forEach(track => track.stop());
    output?.getTracks().forEach(track => track.stop());
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}
