import React, { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { Camera, CameraOff, Check, Copy, Upload } from "lucide-react";
import { OrvionCapsuleButton } from "../BrandAndPrimitives";
import { isSidePanelLikeView, openExtensionFullTab } from "../../utils/chromeExtSync";

export const QrScannerPanel: React.FC<{
  onResult: (text: string) => void;
  onNotify?: (msg: string) => void;
}> = ({ onResult, onNotify }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [isScanning, setIsScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [lastScanned, setLastScanned] = useState("");
  const [copied, setCopied] = useState(false);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsScanning(false);
  }, []);

  const tickScan = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (ctx) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
          inversionAttempts: "dontInvert",
        });
        if (decoded?.data) {
          setLastScanned(decoded.data);
          onResult(decoded.data);
          onNotify?.("QR code scanned!");
          stopCamera();
          return;
        }
      }
    }
    rafRef.current = requestAnimationFrame(tickScan);
  }, [onNotify, onResult, stopCamera]);

  const startCamera = useCallback(async () => {
    setErrorMsg("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setErrorMsg("Camera access is not available in this browser view. Use Upload QR Image below.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setIsScanning(true);
      rafRef.current = requestAnimationFrame(tickScan);
    } catch {
      setErrorMsg("Camera permission denied or unavailable. Upload a QR screenshot instead.");
    }
  }, [tickScan]);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const handleImageFile = (file: File) => {
    setErrorMsg("");
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(data.data, data.width, data.height);
        if (decoded?.data) {
          setLastScanned(decoded.data);
          onResult(decoded.data);
          onNotify?.("Decoded QR image!");
        } else {
          setErrorMsg("No readable QR code detected in that image.");
        }
      }
      URL.revokeObjectURL(objectUrl);
    };
    img.onerror = () => {
      setErrorMsg("Could not read selected image file.");
      URL.revokeObjectURL(objectUrl);
    };
    img.src = objectUrl;
  };

  return (
    <div className="space-y-3">
      <div className="rounded-2xl bg-[#0E1012] border border-[#2B313A] overflow-hidden relative min-h-[210px] flex flex-col items-center justify-center">
        <video
          ref={videoRef}
          playsInline
          muted
          className={`w-full max-h-[260px] object-cover ${isScanning ? "block" : "hidden"}`}
        />
        <canvas ref={canvasRef} className="hidden" />
        {isScanning && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="w-40 h-40 rounded-2xl border-2 border-[#C6F432] shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
          </div>
        )}
        {!isScanning && (
          <div className="p-6 text-center space-y-2">
            <Camera className="w-7 h-7 mx-auto text-[#C6F432]" />
            <p className="text-[12px] text-[#98A0AA]">
              Scan a QR code from another device's screen using your camera or upload a QR image.
            </p>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="text-center space-y-2">
          <p className="text-[11px] text-amber-500">{errorMsg}</p>
          {isSidePanelLikeView() && (
            <OrvionCapsuleButton
              label="Open Full Tab for Camera"
              onClick={() => openExtensionFullTab()}
            />
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-2">
        {!isScanning ? (
          <OrvionCapsuleButton
            label="Start Camera Scan"
            limeFill
            leadingIcon={<Camera className="w-3.5 h-3.5" />}
            onClick={() => void startCamera()}
          />
        ) : (
          <OrvionCapsuleButton
            label="Stop Camera"
            filledDark
            leadingIcon={<CameraOff className="w-3.5 h-3.5" />}
            onClick={stopCamera}
          />
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleImageFile(f);
            e.currentTarget.value = "";
          }}
        />
        <OrvionCapsuleButton
          label="Scan QR Image"
          leadingIcon={<Upload className="w-3.5 h-3.5" />}
          onClick={() => fileRef.current?.click()}
        />
      </div>

      {lastScanned && (
        <div className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#C6F432]/60 p-3 space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#10B981]">
            Decoded QR Payload
          </p>
          <p className="text-[11px] font-mono break-all max-h-24 overflow-y-auto text-[#111315] dark:text-[#F3F5F7]">
            {lastScanned}
          </p>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(lastScanned);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
              onNotify?.("Copied scanned QR payload");
            }}
            className="inline-flex items-center gap-1 h-7 px-3 rounded-full bg-[#C6F432] text-[#111315] text-[11px] font-semibold cursor-pointer"
          >
            {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            {copied ? "Copied!" : "Copy Text"}
          </button>
        </div>
      )}
    </div>
  );
};
