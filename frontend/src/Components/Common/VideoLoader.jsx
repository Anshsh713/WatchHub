import React, { useRef, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

const VideoLoader = ({ slowThresholdMs = 15000 }) => {
  const videoRef = useRef(null);
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [isSlow, setIsSlow] = useState(false);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== "undefined" ? !navigator.onLine : false,
  );

  const baseUrl = import.meta.env.BASE_URL || "/";
  const videoUrl = `${baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`}Watchhub.mp4`;
  const logoUrl = `${baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`}WatchHub.png`;

  // Play video without calling video.load() (avoids restarting download)
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;

    video.playbackRate = 1;
    const playVideo = () => {
      video.play().catch(() => setVideoFailed(true));
    };

    if (video.readyState >= 2) {
      setVideoReady(true);
      playVideo();
    } else {
      video.addEventListener("canplay", playVideo, { once: true });
    }

    return () => {
      video.removeEventListener("canplay", playVideo);
    };
  }, [videoUrl]);

  // Show slow-internet message after slowThresholdMs
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsSlow(true);
    }, slowThresholdMs);

    return () => clearTimeout(timer);
  }, [slowThresholdMs]);

  // Track offline / online transitions immediately
  useEffect(() => {
    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => setIsOffline(false);

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  const showSlowBanner = isSlow || isOffline;

  return (
    <motion.div
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.4, ease: "easeInOut" } }}
      className="video-loader-overlay"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        backgroundColor: "#000",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        gap: 20,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "relative",
          width: "min(80vw, 520px)",
          height: "min(55vh, 420px)",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        {!videoReady && (
          <div
            style={{
              position: "absolute",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 18,
            }}
          >
            <motion.img
              src={logoUrl}
              alt="WatchHub"
              animate={{ opacity: [0.6, 1, 0.6], scale: [0.96, 1, 0.96] }}
              transition={{
                duration: 1.8,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              style={{ width: 160, maxWidth: "60vw", height: "auto" }}
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
              style={{
                width: 28,
                height: 28,
                border: "3px solid rgba(255,255,255,0.2)",
                borderTopColor: "#fff",
                borderRadius: "50%",
              }}
            />
          </div>
        )}

        <video
          ref={videoRef}
          src={videoUrl}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          onCanPlay={() => setVideoReady(true)}
          onLoadedData={() => setVideoReady(true)}
          onPlaying={() => setVideoReady(true)}
          onError={() => {
            setVideoReady(false);
            setVideoFailed(true);
          }}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "contain",
            opacity: videoReady && !videoFailed ? 1 : 0,
            transition: "opacity 0.2s ease",
          }}
        />
      </div>

      <AnimatePresence>
        {showSlowBanner && (
          <motion.div
            key="slow-connection-box"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.25 }}
            style={{
              padding: "10px 18px",
              borderRadius: "10px",
              background: "rgba(255, 255, 255, 0.08)",
              border: "1px solid rgba(255, 255, 255, 0.16)",
              color: "#e4e4e7",
              fontSize: "0.9rem",
              textAlign: "center",
              maxWidth: "90vw",
              backdropFilter: "blur(8px)",
            }}
          >
            {isOffline
              ? "You appear to be offline. Please check your internet connection."
              : "It's taking a while. Please check your internet connection."}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default VideoLoader;
