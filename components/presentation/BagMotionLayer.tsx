"use client";

import type { CSSProperties } from "react";

export interface BagFlight {
  id: string;
  image: string;
  label: string;
  startX: number;
  startY: number;
  midX: number;
  midY: number;
  endX: number;
  endY: number;
}

export default function BagMotionLayer({
  flights,
  onComplete,
}: {
  flights: BagFlight[];
  onComplete: (id: string) => void;
}) {
  return (
    <div className="bag-motion-layer" aria-hidden="true">
      {flights.map((flight) => (
        <img
          key={flight.id}
          className="bag-flight"
          src={flight.image}
          alt=""
          referrerPolicy="no-referrer"
          style={
            {
              "--flight-start-x": `${flight.startX}px`,
              "--flight-start-y": `${flight.startY}px`,
              "--flight-mid-x": `${flight.midX}px`,
              "--flight-mid-y": `${flight.midY}px`,
              "--flight-end-x": `${flight.endX}px`,
              "--flight-end-y": `${flight.endY}px`,
            } as CSSProperties
          }
          onError={(event) => {
            if (!event.currentTarget.src.endsWith("/jaggery.svg"))
              event.currentTarget.src = "/jaggery.svg";
          }}
          onAnimationEnd={() => onComplete(flight.id)}
        />
      ))}
    </div>
  );
}
