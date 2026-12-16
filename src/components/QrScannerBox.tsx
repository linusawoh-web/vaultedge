import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { extractAddressFromQrPayload } from '../utils/wallet';

interface QrScannerBoxProps {
  onDetected: (address: string) => void;
  onClose: () => void;
}

export const QrScannerBox: React.FC<QrScannerBoxProps> = ({ onDetected, onClose }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraState, setCameraState] = useState<'starting' | 'active' | 'unavailable'>('starting');
  const [errorMsg, setErrorMsg] = useState<string>('');

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    let mounted = true;

    const startCamera = async () => {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        if (mounted) {
          setCameraState('unavailable');
          setErrorMsg('Camera scanning is unavailable in this browser. Upload a QR code image below.');
        }
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (!mounted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraState('active');

        const scanFrame = () => {
          if (!mounted) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (video && canvas && video.readyState >= video.HAVE_ENOUGH_DATA) {
            const width = video.videoWidth || 320;
            const height = video.videoHeight || 240;
            if (width > 0 && height > 0) {
              canvas.width = width;
              canvas.height = height;
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(video, 0, 0, width, height);
                const imgData = ctx.getImageData(0, 0, width, height);
                const decoded = jsQR(imgData.data, width, height, {
                  inversionAttempts: 'dontInvert',
                });
                if (decoded && decoded.data) {
                  const cleaned = extractAddressFromQrPayload(decoded.data);
                  if (cleaned) {
                    stopCamera();
                    onDetected(cleaned);
                    return;
                  }
                }
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanFrame);
        };

        rafRef.current = requestAnimationFrame(scanFrame);
      } catch {
        if (mounted) {
          setCameraState('unavailable');
          setErrorMsg('Camera access was blocked or not found. Upload a QR code image instead.');
        }
      }
    };

    void startCamera();

    return () => {
      mounted = false;
      stopCamera();
    };
  }, [onDetected]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current || document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          setErrorMsg('Could not read uploaded QR image.');
          return;
        }
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, img.width, img.height);
        const decoded = jsQR(imageData.data, img.width, img.height);
        if (decoded && decoded.data) {
          const cleaned = extractAddressFromQrPayload(decoded.data);
          if (cleaned) {
            stopCamera();
            onDetected(cleaned);
            return;
          }
        }
        setErrorMsg('No wallet QR code was detected in that image. Try a clearer crop.');
      };
      img.onerror = () => setErrorMsg('Could not load selected image file.');
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="bg-[#06070D] border border-cyan-400/30 rounded-xl p-3.5 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-label text-label-md text-white flex items-center gap-1.5">
          <span className="material-symbols-outlined text-body-md text-cyan-300" aria-hidden="true">
            qr_code_scanner
          </span>
          Scan Wallet QR Code
        </span>
        <button
          type="button"
          onClick={() => {
            stopCamera();
            onClose();
          }}
          className="px-3 py-1 rounded-full bg-white/[0.05] border border-white/15 font-label text-label-sm text-white hover:bg-white/[0.1]"
        >
          Close
        </button>
      </div>

      {cameraState !== 'unavailable' ? (
        <div className="relative rounded-xl overflow-hidden border border-white/15 bg-[#05050A] aspect-video max-h-48 w-full flex items-center justify-center">
          <video
            ref={videoRef}
            playsInline
            muted
            className="w-full h-full object-cover"
          />
          {cameraState === 'starting' && (
            <span className="absolute font-label text-label-sm text-white bg-[#05050A]/80 px-3 py-1 rounded-full border border-white/15">
              Starting camera...
            </span>
          )}
          <div
            className="pointer-events-none absolute inset-6 border-2 border-emerald-400/70 rounded-lg"
            aria-hidden="true"
          />
        </div>
      ) : null}

      <canvas ref={canvasRef} className="hidden" />

      {errorMsg && (
        <p className="font-body text-body-sm text-amber-200 bg-amber-500/10 border border-amber-400/25 rounded-xl px-3 py-2">
          {errorMsg}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-body text-body-sm text-slate-400">
          Or upload a QR screenshot:
        </span>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileUpload}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="min-h-[40px] px-4 py-1.5 rounded-full bg-white/[0.05] border border-white/15 font-label text-label-md text-cyan-300 hover:bg-white/[0.1] inline-flex items-center gap-1.5"
        >
          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
            upload_file
          </span>
          <span>Upload QR Image</span>
        </button>
      </div>
    </div>
  );
};
