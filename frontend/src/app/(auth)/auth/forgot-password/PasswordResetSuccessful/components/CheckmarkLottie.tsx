"use client";

import dynamic from "next/dynamic";

const Player = dynamic(
  () => import("@lottiefiles/react-lottie-player").then((mod) => mod.Player),
  { ssr: false },
);

export default function CheckmarkLottie() {
  return (
    <Player
      autoplay
      loop={false}
      src="https://lottie.host/7d04b6cc-0373-4043-947b-0c97ddf57c23/3Kq0VDugZb.json"
      style={{ height: "120px", width: "120px" }}
    />
  );
}
