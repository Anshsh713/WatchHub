import "./home.css";
import Movies_Section from "./MoviesSection";
import HeroCarousel from "./HeroCarousel";
import { useMedia } from "../../Context/MediaContext";
import VideoLoader from "../../Components/Common/VideoLoader";
import { AnimatePresence } from "framer-motion";

export default function Home() {
  const { loading, mediaMap } = useMedia();

  return (
    <div className="Main-contain">
      <AnimatePresence>
        {(loading || !mediaMap) && <VideoLoader />}
      </AnimatePresence>
      <HeroCarousel />
      <div className="Movie-Section">
        <Movies_Section />
      </div>
    </div>
  );
}
