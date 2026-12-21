import React, { useRef, useEffect, useState } from "react";
import { motion } from "framer-motion";

const VideoLoader = () => {
  const videoRef = useRef(null);
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const baseUrl = import.meta.env.BASE_URL || "/";
  const videoUrl = `${baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`}Watchhub.mp4`;
  const logoUrl = `${baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`}WatchHub.png`;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;

    video.playbackRate = 1;
    video.load();

    const playVideo = () => {
      video.play().catch(() => {
        setVideoFailed(true);
      });
    };

    if (video.readyState >= 2) {
      playVideo();
    } else {
      video.addEventListener("canplay", playVideo, { once: true });
    }

    return () => {
      video.removeEventListener("canplay", playVideo);
    };
  }, [videoUrl]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.8, ease: "easeInOut" } }}
      className="video-loader-overlay"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100%",
        height: "100vh",
        zIndex: 9999,
        backgroundColor: "#000",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        overflow: "hidden",
      }}
    >
      {!videoReady && (
        <motion.div
          key="loader-fallback"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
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
            animate={{ opacity: [0.55, 1, 0.55], scale: [0.96, 1, 0.96] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
            style={{ width: 160, maxWidth: "60vw", height: "auto" }}
            onError={(event) => {
              event.currentTarget.style.display = "none";
            }}
          />
          {videoFailed && (
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
              style={{
                width: 30,
                height: 30,
                border: "3px solid rgba(255,255,255,0.2)",
                borderTopColor: "#fff",
                borderRadius: "50%",
              }}
            />
          )}
        </motion.div>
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
        onWaiting={() => setVideoReady(false)}
        onStalled={() => setVideoReady(false)}
        onError={() => {
          setVideoReady(false);
          setVideoFailed(true);
        }}
        style={{
          width: "min(80vw, 720px)",
          height: "min(80vh, 720px)",
          maxWidth: "100%",
          maxHeight: "100%",
          objectFit: "contain",
          opacity: videoReady ? 1 : 0,
          transition: "opacity 0.25s ease",
        }}
      />
    </motion.div>
  );
};

export default VideoLoader;
