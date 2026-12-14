/**
 * Speech worker process (Milestone 3 scaffold).
 * Runs in a separate process so a crash cannot freeze the projector.
 * Main process spawns this with stdio IPC; sends { type: 'start' | 'stop' | 'test-wav', ... }
 * Worker replies with { type: 'level' | 'detection' | 'error' | 'ready' | 'log' }.
 *
 * Real VAD + sherpa-onnx models will replace the stub once benchmarked
 * (see docs/SPEECH.md). Until then this only reports ready and echoes test mode.
 */
import { createReadStream } from 'node:fs';

const send = (msg) => {
  if (process.send) process.send(msg);
  else console.log(JSON.stringify(msg));
};

send({ type: 'ready', pid: process.pid });

process.on('message', (msg) => {
  if (!msg || typeof msg !== 'object') return;
  const m = msg;
  if (m.type === 'stop') {
    send({ type: 'log', message: 'worker stopping' });
    process.exit(0);
  }
  if (m.type === 'start') {
    send({ type: 'log', message: `listening on device: ${m.deviceId ?? 'default'}` });
    // Level meter heartbeat (placeholder until real capture)
    const t = setInterval(() => {
      send({ type: 'level', rms: 0.01, clipping: false });
    }, 200);
    process.once('message', (next) => {
      if (next?.type === 'stop') clearInterval(t);
    });
  }
  if (m.type === 'test-wav') {
    // Test mode: pretend we "heard" a reference after a short delay
    send({ type: 'log', message: `test-wav: ${m.path}` });
    setTimeout(() => {
      send({
        type: 'detection',
        transcript: m.fakeTranscript ?? 'john chapter three verse sixteen',
        reference: m.fakeReference ?? {
          bookId: 'john',
          bookName: 'John',
          chapter: 3,
          startVerse: 16,
          endVerse: 16,
          normalized: 'John 3:16',
          confidence: 0.85,
        },
      });
    }, 500);
  }
});

process.on('disconnect', () => process.exit(0));
