export interface Mark { x: number; y: number; z: number }
export interface HandResult { landmarks: Mark[][]; worldLandmarks: Mark[][] }
export class HandLandmarker {
  static createFromOptions(files: { wasmLoaderPath: string; wasmBinaryPath: string }, o: object): Promise<HandLandmarker>
  detectForVideo(v: HTMLVideoElement, t: number): HandResult
  close(): void
}
