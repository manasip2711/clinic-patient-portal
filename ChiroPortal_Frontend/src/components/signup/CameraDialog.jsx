import { useEffect, useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import { BTN_GHOST, BTN_NAVY } from './ui';

/*
  Pop-up that shows the device camera and takes ONE photo.
  Works on laptops (webcam), tablets and phones. The browser asks the patient for camera permission.

  Props:
    title     - e.g. "Driver's license or photo ID"
    onCapture - (file) => void   called with a JPEG File when the photo is taken
    onClose   - () => void
*/
const CameraDialog = ({ title, onCapture, onClose }) => {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [status, setStatus] = useState('starting'); // starting | ready | error

  useEffect(() => {
    let cancelled = false;

    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('no-camera-api');
        // "environment" = the back camera on phones and tablets
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 } }, audio: false });
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setStatus('ready');
      } catch {
        if (!cancelled) setStatus('error');
      }
    };
    start();

    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);

    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKey);
      streamRef.current?.getTracks().forEach((t) => t.stop()); // turn the camera off
    };
  }, [onClose]);

  const takePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) return;
      onCapture(new File([blob], 'photo.jpg', { type: 'image/jpeg' }));
    }, 'image/jpeg', 0.9);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/80 p-4">
      <div role="dialog" aria-modal="true" aria-label={`Take a photo: ${title}`}
        className="flex max-h-full w-full max-w-[860px] flex-col gap-[1.6dvh] rounded-3xl bg-white p-5 md:p-7">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-[clamp(20px,3.2dvh,28px)] font-bold text-navy-800">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close camera"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-navy-800 text-navy-800">
            <X size={26} aria-hidden />
          </button>
        </div>

        <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-2xl bg-navy-900" style={{ aspectRatio: '16 / 10', maxHeight: '56dvh' }}>
          {/* live camera preview (no sound) */}
          <video ref={videoRef} playsInline muted className={`h-full w-full object-contain ${status === 'ready' ? '' : 'hidden'}`} />
          {status === 'starting' && <p className="p-6 text-center text-xl font-semibold text-white">Starting your camera…<br />If your browser asks, choose “Allow”.</p>}
          {status === 'error' && (
            <p role="alert" className="p-6 text-center text-xl font-semibold text-white">
              We could not use the camera on this device.<br />Please close this window and choose “Upload a file”.
            </p>
          )}
        </div>

        <p className="text-[clamp(15px,2.2dvh,19px)] text-text-2">Hold the card flat so the whole card is inside the picture, then press the button.</p>

        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" onClick={onClose} className={BTN_GHOST}>Cancel</button>
          <button type="button" onClick={takePhoto} disabled={status !== 'ready'} className={BTN_NAVY}>
            <Camera size={22} aria-hidden />Take photo
          </button>
        </div>
      </div>
    </div>
  );
};

export default CameraDialog;
