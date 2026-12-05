"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, RefreshCw, Upload, X } from "lucide-react";
import { uploadKycDocument } from "@/lib/actions/documents";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

interface Props {
  clientId: string;
  onPhotoUploaded?: (signedUrl: string) => void;
}

export function DocumentUploadForm({ clientId, onPhotoUploaded }: Props) {
  const router = useRouter();
  const [docType, setDocType] = useState("photo");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Camera state
  const [cameraOpen, setCameraOpen] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [capturedPreview, setCapturedPreview] = useState<string | null>(null);
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const startCamera = async (mode: "environment" | "user" = facingMode) => {
    setMessage(null);
    setCapturedPreview(null);
    setCapturedBlob(null);
    stopCamera();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMessage({
        type: "error",
        text: "Camera is not supported on this browser. Use file upload instead.",
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: mode },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch (err) {
      setMessage({
        type: "error",
        text:
          err instanceof Error
            ? `Camera permission error: ${err.message}`
            : "Could not access device camera.",
      });
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
    setCapturedPreview(dataUrl);

    canvas.toBlob(
      (blob) => {
        if (blob) setCapturedBlob(blob);
      },
      "image/jpeg",
      0.9
    );
    stopCamera();
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    const formData = new FormData();
    formData.set("client_id", clientId);
    formData.set("doc_type", docType);

    if (capturedBlob) {
      const file = new File([capturedBlob], `${docType}-${Date.now()}.jpg`, {
        type: "image/jpeg",
      });
      formData.set("file", file);
    } else if (fileInputRef.current?.files?.[0]) {
      formData.set("file", fileInputRef.current.files[0]);
    } else {
      setMessage({
        type: "error",
        text: "Please choose a file or take a picture first.",
      });
      setLoading(false);
      return;
    }

    const result = await uploadKycDocument(formData);
    setMessage({ type: result.success ? "success" : "error", text: result.message });
    setLoading(false);

    if (result.success) {
      setCapturedPreview(null);
      setCapturedBlob(null);
      setCameraOpen(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
      if (docType === "photo" && result.signedUrl && onPhotoUploaded) {
        onPhotoUploaded(result.signedUrl);
      }
      router.refresh();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 border-t pt-4">
      <p className="text-sm font-semibold text-gray-800">
        Upload or Capture KYC Image / Document
      </p>

      <div className="space-y-1">
        <Label htmlFor="doc_type">Document Type</Label>
        <select
          id="doc_type"
          name="doc_type"
          value={docType}
          onChange={(e) => setDocType(e.target.value)}
          required
          className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm"
        >
          <option value="photo">Client Passport Photo (KYC Box)</option>
          <option value="national_id">National ID / Ghana Card</option>
          <option value="proof_of_address">Proof of Address</option>
          <option value="other">Other</option>
        </select>
      </div>

      {/* Upload or Take Picture controls */}
      <div className="space-y-2">
        <Label htmlFor="file">File (JPEG, PNG, WebP, PDF — max 5MB)</Label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            ref={fileInputRef}
            id="file"
            name="file"
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={() => {
              setCapturedPreview(null);
              setCapturedBlob(null);
            }}
            className="flex-1 block w-full text-sm text-gray-500 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-teal-50 file:text-teal-700 file:font-medium"
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => startCamera()}
            className="shrink-0 gap-1.5 min-h-[40px]"
          >
            <Camera className="w-4 h-4 text-teal-700" />
            Take a Picture
          </Button>
        </div>
      </div>

      {/* Live Camera View */}
      {cameraOpen && !capturedPreview && (
        <div className="rounded-xl border border-teal-200 bg-black overflow-hidden relative">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full max-h-64 object-cover"
          />
          <div className="p-2.5 bg-gray-900 flex flex-wrap items-center justify-between gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                const next = facingMode === "environment" ? "user" : "environment";
                setFacingMode(next);
                startCamera(next);
              }}
              className="gap-1"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Switch Camera
            </Button>
            <div className="flex gap-2">
              <Button type="button" size="sm" onClick={capturePhoto}>
                Capture Photo
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={() => {
                  stopCamera();
                  setCameraOpen(false);
                }}
              >
                <X className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Captured Preview */}
      {capturedPreview && (
        <div className="rounded-xl border border-teal-200 bg-gray-50 p-3 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={capturedPreview}
            alt="Captured KYC preview"
            className="w-20 h-24 rounded-lg object-cover border"
          />
          <div className="flex-1 space-y-2">
            <p className="text-xs font-medium text-gray-800">
              Photo captured and ready to save.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => startCamera()}
              >
                Retake
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setCapturedPreview(null);
                  setCapturedBlob(null);
                }}
              >
                Discard
              </Button>
            </div>
          </div>
        </div>
      )}

      {message && (
        <div
          className={`rounded-lg px-3 py-2 text-sm ${
            message.type === "success"
              ? "bg-green-50 border border-green-200 text-green-800"
              : "bg-red-50 border border-red-200 text-red-700"
          }`}
        >
          {message.text}
        </div>
      )}

      <Button type="submit" size="sm" disabled={loading} className="gap-1.5 min-h-[38px]">
        <Upload className="w-3.5 h-3.5" />
        {loading ? "Saving..." : capturedBlob ? "Save Captured Photo" : "Upload Document"}
      </Button>
    </form>
  );
}
